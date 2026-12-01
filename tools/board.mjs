#!/usr/bin/env node
// Shared per-project JSONL message board for Agent-kit bots. No dependencies (Node 18+).
//   node tools/board.mjs post --project P --from BOT --type T [--mentions a,b] [--task-id ID] [--reply-to ID] --body TEXT|@file [--board-dir DIR]
//   node tools/board.mjs open --project P --for BOT [--board-dir DIR]
//   node tools/board.mjs tail --project P [-n 20] [--board-dir DIR]
import { randomBytes } from 'node:crypto';
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const ALLOWED_TYPES = new Set([
  'status',
  'done',
  'bug',
  'question',
  'verdict',
  'escalation',
  'system',
]);

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;
const BOT_RE = /^[a-z][a-z0-9-]{0,39}$/;
const ID_RE = /^[A-Za-z0-9._-]{1,64}$/;
const MAX_BODY_LENGTH = 4000;

const USAGE = [
  'Usage:',
  '  node tools/board.mjs post --project P --from BOT --type T [--mentions a,b] [--task-id ID] [--reply-to ID] --body TEXT|@file [--board-dir DIR]',
  '  node tools/board.mjs open --project P --for BOT [--board-dir DIR]',
  '  node tools/board.mjs tail --project P [-n 20] [--board-dir DIR]',
].join('\n');

function resolveBoardDir(boardDir) {
  const raw = boardDir !== undefined
    ? boardDir
    : (process.env.AGENT_KIT_BOARD_DIR || join(homedir(), 'bots', 'board'));
  if (typeof raw !== 'string' || !raw.trim()) {
    throw new Error('board-dir must be a non-empty path');
  }
  if (raw === '~') return homedir();
  if (/^~[\\/]/.test(raw)) return join(homedir(), raw.slice(2));
  return raw;
}

/** Normalize a project slug or filesystem path into a safe board filename slug. */
export function projectSlug(s) {
  if (typeof s !== 'string' || !s.trim()) {
    throw new Error('project is required');
  }
  if (/[\\/~]/.test(s)) {
    const trimmed = s.replace(/[\\/]+$/, '');
    const parts = trimmed.split(/[\\/]/);
    const base = parts[parts.length - 1] || '';
    const slug = base
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 63)
      .replace(/-+$/, '');
    if (!SLUG_RE.test(slug)) {
      throw new Error(`invalid project path "${s}": cannot derive valid slug`);
    }
    return slug;
  }
  if (!SLUG_RE.test(s)) {
    throw new Error(`invalid project slug "${s}": must match ^[a-z0-9][a-z0-9-]{0,62}$`);
  }
  return s;
}

/** Validate a board message object and return an array of error strings. */
export function validateMessage(msg) {
  const errors = [];
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
    return ['message must be an object'];
  }
  if (typeof msg.from !== 'string' || !BOT_RE.test(msg.from)) {
    errors.push(`invalid from "${msg.from}": must match ^[a-z][a-z0-9-]{0,39}$`);
  }
  if (typeof msg.type !== 'string' || !ALLOWED_TYPES.has(msg.type)) {
    errors.push(`invalid type "${msg.type}": must be one of ${[...ALLOWED_TYPES].join(', ')}`);
  }
  if (!Array.isArray(msg.mentions)) {
    errors.push('mentions must be an array');
  } else {
    for (const m of msg.mentions) {
      if (typeof m !== 'string' || !BOT_RE.test(m)) {
        errors.push(`invalid mention "${m}": must match ^[a-z][a-z0-9-]{0,39}$`);
      }
    }
  }
  if (msg.task_id !== null && msg.task_id !== undefined) {
    if (typeof msg.task_id !== 'string' || !ID_RE.test(msg.task_id)) {
      errors.push(`invalid task_id "${msg.task_id}": must match ^[A-Za-z0-9._-]{1,64}$`);
    }
  }
  if (msg.reply_to !== null && msg.reply_to !== undefined) {
    if (typeof msg.reply_to !== 'string' || !ID_RE.test(msg.reply_to)) {
      errors.push(`invalid reply_to "${msg.reply_to}": must match ^[A-Za-z0-9._-]{1,64}$`);
    }
  }
  if (typeof msg.body !== 'string' || msg.body.trim().length === 0) {
    errors.push('body is required and must be non-empty');
  } else if (msg.body.length > MAX_BODY_LENGTH) {
    errors.push(`body exceeds ${MAX_BODY_LENGTH} characters (got ${msg.body.length})`);
  }
  if (msg.id !== undefined && (typeof msg.id !== 'string' || !msg.id.trim())) {
    errors.push('id must be a non-empty string');
  }
  if (msg.ts !== undefined && (typeof msg.ts !== 'string' || Number.isNaN(Date.parse(msg.ts)))) {
    errors.push('ts must be a valid ISO timestamp');
  }
  return errors;
}

