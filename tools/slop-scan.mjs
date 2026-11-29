#!/usr/bin/env node
// Scans a unified diff or git branch diff for AI slop tells on added lines only.
// Node.js built-ins only (Node 18+). Zero dependencies; safe for untrusted PRs.
// Usage:
//   node tools/slop-scan.mjs [--base <ref>] [--diff <file>] [--config <file>] [--message <file>] [--json]

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const SUPPRESSIONS = [
  'eslint-disable',
  '@ts-ignore',
  '@ts-expect-error',
  '# noqa',
  '# type: ignore',
  'istanbul ignore',
  'pragma: no cover',
];

export const STOCK_WORDS = [
  'delve',
  'tapestry',
  'testament',
  'seamlessly',
  'seamless',
  'leverage',
  'elevate',
  'unlock',
  'empower',
  'cutting-edge',
  'game-changer',
  'realm',
  'pivotal',
  'vibrant',
  'embark',
  'foster',
  'robust',
];

const CODE_FILES = [
  '**/*.js', '**/*.jsx', '**/*.ts', '**/*.tsx', '**/*.mjs', '**/*.cjs',
  '**/*.py', '**/*.go', '**/*.rb', '**/*.java', '**/*.cs', '**/*.php',
  '**/*.rs', '**/*.kt', '**/*.swift', '**/*.vue', '**/*.svelte',
];

const TS_FILES = ['**/*.ts', '**/*.tsx', '**/*.vue', '**/*.svelte'];
const JS_FILES = ['**/*.js', '**/*.jsx', '**/*.ts', '**/*.tsx', '**/*.mjs', '**/*.cjs', '**/*.vue', '**/*.svelte'];
const PY_FILES = ['**/*.py'];
const TEST_FILES = [
  '**/*.test.*', '**/*.spec.*', '**/__tests__/**', '**/test/**', '**/tests/**',
  '**/test_*.py', '**/*_test.py', '**/*_test.go', '**/*Test.java', '**/*Test.kt', '**/*Tests.cs',
];
const UI_FILES = ['**/*.css', '**/*.scss', '**/*.html', '**/*.jsx', '**/*.tsx', '**/*.vue', '**/*.svelte'];
const WRITING_FILES = ['**/*.md', '**/*.mdx', '**/*.txt'];
const NON_SOURCE_EXCLUDES = ['**/scripts/**', '**/bin/**', '**/tools/**'];

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function buildWordsPattern(words) {
  if (!words.length) return null;
  const sorted = [...words].sort((a, b) => b.length - a.length).map(escapeRegex);
  return new RegExp(`\\b(?:${sorted.join('|')})\\b`, 'i');
}

const SUPPRESSION_PATTERN = new RegExp(
  `(?:${SUPPRESSIONS.map((s) => escapeRegex(s).replace(/ +/g, '\\s+')).join('|')})`,
);

