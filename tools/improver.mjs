#!/usr/bin/env node
// Hill-climbing evaluator for the Improver bot. No dependencies (Node 18+).
// Commands:
//   node tools/improver.mjs baseline --log <path.tsv> [--config improver.json] [--main main]
//   node tools/improver.mjs try --note "<text>" --log <path.tsv> [--config improver.json] [--main main]
//   node tools/improver.mjs status --log <path.tsv> [--config improver.json] [--main main]
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { validateImprover } from './validate-improver.mjs';

export const SUPPRESSIONS = [
  'eslint-disable',
  '@ts-ignore',
  '@ts-expect-error',
  '# noqa',
  '# type: ignore',
  'istanbul ignore',
  'pragma: no cover',
];

const BUILTIN_PROTECTED_BASE = [
  '**/*.test.*',
  '**/*.spec.*',
  '**/__tests__/**',
  'test/**',
  'tests/**',
  '**/test/**',
  '**/tests/**',
  '**/test_*.py',
  '**/*_test.py',
  '**/*_test.go',
  '**/conftest.py',
  '**/pytest.ini',
  '**/tox.ini',
  '**/fixtures/**',
  '**/__mocks__/**',
  '**/__snapshots__/**',
  '.github/**',
  '.gitlab-ci.yml',
  '**/*.config.*',
  '**/tsconfig*.json',
  '**/.eslintrc*',
  '**/.babelrc*',
  '**/.npmrc',
  '**/pyproject.toml',
  '**/setup.cfg',
  '**/package.json',
  '**/package-lock.json',
  '**/pnpm-lock.yaml',
  '**/yarn.lock',
  '**/*.lock',
  '**/requirements*.txt',
  '**/go.mod',
  '**/go.sum',
  '**/.env*',
];

// Test and build output can be large; the default 1 MB buffer would fail a passing run.
const MAX_BUFFER = 256 * 1024 * 1024;

const TSV_HEADER = 'time\tcommit\tscore\tchange_pct\tstatus\treason\tnote\n';
const NUMBER_RE = /^-?\d+(\.\d+)?([eE][-+]?\d+)?$/;