/** Read and parse a JSONL board file, skipping invalid lines with a warning on stderr. */
export function readBoard(file) {
  let content;
  try {
    content = readFileSync(file, 'utf8');
  } catch (err) {
    if (err && err.code === 'ENOENT') return [];
    throw err;
  }
  const messages = [];
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    try {
      const parsed = JSON.parse(line);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        process.stderr.write(`warn: line ${i + 1} skipped\n`);
        continue;
      }
      messages.push(parsed);
    } catch {
      process.stderr.write(`warn: line ${i + 1} skipped\n`);
    }
  }
  return messages;
}

/** Return open tasks assigned to `bot` (oldest first), deduplicated by first assignment. */
export function openTasks(messages, bot) {
  if (typeof bot !== 'string' || !BOT_RE.test(bot)) {
    throw new Error(`invalid bot name "${bot}": must match ^[a-z][a-z0-9-]{0,39}$`);
  }
  if (!Array.isArray(messages)) {
    throw new Error('messages must be an array');
  }

  const tasks = new Map();
  const closed = new Set();

  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    if (!m || typeof m !== 'object') continue;
    const taskId = m.task_id;
    if (typeof taskId !== 'string' || !taskId) continue;

    if (
      m.type === 'status' &&
      (m.from === 'manager' || m.from === 'owner') &&
      Array.isArray(m.mentions) &&
      m.mentions.includes(bot) &&
      !tasks.has(taskId)
    ) {
      tasks.set(taskId, {
        task_id: taskId,
        from: m.from,
        ts: m.ts,
        body: m.body,
        claimed: false,
        assignIndex: i,
      });
    }

    if (m.from === bot) {
      if (m.type === 'done' || m.type === 'verdict') {
        closed.add(taskId);
      } else if (m.type === 'status') {
        const entry = tasks.get(taskId);
        if (entry && i > entry.assignIndex) {
          entry.claimed = true;
        }
      }
    }
  }

  const result = [];
  for (const entry of tasks.values()) {
    if (closed.has(entry.task_id)) continue;
    result.push({
      task_id: entry.task_id,
      from: entry.from,
      ts: entry.ts,
      body: entry.body,
      claimed: entry.claimed,
    });
  }
  return result;
}