export const RULES = [
  // Block: broken or fake code/tests
  {
    id: 'skipped-test',
    lane: 'code',
    level: 'block',
    files: TEST_FILES,
    pattern: /(?:(?<!@pytest\.mark)\.skip\s*\(|\b(?:xit|xdescribe)\s*\(|@pytest\.mark\.skip\b(?![^\n]*\breason\s*=))/,
    message: 'Skipped test added without an active check or reason',
    source: 'https://github.com/cursor/plugins',
  },
  {
    id: 'empty-assert',
    lane: 'code',
    level: 'block',
    files: CODE_FILES,
    pattern: /(?:\bexpect\s*\(\s*true\s*\)\s*\.\s*toBe\s*\(\s*true\s*\)|\bassert\s+True\b)/,
    message: 'Empty assertion proves nothing',
    source: 'https://github.com/cursor/plugins',
  },
  {
    id: 'stub-marker',
    lane: 'code',
    level: 'block',
    files: CODE_FILES,
    pattern: /\b(?:TODO:\s*implement|rest\s+of\s+(?:the\s+)?code|existing\s+code\s+here)\b/i,
    message: 'Leftover stub marker instead of finished code',
    source: 'https://github.com/cursor/plugins',
  },

  // Fix: code lane
  {
    id: 'suppression',
    lane: 'code',
    level: 'fix',
    files: CODE_FILES,
    pattern: SUPPRESSION_PATTERN,
    message: 'Lint or type suppression added; fix the cause or explain with slop-ignore',
    source: 'https://github.com/cursor/plugins',
  },
  {
    id: 'ts-any',
    lane: 'code',
    level: 'fix',
    files: TS_FILES,
    pattern: /(?::\s*any\b|\bas\s+any\b|\bas\s+unknown\s+as\b)/,
    message: 'Type escape via any or double cast; use a narrow type or explain',
    source: 'https://github.com/cursor/plugins',
  },
  {
    id: 'debug-print',
    lane: 'code',
    level: 'fix',
    files: JS_FILES,
    exclude: NON_SOURCE_EXCLUDES,
    pattern: /(?:\bconsole\.log\s*\(|\bdebugger\s*;)/,
    message: 'Debug statement left in source file',
    source: 'https://github.com/cursor/plugins',
  },
  {
    id: 'debug-print-py',
    lane: 'code',
    level: 'fix',
    files: PY_FILES,
    exclude: NON_SOURCE_EXCLUDES,
    pattern: /(?:^|[^\w.])print\s*\(/,
    message: 'Debug print() left in source file',
    source: 'https://github.com/cursor/plugins',
  },
  {
    id: 'no-emoji',
    lane: 'code',
    level: 'fix',
    files: CODE_FILES,
    pattern: /(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F)/u,
    message: 'Emoji in code or commit text',
    source: 'https://github.com/cursor/plugins',
  },

  // Fix: writing lane
  {
    id: 'stock-word',
    lane: 'writing',
    level: 'fix',
    files: WRITING_FILES,
    pattern: buildWordsPattern(STOCK_WORDS),
    message: 'Overused AI stock word; prefer plain concrete wording',
    source: 'https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing',
  },
  {
    id: 'chat-leftover',
    lane: 'writing',
    level: 'fix',
    files: WRITING_FILES,
    pattern: /(?:\bGreat question\b|\bCertainly!|\bI hope this helps\b|\bLet me know if\b|\bAs an AI\b)/i,
    message: 'Conversational AI leftover in written text',
    source: 'https://github.com/blader/humanizer',
  },
  {
    id: 'contrast-cliche',
    lane: 'writing',
    level: 'fix',
    files: WRITING_FILES,
    pattern: /\b(?:not just .{1,60}?,\s*(?:it['’]s|it is|but)|isn['’]t just)\b/i,
    message: 'Negative-parallelism contrast cliche; state the point directly',
    source: 'https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing',
  },
  {
    id: 'em-dash-overuse',
    lane: 'writing',
    level: 'fix',
    files: WRITING_FILES,
    pattern: /—.*—.*—/,
    message: 'More than two em dashes on one line',
    source: 'https://github.com/blader/humanizer',
  },

  // Fix: ui lane
  {
    id: 'ui-transition-all',
    lane: 'ui',
    level: 'fix',
    files: UI_FILES,
    pattern: /\btransition\s*:\s*all\b/i,
    message: 'Avoid transition: all; animate only explicit properties',
    source: 'https://github.com/emilkowalski/skills',
  },
  {
    id: 'ui-ease-in',
    lane: 'ui',
    level: 'fix',
    files: UI_FILES,
    pattern: /\bease-in(?!-out)\b/i,
    message: 'Avoid ease-in on entrances; prefer ease-out or ease-in-out',
    source: 'https://github.com/emilkowalski/skills',
  },
  {
    id: 'ui-h-screen',
    lane: 'ui',
    level: 'fix',
    files: UI_FILES,
    pattern: /\bh-screen\b/,
    message: 'Prefer min-h-dvh / dvh units over h-screen for mobile viewports',
    source: 'https://github.com/ibelick/ui-skills',
  },
];

const globCache = new Map();

// Tiny glob matcher supporting ** and *. Matches normalized forward-slash paths.
export function matchGlob(glob, filePath) {
  let re = globCache.get(glob);
  if (!re) {
    let src = '^';
    let i = 0;
    while (i < glob.length) {
      if (glob[i] === '*' && glob[i + 1] === '*') {
        if (glob[i + 2] === '/') {
          src += '(?:.*/)?';
          i += 3;
        } else {
          src += '.*';
          i += 2;
        }
      } else if (glob[i] === '*') {
        src += '[^/]*';
        i += 1;
      } else {
        src += escapeRegex(glob[i]);
        i += 1;
      }
    }
    src += '$';
    re = new RegExp(src);
    globCache.set(glob, re);
  }
  return re.test(filePath.replace(/\\/g, '/'));
}

function unquoteGitPath(raw) {
  let p = raw.trim();
  if (p.startsWith('"') && p.endsWith('"')) {
    p = p.slice(1, -1)
      .replace(/\\n/g, '\n')
      .replace(/\\t/g, '\t')
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, '\\');
  }
  return p;
}

function parsePlusHeaderPath(line) {
  let raw = line.slice(4);
  if (!raw.startsWith('"')) {
    raw = raw.split('\t')[0];
  } else {
    const endQuote = raw.indexOf('"', 1);
    if (endQuote !== -1) raw = raw.slice(0, endQuote + 1);
  }
  const path = unquoteGitPath(raw);
  if (path === '/dev/null') return null;
  return path.startsWith('b/') ? path.slice(2) : path;
}

// Parse unified diff text into per-file { added: [{line, text}], linesByNum: Map<line, text> }.
function parseUnifiedDiff(diffText) {
  const files = new Map();
  let currentFile = null;
  let oldRemaining = 0;
  let newRemaining = 0;
  let newLineNum = 0;

  const ensureFile = (filePath) => {
    if (!files.has(filePath)) {
      files.set(filePath, { added: [], linesByNum: new Map() });
    }
    return files.get(filePath);
  };

  const lines = diffText.split(/\r?\n/);
  for (const line of lines) {
    if (line.startsWith('diff --git ')) {
      currentFile = null;
      oldRemaining = 0;
      newRemaining = 0;
      continue;
    }

    const inHunk = oldRemaining > 0 || newRemaining > 0;
    if (!inHunk) {
      if (line.startsWith('--- ')) {
        continue;
      }
      if (line.startsWith('+++ ')) {
        currentFile = parsePlusHeaderPath(line);
        continue;
      }
      const hunk = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line);
      if (hunk) {
        oldRemaining = hunk[2] !== undefined ? parseInt(hunk[2], 10) : 1;
        newRemaining = hunk[4] !== undefined ? parseInt(hunk[4], 10) : 1;
        newLineNum = parseInt(hunk[3], 10);
        continue;
      }
      continue;
    }

    if (line.startsWith('\\')) {
      // "\ No newline at end of file" does not consume hunk line counts.
      continue;
    }

    if (line.startsWith('+')) {
      const text = line.slice(1);
      if (currentFile) {
        const entry = ensureFile(currentFile);
        entry.added.push({ line: newLineNum, text });
        entry.linesByNum.set(newLineNum, text);
      }
      newLineNum += 1;
      newRemaining = Math.max(0, newRemaining - 1);
    } else if (line.startsWith('-')) {
      oldRemaining = Math.max(0, oldRemaining - 1);
    } else {
      const text = line.startsWith(' ') ? line.slice(1) : line;
      if (currentFile) {
        ensureFile(currentFile).linesByNum.set(newLineNum, text);
      }
      newLineNum += 1;
      oldRemaining = Math.max(0, oldRemaining - 1);
      newRemaining = Math.max(0, newRemaining - 1);
    }
  }

  return files;
}

function extractSlopIgnore(lineText) {
  if (!lineText) return null;
  const match = /\bslop-ignore\s*:(.*)$/i.exec(lineText);
  if (!match) return null;
  const reason = match[1].trim().replace(/(?:\*\/|-->)\s*$/, '').trim();
  return reason.length > 0 ? reason : null;
}

function ruleMatchesFile(rule, filePath, isCommitMessage) {
  if (isCommitMessage) {
    return rule.lane === 'writing' || rule.id === 'no-emoji';
  }
  if (rule.exclude?.some((g) => matchGlob(g, filePath))) return false;
  return rule.files.some((g) => matchGlob(g, filePath));
}

function buildEffectiveRules(config = {}) {
  const disabled = new Set(Array.isArray(config.disable) ? config.disable : []);
  const allowSet = new Set(
    (Array.isArray(config.allowWords) ? config.allowWords : []).map((w) => String(w).toLowerCase()),
  );
  const extraWords = Array.isArray(config.words) ? config.words.map(String).filter(Boolean) : [];

  const mergedWords = [];
  const seen = new Set();
  for (const w of [...STOCK_WORDS, ...extraWords]) {
    const low = w.toLowerCase();
    if (allowSet.has(low) || seen.has(low)) continue;
    seen.add(low);
    mergedWords.push(w);
  }
  const stockPattern = buildWordsPattern(mergedWords);

  return RULES
    .filter((r) => !disabled.has(r.id))
    .map((r) => (r.id === 'stock-word' ? { ...r, pattern: stockPattern } : r))
    .filter((r) => r.pattern !== null);
}

// Pure scanner for unified diff text (plus optional commit message text).
export function scanDiff(diffText, options = {}) {
  const cfg = options.config ?? {
    disable: options.disable,
    words: options.words,
    allowWords: options.allowWords,
  };
  const activeRules = buildEffectiveRules(cfg);
  const parsed = parseUnifiedDiff(diffText || '');

  const entries = [];
  for (const [file, data] of parsed.entries()) {
    entries.push({ file, isCommitMessage: false, added: data.added, linesByNum: data.linesByNum });
  }

  if (typeof options.message === 'string' && options.message.length > 0) {
    const msgLines = options.message.split(/\r?\n/);
    const linesByNum = new Map();
    const added = msgLines.map((text, idx) => {
      const line = idx + 1;
      linesByNum.set(line, text);
      return { line, text };
    });
    entries.push({
      file: options.messageFile || '<commit-message>',
      isCommitMessage: true,
      added,
      linesByNum,
    });
  }

  const findings = [];
  const kept = [];
  const summary = { block: 0, fix: 0, polish: 0 };

  for (const entry of entries) {
    for (const item of entry.added) {
      const ignoreReason =
        extractSlopIgnore(item.text) ??
        extractSlopIgnore(entry.linesByNum.get(item.line - 1));

      for (const rule of activeRules) {
        if (!ruleMatchesFile(rule, entry.file, entry.isCommitMessage)) continue;
        if (!rule.pattern.test(item.text)) continue;

        const lane = entry.isCommitMessage ? 'writing' : rule.lane;
        const record = {
          file: entry.file,
          line: item.line,
          lane,
          level: rule.level,
          rule: rule.id,
          message: rule.message,
          source: rule.source,
          text: item.text,
        };

        if (ignoreReason) {
          kept.push({ ...record, reason: ignoreReason });
        } else {
          findings.push(record);
          if (Object.hasOwn(summary, rule.level)) summary[rule.level] += 1;
        }
      }
    }
  }

  return { findings, kept, summary };
}

export function formatText(result) {
  const lines = [];
  for (const f of result.findings) {
    lines.push(`${f.file}:${f.line}  ${f.level}  ${f.rule}  ${f.message}`);
  }
  lines.push('kept on record:');
  for (const k of result.kept) {
    lines.push(`  ${k.file}:${k.line}  ${k.level}  ${k.rule}  ${k.reason}`);
  }
  lines.push(
    `summary: ${result.summary.block} block, ${result.summary.fix} fix, ${result.summary.polish} polish` +
      (result.kept.length ? `, ${result.kept.length} kept` : ''),
  );
  return lines.join('\n');
}

function parseArgs(argv) {
  const opts = {
    base: null,
    diffFile: null,
    configFile: null,
    messageFile: null,
    json: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--json') {
      opts.json = true;
    } else if (arg === '--base') {
      if (i + 1 >= argv.length) throw new Error('missing value for --base');
      opts.base = argv[++i];
    } else if (arg === '--diff') {
      if (i + 1 >= argv.length) throw new Error('missing value for --diff');
      opts.diffFile = argv[++i];
    } else if (arg === '--config') {
      if (i + 1 >= argv.length) throw new Error('missing value for --config');
      opts.configFile = argv[++i];
    } else if (arg === '--message') {
      if (i + 1 >= argv.length) throw new Error('missing value for --message');
      opts.messageFile = argv[++i];
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }

  if (opts.base && opts.diffFile) {
    throw new Error('cannot combine --base and --diff');
  }
  if (!opts.base && !opts.diffFile) {
    opts.base = 'main';
  }
  return opts;
}

function readGitDiff(baseRef) {
  const run = (args) => {
    const res = spawnSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    if (res.error) throw res.error;
    if (res.status !== 0) {
      const msg = (res.stderr || res.stdout || '').trim() || `git exited ${res.status}`;
      throw new Error(`git ${args.join(' ')} failed: ${msg}`);
    }
    return res.stdout || '';
  };

  const committed = run(['diff', '--unified=0', `${baseRef}...HEAD`]);
  const working = run(['diff', '--unified=0', 'HEAD']);
  if (!committed) return working;
  if (!working) return committed;
  return committed.endsWith('\n') ? `${committed}${working}` : `${committed}\n${working}`;
}

function main(argv) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (err) {
    console.error(`slop-scan: ${err.message}`);
    return 2;
  }

  if (opts.help) {
    console.log(
      'Usage: node tools/slop-scan.mjs [--base <ref> | --diff <file>] [--config <file>] [--message <file>] [--json]',
    );
    return 0;
  }

  let config;
  if (opts.configFile) {
    try {
      config = JSON.parse(readFileSync(opts.configFile, 'utf8'));
    } catch (err) {
      console.error(`slop-scan: failed to read config ${opts.configFile}: ${err.message}`);
      return 2;
    }
  }

  let message;
  if (opts.messageFile) {
    try {
      message = readFileSync(opts.messageFile, 'utf8');
    } catch (err) {
      console.error(`slop-scan: failed to read message ${opts.messageFile}: ${err.message}`);
      return 2;
    }
  }

  let diffText;
  try {
    diffText = opts.diffFile
      ? readFileSync(opts.diffFile, 'utf8')
      : readGitDiff(opts.base);
  } catch (err) {
    console.error(`slop-scan: ${err.message}`);
    return 2;
  }

  const result = scanDiff(diffText, {
    config,
    message,
    messageFile: opts.messageFile || undefined,
  });

  if (opts.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(formatText(result));
  }

  return result.summary.block > 0 ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