const normPath = (p) => p.replace(/\\/g, '/').replace(/^\.\//, '');

/** Match a POSIX-style relative path against a glob supporting **, *, and ?. */
export function matchGlob(glob, filePath) {
  const g = normPath(glob);
  const f = normPath(filePath);
  if (g === '**') return true;

  let re = '^';
  let i = 0;
  while (i < g.length) {
    if (g[i] === '*' && g[i + 1] === '*') {
      if (g[i + 2] === '/') {
        re += '(?:.+/)?';
        i += 3;
      } else {
        re += '.*';
        i += 2;
      }
    } else if (g[i] === '*') {
      re += '[^/]*';
      i += 1;
    } else if (g[i] === '?') {
      re += '[^/]';
      i += 1;
    } else {
      re += g[i].replace(/[.+^${}()|[\]\\]/g, '\\$&');
      i += 1;
    }
  }
  re += '$';
  return new RegExp(re).test(f);
}

function out(obj, code = 0) {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
  return code;
}

function git(args, cwd = process.cwd()) {
  return spawnSync('git', ['-c', 'core.quotePath=false', ...args], {
    cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: MAX_BUFFER,
  });
}

function runShell(cmd, timeoutMs, cwd) {
  return spawnSync(cmd, {
    cwd, shell: true, timeout: timeoutMs, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: MAX_BUFFER,
  });
}

function parseScoreStdout(stdout) {
  const lines = String(stdout ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { ok: false, reason: 'empty stdout' };
  const last = lines[lines.length - 1];
  if (!NUMBER_RE.test(last)) return { ok: false, reason: `non-numeric output: ${last.slice(0, 60)}` };
  const value = Number(last);
  if (!Number.isFinite(value)) return { ok: false, reason: 'non-finite score' };
  return { ok: true, value };
}

function median(nums) {
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function measure(cmd, runs, timeoutMs, cwd) {
  const values = [];
  for (let i = 0; i < runs; i++) {
    const res = runShell(cmd, timeoutMs, cwd);
    if (res.error) return { ok: false, reason: res.error.message };
    if (res.status !== 0) return { ok: false, reason: `exit ${res.status}` };
    const parsed = parseScoreStdout(res.stdout);
    if (!parsed.ok) return parsed;
    values.push(parsed.value);
  }
  const sorted = [...values].sort((a, b) => a - b);
  return { ok: true, median: median(values), min: sorted[0], max: sorted[sorted.length - 1], values };
}

function normalizeConfig(raw) {
  return {
    score: {
      command: raw.score.command,
      direction: raw.score.direction,
      runs: raw.score.runs ?? 1,
      minGainPercent: raw.score.minGainPercent,
    },
    mustNotWorsen: (raw.mustNotWorsen ?? []).map((m) => ({
      name: m.name,
      command: m.command,
      direction: m.direction,
      runs: m.runs ?? 1,
      tolerancePercent: m.tolerancePercent,
    })),
    fastChecks: raw.fastChecks ?? [],
    fullTests: raw.fullTests,
    allow: raw.allow ?? ['**'],
    protect: raw.protect ?? [],
    maxChangedLines: raw.maxChangedLines ?? 80,
    maxFiles: raw.maxFiles ?? 3,
    budget: {
      maxTries: raw.budget?.maxTries ?? 20,
      maxMinutes: raw.budget?.maxMinutes ?? 60,
      minutesPerTry: raw.budget?.minutesPerTry ?? 10,
      missesToStop: raw.budget?.missesToStop ?? 5,
      crashesToStop: raw.budget?.crashesToStop ?? 3,
      target: raw.budget?.target ?? null,
    },
    approved: raw.approved,
  };
}

function checkGuards(configName, mainBranch) {
  const inside = git(['rev-parse', '--is-inside-work-tree']);
  if (inside.status !== 0 || inside.stdout.trim() !== 'true') {
    return { ok: false, reason: 'not inside a git work tree' };
  }

  const branchRes = git(['rev-parse', '--abbrev-ref', 'HEAD']);
  const branch = branchRes.stdout.trim();
  if (branchRes.status !== 0 || !branch.startsWith('improver/')) {
    return { ok: false, reason: `branch "${branch || 'unknown'}" does not start with improver/` };
  }

  const gitDirRes = git(['rev-parse', '--git-dir']);
  const commonDirRes = git(['rev-parse', '--git-common-dir']);
  if (gitDirRes.status !== 0 || commonDirRes.status !== 0) {
    return { ok: false, reason: 'cannot inspect git worktree directories' };
  }
  const absGitDir = resolve(process.cwd(), gitDirRes.stdout.trim());
  const absCommonDir = resolve(process.cwd(), commonDirRes.stdout.trim());
  const sameDir = process.platform === 'win32'
    ? absGitDir.toLowerCase() === absCommonDir.toLowerCase()
    : absGitDir === absCommonDir;
  if (sameDir) {
    return { ok: false, reason: 'must run in a linked worktree, not the main checkout' };
  }

  const topRes = git(['rev-parse', '--show-toplevel']);
  if (topRes.status !== 0) {
    return { ok: false, reason: 'cannot resolve worktree root' };
  }
  const root = resolve(topRes.stdout.trim());

  if (mainBranch.startsWith('-') || mainBranch.startsWith('improver/') || mainBranch === branch) {
    return { ok: false, reason: `--main "${mainBranch}" must be the trusted default branch` };
  }
  if (configName.startsWith('-')) {
    return { ok: false, reason: `--config "${configName}" is not a path` };
  }

  const cfgPath = normPath(configName);
  const showRes = git(['show', `${mainBranch}:${cfgPath}`], root);
  if (showRes.status !== 0) {
    return { ok: false, reason: `cannot read ${cfgPath} from ${mainBranch}` };
  }

  let raw;
  try {
    raw = JSON.parse(showRes.stdout);
  } catch (e) {
    return { ok: false, reason: `invalid JSON in ${mainBranch}:${cfgPath}` };
  }

  const errors = validateImprover(raw);
  if (errors.length > 0) {
    return { ok: false, reason: `invalid config: ${errors[0]}` };
  }

  return { ok: true, root, branch, configPath: cfgPath, config: normalizeConfig(raw) };
}

const cleanCell = (v) => String(v ?? '-').replace(/[\t\r\n]+/g, ' ').trim() || '-';

function appendLog(logPath, row) {
  mkdirSync(dirname(logPath), { recursive: true });
  if (!existsSync(logPath) || readFileSync(logPath, 'utf8').trim() === '') {
    writeFileSync(logPath, TSV_HEADER, 'utf8');
  }
  const line = [
    cleanCell(row.time),
    cleanCell(row.commit),
    row.score === undefined || row.score === null ? '-' : String(row.score),
    row.changePct === undefined || row.changePct === null ? '-' : String(row.changePct),
    cleanCell(row.status),
    cleanCell(row.reason),
    cleanCell(row.note),
  ].join('\t');
  appendFileSync(logPath, `${line}\n`, 'utf8');
}

function readLogSession(logPath) {
  if (!existsSync(logPath)) return null;
  const lines = readFileSync(logPath, 'utf8').split(/\r?\n/).filter(Boolean);
  if (lines.length <= 1) return null;
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const [time, commit, score, changePct, status, reason, note] = lines[i].split('\t');
    rows.push({ time, commit, score, changePct, status, reason, note });
  }
  let baseIdx = -1;
  for (let i = rows.length - 1; i >= 0; i--) {
    if (rows[i].status === 'baseline') {
      baseIdx = i;
      break;
    }
  }
  if (baseIdx === -1) return null;
  return rows.slice(baseIdx);
}

function getLastKept(sessionRows) {
  for (let i = sessionRows.length - 1; i >= 0; i--) {
    const r = sessionRows[i];
    if (r.status === 'baseline' || r.status === 'keep' || r.status === 'keep-simplify') {
      return { commit: r.commit, score: Number(r.score) };
    }
  }
  return null;
}

function resetWorktree(commit, root) {
  // Only reset to a commit already in this branch's history, so a stale or edited log cannot drop kept work.
  const anc = git(['merge-base', '--is-ancestor', commit, 'HEAD'], root);
  if (anc.status !== 0) throw new Error(`refusing reset: ${commit} is not an ancestor of HEAD`);
  const reset = git(['reset', '--hard', commit], root);
  if (reset.status !== 0) throw new Error(`git reset failed: ${reset.stderr.trim()}`);
  const clean = git(['clean', '-fd'], root);
  if (clean.status !== 0) throw new Error(`git clean failed: ${clean.stderr.trim()}`);
}

function countLines(buf) {
  if (buf.length === 0) return 0;
  let lines = 1;
  for (let i = 0; i < buf.length; i++) {
    if (buf[i] === 10) lines++;
  }
  if (buf[buf.length - 1] === 10) lines--;
  return lines;
}

function inspectDiff(lastKeptCommit, root) {
  const nameRes = git(['diff', '--no-renames', '--name-only', lastKeptCommit], root);
  const untrackedRes = git(['ls-files', '--others', '--exclude-standard'], root);
  const numstatRes = git(['diff', '--no-renames', '--numstat', lastKeptCommit], root);
  const patchRes = git(['diff', '--no-renames', '-U0', lastKeptCommit], root);

  const trackedChanged = nameRes.stdout.split(/\r?\n/).filter(Boolean).map(normPath);
  const untracked = untrackedRes.stdout.split(/\r?\n/).filter(Boolean).map(normPath);
  const files = Array.from(new Set([...trackedChanged, ...untracked]));

  let addedLines = 0;
  let deletedLines = 0;
  for (const line of numstatRes.stdout.split(/\r?\n/)) {
    if (!line) continue;
    const [a, d] = line.split('\t');
    const na = a === '-' ? 0 : Number(a);
    const nd = d === '-' ? 0 : Number(d);
    if (Number.isFinite(na)) addedLines += na;
    if (Number.isFinite(nd)) deletedLines += nd;
  }

  const trackedSet = new Set(trackedChanged);
  const untrackedContents = [];
  for (const f of untracked) {
    if (trackedSet.has(f)) continue;
    try {
      const buf = readFileSync(resolve(root, f));
      addedLines += countLines(buf);
      if (!buf.includes(0)) untrackedContents.push(buf.toString('utf8'));
    } catch {
      // Unreadable file still counts in `files`.
    }
  }

  const addedTextLines = [];
  let inHunk = false;
  for (const line of patchRes.stdout.split(/\r?\n/)) {
    if (line.startsWith('diff --git ')) {
      inHunk = false;
    } else if (line.startsWith('@@')) {
      inHunk = true;
    } else if (inHunk && line.startsWith('+')) {
      addedTextLines.push(line.slice(1));
    }
  }
  for (const text of untrackedContents) {
    for (const line of text.split(/\r?\n/)) addedTextLines.push(line);
  }

  return {
    files,
    addedLines,
    deletedLines,
    totalChangedLines: addedLines + deletedLines,
    netAddedLines: addedLines - deletedLines,
    netRemovedLines: deletedLines - addedLines,
    addedTextLines,
  };
}

function findSuppression(addedTextLines) {
  for (const line of addedTextLines) {
    for (const token of SUPPRESSIONS) {
      if (line.includes(token)) return token;
    }
  }
  return null;
}

function metaPathFor(logPath) {
  return `${logPath}.meta.json`;
}

function handleBaseline(guard, logPath) {
  const { root, config } = guard;
  const dirty = git(['status', '--porcelain'], root);
  if (dirty.status !== 0 || dirty.stdout.trim() !== '') {
    return out({ status: 'refused', reason: 'baseline needs a clean worktree; commit or remove changes first' }, 2);
  }
  const timeoutMs = config.budget.minutesPerTry * 60000;
  const res = measure(config.score.command, config.score.runs, timeoutMs, root);
  if (!res.ok) {
    return out({ status: 'crash', reason: `score crash: ${res.reason}` }, 0);
  }

  const spread = res.median === 0
    ? (res.max - res.min === 0 ? 0 : Infinity)
    : ((res.max - res.min) / Math.abs(res.median)) * 100;

  if (spread > config.score.minGainPercent) {
    return out({
      status: 'stop',
      reason: 'score too noisy',
      score: res.median,
      spreadPercent: Number.isFinite(spread) ? Number(spread.toFixed(2)) : null,
      minGainPercent: config.score.minGainPercent,
    }, 0);
  }

  const mnwBaseline = {};
  for (const item of config.mustNotWorsen) {
    const mRes = measure(item.command, item.runs, timeoutMs, root);
    if (!mRes.ok) {
      return out({ status: 'stop', reason: `mustNotWorsen baseline crash (${item.name}): ${mRes.reason}` }, 0);
    }
    mnwBaseline[item.name] = mRes.median;
  }

  const headSha = git(['rev-parse', '--short', 'HEAD'], root).stdout.trim();
  mkdirSync(dirname(logPath), { recursive: true });
  writeFileSync(metaPathFor(logPath), JSON.stringify({ head: headSha, mustNotWorsen: mnwBaseline }, null, 2), 'utf8');

  appendLog(logPath, {
    time: new Date().toISOString(),
    commit: headSha,
    score: res.median,
    changePct: 0,
    status: 'baseline',
    reason: '-',
    note: 'baseline',
  });

  return out({ status: 'baseline', commit: headSha, score: res.median }, 0);
}

function computeChanges(oldScore, newScore, direction) {
  if (oldScore === 0) {
    if (newScore === 0) return { rawChangePct: 0, gainPct: 0 };
    const rawChangePct = newScore > 0 ? Infinity : -Infinity;
    const gainPct = direction === 'lower' ? -rawChangePct : rawChangePct;
    return { rawChangePct, gainPct };
  }
  const rawChangePct = ((newScore - oldScore) / Math.abs(oldScore)) * 100;
  const gainPct = direction === 'lower' ? -rawChangePct : rawChangePct;
  return { rawChangePct, gainPct };
}

function checkMustNotWorsen(config, logPath, timeoutMs, root) {
  if (config.mustNotWorsen.length === 0) return { ok: true };
  let meta = { mustNotWorsen: {} };
  if (existsSync(metaPathFor(logPath))) {
    meta = JSON.parse(readFileSync(metaPathFor(logPath), 'utf8'));
  }
  for (const item of config.mustNotWorsen) {
    const baseVal = meta.mustNotWorsen?.[item.name];
    if (typeof baseVal !== 'number') {
      return { ok: false, reason: `mustNotWorsen missing baseline: ${item.name}` };
    }
    const res = measure(item.command, item.runs, timeoutMs, root);
    if (!res.ok) {
      return { ok: false, reason: `mustNotWorsen crashed (${item.name}): ${res.reason}` };
    }
    const worsenPct = baseVal === 0
      ? ((item.direction === 'lower' ? res.median > 0 : res.median < 0) ? Infinity : 0)
      : item.direction === 'lower'
        ? ((res.median - baseVal) / Math.abs(baseVal)) * 100
        : ((baseVal - res.median) / Math.abs(baseVal)) * 100;
    if (worsenPct > item.tolerancePercent) {
      return { ok: false, reason: `mustNotWorsen failed: ${item.name}` };
    }
  }
  return { ok: true };
}

function handleTry(guard, logPath, note) {
  const { root, config, configPath } = guard;
  const session = readLogSession(logPath);
  if (!session) {
    return out({ status: 'refused', reason: 'no baseline in log; run baseline first' }, 2);
  }
  const lastKept = getLastKept(session);
  if (!lastKept) {
    return out({ status: 'refused', reason: 'no baseline commit in log' }, 2);
  }

  const protectedGlobs = [configPath, ...BUILTIN_PROTECTED_BASE, ...config.protect];
  const diff = inspectDiff(lastKept.commit, root);
  const timeoutMs = config.budget.minutesPerTry * 60000;
  const now = new Date().toISOString();

  const reject = (reason) => {
    resetWorktree(lastKept.commit, root);
    appendLog(logPath, { time: now, commit: '-', score: null, changePct: null, status: 'rejected', reason, note });
    return out({ status: 'rejected', reason, note }, 0);
  };

  for (const file of diff.files) {
    if (protectedGlobs.some((g) => matchGlob(g, file))) {
      return reject(`protected path: ${file}`);
    }
    if (!config.allow.some((g) => matchGlob(g, file))) {
      return reject(`outside allow: ${file}`);
    }
  }

  if (diff.files.length > config.maxFiles || diff.totalChangedLines > config.maxChangedLines) {
    return reject(`too big (${diff.totalChangedLines} lines, ${diff.files.length} files)`);
  }

  const suppression = findSuppression(diff.addedTextLines);
  if (suppression) {
    return reject(`suppression added: ${suppression}`);
  }

  const discard = (reason, score = null, changePct = null) => {
    resetWorktree(lastKept.commit, root);
    appendLog(logPath, { time: now, commit: '-', score, changePct, status: 'discard', reason, note });
    return out({ status: 'discard', reason, ...(score !== null ? { score } : {}), ...(changePct !== null ? { change_pct: changePct } : {}), note }, 0);
  };

  for (const cmd of config.fastChecks) {
    const res = runShell(cmd, timeoutMs, root);
    if (res.error || res.status !== 0) {
      return discard(`fastCheck failed: ${cmd}`);
    }
  }

  const scoreRes = measure(config.score.command, config.score.runs, timeoutMs, root);
  if (!scoreRes.ok) {
    resetWorktree(lastKept.commit, root);
    const reason = `score crash: ${scoreRes.reason}`;
    appendLog(logPath, { time: now, commit: '-', score: null, changePct: null, status: 'crash', reason, note });
    return out({ status: 'crash', reason, note }, 0);
  }

  const newScore = scoreRes.median;
  const { rawChangePct, gainPct } = computeChanges(lastKept.score, newScore, config.score.direction);
  const roundedChangePct = Number.isFinite(rawChangePct) ? Number(rawChangePct.toFixed(2)) : null;
  const minGain = config.score.minGainPercent;

  let keepStatus = null;
  if (gainPct >= minGain) {
    if (gainPct < 2 * minGain && diff.netAddedLines > 20) {
      return discard('too much code for the gain', newScore, roundedChangePct);
    }
    keepStatus = 'keep';
  } else if (Math.abs(rawChangePct) < minGain && diff.netRemovedLines >= 10) {
    // Small losses must not add up across simplifications: stay within minGain of the baseline.
    const baselineScore = Number(session[0].score);
    const vsBaseline = computeChanges(baselineScore, newScore, config.score.direction).gainPct;
    if (vsBaseline <= -minGain) return discard('simplify drifts below baseline', newScore, roundedChangePct);
    keepStatus = 'keep-simplify';
  } else {
    return discard(gainPct < 0 ? 'score worsened' : 'gain below minGainPercent', newScore, roundedChangePct);
  }

  const fullRes = runShell(config.fullTests, timeoutMs, root);
  if (fullRes.error || fullRes.status !== 0) {
    return discard('fullTests failed', newScore, roundedChangePct);
  }

  const mnwRes = checkMustNotWorsen(config, logPath, timeoutMs, root);
  if (!mnwRes.ok) {
    return discard(mnwRes.reason, newScore, roundedChangePct);
  }

  const addRes = git(['add', '-A'], root);
  if (addRes.status !== 0) {
    return discard('git add failed', newScore, roundedChangePct);
  }

  const cleanNote = cleanCell(note);
  const changeLabel = roundedChangePct === null ? 'n/a' : `${roundedChangePct > 0 ? '+' : ''}${roundedChangePct}`;
  const commitMsg = keepStatus === 'keep'
    ? `perf(improver): ${cleanNote === '-' ? 'improve score' : cleanNote} (${lastKept.score} -> ${newScore}, ${changeLabel}%)`
    : `refactor(improver): simplify, ${cleanNote === '-' ? 'remove code' : cleanNote}`;

  const commitRes = git(['commit', '-m', commitMsg], root);
  if (commitRes.status !== 0) {
    return discard('git commit failed', newScore, roundedChangePct);
  }

  const newCommit = git(['rev-parse', '--short', 'HEAD'], root).stdout.trim();
  appendLog(logPath, {
    time: now,
    commit: newCommit,
    score: newScore,
    changePct: roundedChangePct ?? '-',
    status: keepStatus,
    reason: '-',
    note,
  });

  return out({
    status: keepStatus,
    commit: newCommit,
    score: newScore,
    change_pct: roundedChangePct,
    note,
  }, 0);
}

function handleStatus(guard, logPath) {
  const { config } = guard;
  const session = readLogSession(logPath);
  if (!session) {
    return out({
      status: 'stop',
      reason: 'no baseline in log',
      action: 'stop: no baseline in log',
      tries: 0,
      keeps: 0,
      missesInARow: 0,
      crashesInARow: 0,
      minutesUsed: 0,
    }, 0);
  }

  const baselineRow = session[0];
  const baseMs = Date.parse(baselineRow.time);
  const minutesUsed = Number.isFinite(baseMs) ? Math.max(0, Number(((Date.now() - baseMs) / 60000).toFixed(2))) : 0;

  let tries = 0;
  let keeps = 0;
  let lastKeptScore = Number(baselineRow.score);
  for (let i = 1; i < session.length; i++) {
    tries++;
    const r = session[i];
    if (r.status === 'keep' || r.status === 'keep-simplify') {
      keeps++;
      lastKeptScore = Number(r.score);
    }
  }

  let missesInARow = 0;
  for (let i = session.length - 1; i >= 1; i--) {
    const s = session[i].status;
    if (s === 'keep' || s === 'keep-simplify') break;
    if (s === 'discard' || s === 'rejected' || s === 'crash') missesInARow++;
  }

  let crashesInARow = 0;
  for (let i = session.length - 1; i >= 1; i--) {
    if (session[i].status !== 'crash') break;
    crashesInARow++;
  }

  let stopReason = null;
  if (config.budget.target !== null) {
    const hit = config.score.direction === 'lower'
      ? lastKeptScore <= config.budget.target
      : lastKeptScore >= config.budget.target;
    if (hit) stopReason = 'target reached';
  }
  if (!stopReason && tries >= config.budget.maxTries) stopReason = 'maxTries reached';
  if (!stopReason && minutesUsed >= config.budget.maxMinutes) stopReason = 'maxMinutes reached';
  if (!stopReason && crashesInARow >= config.budget.crashesToStop) stopReason = 'crashesToStop reached';
  if (!stopReason && missesInARow >= config.budget.missesToStop) stopReason = 'missesToStop reached';

  return out({
    status: stopReason ? 'stop' : 'continue',
    ...(stopReason ? { reason: stopReason } : {}),
    action: stopReason ? `stop: ${stopReason}` : 'continue',
    tries,
    keeps,
    missesInARow,
    crashesInARow,
    minutesUsed,
    lastKeptScore,
  }, 0);
}

function parseArgs(argv) {
  if (argv.length === 0) return { error: 'missing command (baseline, try, status)' };
  const cmd = argv[0];
  if (!['baseline', 'try', 'status'].includes(cmd)) return { error: `unknown command: ${cmd}` };

  const opts = { cmd, log: null, config: 'improver.json', main: 'main', note: '' };
  for (let i = 1; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--log' || arg === '--config' || arg === '--main' || arg === '--note') {
      if (i + 1 >= argv.length) return { error: `missing value for ${arg}` };
      opts[arg.slice(2)] = argv[++i];
    } else {
      return { error: `unknown flag: ${arg}` };
    }
  }
  if (!opts.log) return { error: 'missing required --log <path>' };
  return opts;
}

function main(argv) {
  const opts = parseArgs(argv);
  if (opts.error) return out({ status: 'error', reason: opts.error }, 1);

  const logPath = resolve(process.cwd(), opts.log);
  const guard = checkGuards(opts.config, opts.main);
  if (!guard.ok) return out({ status: 'refused', reason: guard.reason }, 2);

  if (opts.cmd === 'baseline') return handleBaseline(guard, logPath);
  if (opts.cmd === 'try') return handleTry(guard, logPath, opts.note);
  return handleStatus(guard, logPath);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (e) {
    process.exitCode = out({ status: 'error', reason: String(e?.message ?? e) }, 3);
  }
}