/** Validate and append one message line to `<boardDir>/<project>.jsonl`. */
export function postMessage({
  boardDir,
  project,
  from,
  type,
  mentions,
  task_id,
  reply_to,
  body,
}) {
  const dir = resolveBoardDir(boardDir);
  const slug = projectSlug(project);
  const message = {
    id: `${Date.now()}-${randomBytes(3).toString('hex')}`,
    ts: new Date().toISOString(),
    from,
    type,
    mentions: mentions === undefined ? [] : mentions,
    task_id: task_id === undefined ? null : task_id,
    reply_to: reply_to === undefined ? null : reply_to,
    body,
  };

  const errors = validateMessage(message);
  if (errors.length > 0) {
    throw new Error(errors.join('; '));
  }

  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${slug}.jsonl`);
  appendFileSync(file, `${JSON.stringify(message)}\n`, 'utf8');
  return message;
}

function parseFlags(args, allowedFlags) {
  const opts = {};
  for (let i = 0; i < args.length; i++) {
    const token = args[i];
    if (!token.startsWith('-')) {
      return { error: `unexpected argument "${token}"`, usage: true };
    }
    const eqIdx = token.indexOf('=');
    const flag = eqIdx >= 0 ? token.slice(0, eqIdx) : token;
    if (!allowedFlags.has(flag)) {
      return { error: `unknown flag "${flag}"`, usage: true };
    }
    let val;
    if (eqIdx >= 0) {
      val = token.slice(eqIdx + 1);
    } else {
      if (i + 1 >= args.length) {
        return { error: `missing value for ${flag}`, usage: false };
      }
      val = args[++i];
    }
    opts[flag] = val;
  }
  return { opts };
}

function fail(message) {
  process.stderr.write(`ERROR: ${message}\n`);
  return 1;
}

function failUsage(message) {
  if (message) process.stderr.write(`ERROR: ${message}\n`);
  process.stderr.write(`${USAGE}\n`);
  return 1;
}

/** CLI entrypoint for board operations. */
export function main(argv = process.argv.slice(2)) {
  if (!argv.length) {
    return failUsage();
  }
  const [cmd, ...rest] = argv;

  if (cmd === 'post') {
    const allowed = new Set([
      '--project',
      '--from',
      '--type',
      '--mentions',
      '--task-id',
      '--reply-to',
      '--body',
      '--board-dir',
    ]);
    const parsed = parseFlags(rest, allowed);
    if (parsed.error) return parsed.usage ? failUsage(parsed.error) : fail(parsed.error);
    const o = parsed.opts;

    let body = o['--body'];
    if (typeof body === 'string' && body.startsWith('@')) {
      const bodyPath = body.slice(1);
      if (!bodyPath) return fail('invalid @file body path');
      try {
        body = readFileSync(bodyPath, 'utf8');
      } catch (err) {
        return fail(`cannot read body file "${bodyPath}": ${err.message}`);
      }
    }

    const mentions = o['--mentions'] === undefined
      ? []
      : o['--mentions'] === ''
        ? []
        : o['--mentions'].split(',');

    try {
      const msg = postMessage({
        boardDir: o['--board-dir'],
        project: o['--project'],
        from: o['--from'],
        type: o['--type'],
        mentions,
        task_id: o['--task-id'] ?? null,
        reply_to: o['--reply-to'] ?? null,
        body,
      });
      process.stdout.write(`${JSON.stringify(msg)}\n`);
      return 0;
    } catch (err) {
      return fail(err.message);
    }
  }

  if (cmd === 'open') {
    const allowed = new Set(['--project', '--for', '--board-dir']);
    const parsed = parseFlags(rest, allowed);
    if (parsed.error) return parsed.usage ? failUsage(parsed.error) : fail(parsed.error);
    const o = parsed.opts;

    try {
      const dir = resolveBoardDir(o['--board-dir']);
      const slug = projectSlug(o['--project']);
      const bot = o['--for'];
      if (typeof bot !== 'string' || !BOT_RE.test(bot)) {
        return fail(`invalid --for "${bot}": must match ^[a-z][a-z0-9-]{0,39}$`);
      }
      const messages = readBoard(join(dir, `${slug}.jsonl`));
      const tasks = openTasks(messages, bot);
      process.stdout.write(`${JSON.stringify(tasks)}\n`);
      return 0;
    } catch (err) {
      return fail(err.message);
    }
  }

  if (cmd === 'tail') {
    const allowed = new Set(['--project', '-n', '--board-dir']);
    const parsed = parseFlags(rest, allowed);
    if (parsed.error) return parsed.usage ? failUsage(parsed.error) : fail(parsed.error);
    const o = parsed.opts;

    let count = 20;
    if (o['-n'] !== undefined) {
      if (!/^\d+$/.test(o['-n'])) {
        return fail(`invalid -n "${o['-n']}": must be a non-negative integer`);
      }
      count = Number.parseInt(o['-n'], 10);
    }

    try {
      const dir = resolveBoardDir(o['--board-dir']);
      const slug = projectSlug(o['--project']);
      const messages = readBoard(join(dir, `${slug}.jsonl`));
      const slice = count === 0 ? [] : messages.slice(-count);
      for (const m of slice) {
        process.stdout.write(`${JSON.stringify(m)}\n`);
      }
      return 0;
    } catch (err) {
      return fail(err.message);
    }
  }

  return failUsage(`unknown command "${cmd}"`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
