#!/usr/bin/env node
// Checks Markdown files for CommonMark code-fence errors and broken relative links.
// Node 18+, no external dependencies.
//   node tools/check-markdown.mjs             checks git ls-files '*.md'
//   node tools/check-markdown.mjs <file>...   checks only the given files
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FENCE_OPEN_RE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const FENCE_CLOSE_RE = /^ {0,3}(`{3,}|~{3,})[ \t]*$/;
const LINK_RE = /\]\(([^)]*)\)/g;
const SKIP_SCHEME_RE = /^(?:https?:\/\/|mailto:|#)/i;

/** Strip inline backtick code spans on a single line so link syntax inside code is ignored. */
export function stripInlineCode(line) {
  let out = '';
  let i = 0;
  while (i < line.length) {
    if (line[i] === '\\' && i + 1 < line.length && line[i + 1] === '`') {
      out += '  ';
      i += 2;
      continue;
    }
    if (line[i] === '`') {
      let endOpen = i;
      while (endOpen < line.length && line[endOpen] === '`') endOpen++;
      const tickLen = endOpen - i;
      let j = endOpen;
      let found = -1;
      while (j < line.length) {
        if (line[j] === '`') {
          let endClose = j;
          while (endClose < line.length && line[endClose] === '`') endClose++;
          if (endClose - j === tickLen) {
            found = endClose;
            break;
          }
          j = endClose;
        } else {
          j++;
        }
      }
      if (found !== -1) {
        out += ' '.repeat(found - i);
        i = found;
        continue;
      }
      out += line.slice(i, endOpen);
      i = endOpen;
      continue;
    }
    out += line[i];
    i++;
  }
  return out;
}

/** Extract relative link targets from a single non-fenced Markdown line. */
export function extractLineLinks(line) {
  const cleaned = stripInlineCode(line);
  const targets = [];
  LINK_RE.lastIndex = 0;
  let match;
  while ((match = LINK_RE.exec(cleaned)) !== null) {
    let raw = match[1].trim();
    if (!raw) continue;
    // Strip optional trailing link title ("title" or 'title').
    raw = raw.replace(/\s+(?:"[^"]*"|'[^']*')\s*$/, '').trim();
    if (raw.startsWith('<') && raw.endsWith('>') && raw.length >= 2) {
      raw = raw.slice(1, -1).trim();
    }
    if (!raw || SKIP_SCHEME_RE.test(raw)) continue;
    const target = raw.split('#')[0].trim();
    if (target) targets.push(target);
  }
  return targets;
}

/**
 * Validate one Markdown file's content for code fences and relative links.
 * Returns an array of error strings.
 */
export function checkMarkdownContent(content, fileLabel, baseDir = dirname(resolve(fileLabel))) {
  const errors = [];
  const lines = content.split(/\r?\n/);
  let openFence = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNum = i + 1;

    if (!openFence) {
      const m = line.match(FENCE_OPEN_RE);
      if (m) {
        const ch = m[1][0];
        const info = m[2];
        // CommonMark: a backtick fence info string cannot contain backticks.
        if (!(ch === '`' && info.includes('`'))) {
          openFence = { char: ch, len: m[1].length, startLine: lineNum };
          continue;
        }
      }
      for (const target of extractLineLinks(line)) {
        if (!existsSync(resolve(baseDir, target))) {
          errors.push(`${fileLabel} links to missing ${target}`);
        }
      }
      continue;
    }

    const closeMatch = line.match(FENCE_CLOSE_RE);
    if (closeMatch && closeMatch[1][0] === openFence.char && closeMatch[1].length >= openFence.len) {
      openFence = null;
      continue;
    }

    const nestMatch = line.match(FENCE_OPEN_RE);
    if (nestMatch) {
      const ch = nestMatch[1][0];
      const len = nestMatch[1].length;
      const info = nestMatch[2];
      const validOpener = !(ch === '`' && info.includes('`'));
      if (validOpener && ch === openFence.char && len >= openFence.len && info.trim().length > 0) {
        errors.push(
          `${fileLabel}:${lineNum}: nested fence (${nestMatch[1]}${info.trim()}) inside ${openFence.char.repeat(openFence.len)} — use a longer outer fence`,
        );
      }
    }
  }

  if (openFence) {
    errors.push(`${fileLabel}:${openFence.startLine}: unclosed code fence`);
  }

  return errors;
}

/** Check an array of Markdown file paths (resolved against rootDir when relative). */
export function checkMarkdownFiles(filePaths, rootDir = KIT) {
  const failures = [];
  let files = 0;
  for (const relOrAbs of filePaths) {
    const absPath = resolve(rootDir, relOrAbs);
    files++;
    let errors;
    try {
      const content = readFileSync(absPath, 'utf8');
      errors = checkMarkdownContent(content, relOrAbs, dirname(absPath));
    } catch (e) {
      errors = [`${relOrAbs}: could not read file (${e.message})`];
    }
    if (errors.length) failures.push({ file: relOrAbs, errors });
  }
  return { files, failures };
}

function listTrackedMarkdown(rootDir = KIT) {
  const out = execFileSync('git', ['ls-files', '*.md'], { cwd: rootDir, encoding: 'utf8' });
  return out.split(/\r?\n/).filter(Boolean);
}

function main(argv) {
  const fromArgs = argv.length > 0;
  const targets = fromArgs ? argv : listTrackedMarkdown(KIT);
  const rootDir = fromArgs ? process.cwd() : KIT;
  const { files, failures } = checkMarkdownFiles(targets, rootDir);
  if (failures.length) {
    for (const f of failures) {
      for (const e of f.errors) console.log(`FAIL ${e}`);
    }
    return 1;
  }
  console.log(`ok   markdown (${files} file(s))`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
