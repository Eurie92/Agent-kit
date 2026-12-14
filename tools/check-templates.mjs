#!/usr/bin/env node
// Checks brief card templates (templates/briefs/): each card is linked from the README and
// has the required headings. Node 18+, no external dependencies.
//   node tools/check-templates.mjs [rootDir]
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { extractLineLinks } from './check-markdown.mjs';

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BRIEF_HEADINGS = ['## Goal', '## Scope', '## Rules', '## Checks', '## Return'];
const FENCE_OPEN_RE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const FENCE_CLOSE_RE = /^ {0,3}(`{3,}|~{3,})[ \t]*$/;

function collectNonFencedHeadings(text) {
  const headings = new Set();
  const lines = text.split(/\r?\n/);
  let openFence = null;
  for (const line of lines) {
    if (!openFence) {
      const m = line.match(FENCE_OPEN_RE);
      if (m && !(m[1][0] === '`' && m[2].includes('`'))) {
        openFence = { char: m[1][0], len: m[1].length };
        continue;
      }
      if (line.startsWith('#')) headings.add(line.trimEnd());
    } else {
      const closeMatch = line.match(FENCE_CLOSE_RE);
      if (closeMatch && closeMatch[1][0] === openFence.char && closeMatch[1].length >= openFence.len) {
        openFence = null;
      }
    }
  }
  return headings;
}

function collectSameFolderMdLinks(readmeText) {
  const links = new Set();
  const lines = readmeText.split(/\r?\n/);
  let openFence = null;
  for (const line of lines) {
    if (!openFence) {
      const m = line.match(FENCE_OPEN_RE);
      if (m && !(m[1][0] === '`' && m[2].includes('`'))) {
        openFence = { char: m[1][0], len: m[1].length };
        continue;
      }
      for (const rawTarget of extractLineLinks(line)) {
        const normalized = posix.normalize(rawTarget.replace(/\\/g, '/'));
        if (!normalized.includes('/') && normalized.endsWith('.md')) {
          links.add(normalized);
        }
      }
    } else {
      const closeMatch = line.match(FENCE_CLOSE_RE);
      if (closeMatch && closeMatch[1][0] === openFence.char && closeMatch[1].length >= openFence.len) {
        openFence = null;
      }
    }
  }
  return links;
}

/** Validate brief cards under `<rootDir>/templates/briefs/`. */
export function checkBriefs(rootDir = KIT) {
  const briefsDir = join(rootDir, 'templates', 'briefs');
  if (!existsSync(briefsDir)) {
    return { count: 0, errors: ['templates/briefs: directory not found'] };
  }

  const errors = [];
  const mdFiles = readdirSync(briefsDir, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith('.md'))
    .map((d) => d.name)
    .sort((a, b) => a.localeCompare(b));
  const cards = mdFiles.filter((name) => name !== 'README.md');
  const readmePath = join(briefsDir, 'README.md');

  let linkedCards = new Set();
  if (!existsSync(readmePath)) {
    errors.push('templates/briefs: missing README.md');
  } else {
    linkedCards = collectSameFolderMdLinks(readFileSync(readmePath, 'utf8'));
    for (const linked of linkedCards) {
      if (!existsSync(join(briefsDir, linked))) {
        errors.push(`templates/briefs/README.md links to missing ${linked}`);
      }
    }
  }

  for (const card of cards) {
    if (existsSync(readmePath) && !linkedCards.has(card)) {
      errors.push(`templates/briefs/${card}: not linked from templates/briefs/README.md`);
    }
    const headings = collectNonFencedHeadings(readFileSync(join(briefsDir, card), 'utf8'));
    for (const reqHeading of BRIEF_HEADINGS) {
      if (!headings.has(reqHeading)) {
        errors.push(`templates/briefs/${card}: missing heading "${reqHeading}"`);
      }
    }
  }

  return { count: cards.length, errors };
}

/** Run the brief checks under `rootDir`. */
export function checkTemplates(rootDir = KIT) {
  const briefs = checkBriefs(rootDir);
  return { briefs, errors: briefs.errors };
}

function main(argv) {
  if (argv.length > 1) {
    console.error('Usage: node tools/check-templates.mjs [rootDir]');
    return 1;
  }
  const rootDir = argv[0] ? resolve(argv[0]) : KIT;
  const { briefs, errors } = checkTemplates(rootDir);
  if (errors.length) {
    for (const e of errors) console.log(`FAIL ${e}`);
    return 1;
  }
  console.log(`ok   templates (${briefs.count} brief(s))`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
