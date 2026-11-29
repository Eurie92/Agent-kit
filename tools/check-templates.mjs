#!/usr/bin/env node
// Checks starter bot folders (templates/bots/starters/<id>/) against skills/bots/SKILL.md
// and brief card templates (templates/briefs/). Node 18+, no external dependencies.
//   node tools/check-templates.mjs [rootDir]
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { extractLineLinks } from './check-markdown.mjs';

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const STARTER_FILES = ['SOUL.md', 'TASK.md', 'template.json'];
// The Noir gallery soul is SOUL.md without the owner section, with <x> placeholders as [x]
// (the template validator forbids < and > in soul).
function soulForTemplate(soulMd) {
  return soulMd
    .replace(/\r\n/g, '\n')
    .replace(/## Who I work for\n[\s\S]*?(?=\n## )\n/, '')
    .replace(/<([^<>\n]+)>/g, '[$1]');
}

// Multi-trigger starters keep their loader prompts under "## Trigger ..." headings,
// so the loader rule is "has a ```text block", not a fixed heading.
const TASK_HEADINGS = ['## Test and stop'];
const BRIEF_HEADINGS = ['## Goal', '## Scope', '## Rules', '## Checks', '## Return'];
const FENCE_OPEN_RE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const FENCE_CLOSE_RE = /^ {0,3}(`{3,}|~{3,})[ \t]*$/;
const STARTER_ROW_RE = /^\|\s*`([^`]+)`\s*\|/;

// Whole-token match, so "08:30" does not match "108:30" and "1800000" does not match "18000000".
function containsToken(text, token) {
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^0-9A-Za-z_:])${escaped}(?![0-9A-Za-z_:])`).test(text);
}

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

function extractStarterTableIds(skillContent) {
  const lines = skillContent.split(/\r?\n/);
  const ids = [];
  let inStarters = false;
  for (const line of lines) {
    const trimmed = line.trimEnd();
    if (!inStarters) {
      if (trimmed === '## Starters') inStarters = true;
      continue;
    }
    if (/^##\s+/.test(trimmed)) break;
    const m = trimmed.match(STARTER_ROW_RE);
    if (m) ids.push(m[1]);
  }
  return ids;
}

function scheduleLookupToken(entry) {
  const sched = entry?.schedule;
  if (!sched || typeof sched !== 'object') return '';
  if (sched.type === 'fixed_time') return typeof sched.timeOfDay === 'string' ? sched.timeOfDay : '';
  if (sched.type === 'interval') return sched.everyMs !== undefined ? String(sched.everyMs) : '';
  return typeof sched.type === 'string' ? sched.type : '';
}

/** Validate starters under `<rootDir>/templates/bots/starters/` and cross-check `skills/bots/SKILL.md`. */
export function checkStarters(rootDir = KIT) {
  const startersDir = join(rootDir, 'templates', 'bots', 'starters');
  const botsSkillPath = join(rootDir, 'skills', 'bots', 'SKILL.md');
  const errors = [];

  if (!existsSync(startersDir)) {
    return { count: 0, errors: [`${startersDir}: starters directory not found`] };
  }

  const dirs = readdirSync(startersDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name));
  const folderIds = new Set(dirs.map((d) => d.name));

  for (const entry of dirs) {
    const id = entry.name;
    const starterDir = join(startersDir, id);

    for (const reqFile of STARTER_FILES) {
      if (!existsSync(join(starterDir, reqFile))) {
        errors.push(`starters/${id}: missing ${reqFile}`);
      }
    }

    const taskPath = join(starterDir, 'TASK.md');
    const tmplPath = join(starterDir, 'template.json');
    let taskText = null;
    if (existsSync(taskPath)) {
      taskText = readFileSync(taskPath, 'utf8');
      const taskHeadings = collectNonFencedHeadings(taskText);
      for (const heading of TASK_HEADINGS) {
        if (!taskHeadings.has(heading)) {
          errors.push(`starters/${id}: TASK.md missing heading "${heading}"`);
        }
      }
      if (!/^```text\s*$/m.test(taskText)) {
        errors.push(`starters/${id}: TASK.md has no loader prompt (a \`\`\`text block)`);
      }
    }

    if (existsSync(tmplPath)) {
      let data;
      try {
        data = JSON.parse(readFileSync(tmplPath, 'utf8'));
      } catch (e) {
        errors.push(`starters/${id}: invalid template.json (${e.message})`);
        continue;
      }
      const soulPath = join(starterDir, 'SOUL.md');
      if (typeof data.soul !== 'string' || data.soul === '') {
        errors.push(`starters/${id}: template.json has no "soul" string`);
      } else if (existsSync(soulPath)) {
        if (data.soul !== soulForTemplate(readFileSync(soulPath, 'utf8'))) {
          errors.push(`starters/${id}: template.json soul is out of sync with SOUL.md (drop "## Who I work for", turn <x> into [x])`);
        }
      }
      if (taskText !== null && Array.isArray(data.schedules)) {
        for (const schedEntry of data.schedules) {
          const title = schedEntry?.title || '(untitled)';
          const token = scheduleLookupToken(schedEntry);
          if (!token || !containsToken(taskText, token)) {
            errors.push(`starters/${id}: template.json schedule ${title} (${token || 'unknown'}) not found in TASK.md`);
          }
        }
      }
    }
  }

  if (!existsSync(botsSkillPath)) {
    errors.push('skills/bots/SKILL.md not found');
  } else {
    const skillText = readFileSync(botsSkillPath, 'utf8');
    const tableIds = new Set(extractStarterTableIds(skillText));
    for (const id of folderIds) {
      if (!tableIds.has(id)) {
        errors.push(`starters/${id}: missing from "## Starters" table in skills/bots/SKILL.md`);
      }
    }
    for (const id of tableIds) {
      if (!folderIds.has(id)) {
        errors.push(`skills/bots/SKILL.md: "## Starters" row \`${id}\` has no folder in templates/bots/starters/`);
      }
    }
  }

  return { count: dirs.length, errors };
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

/** Run both starter and brief checks under `rootDir`. */
export function checkTemplates(rootDir = KIT) {
  const starters = checkStarters(rootDir);
  const briefs = checkBriefs(rootDir);
  return {
    starters,
    briefs,
    errors: [...starters.errors, ...briefs.errors],
  };
}

function main(argv) {
  if (argv.length > 1) {
    console.error('Usage: node tools/check-templates.mjs [rootDir]');
    return 1;
  }
  const rootDir = argv[0] ? resolve(argv[0]) : KIT;
  const { starters, briefs, errors } = checkTemplates(rootDir);
  if (errors.length) {
    for (const e of errors) console.log(`FAIL ${e}`);
    return 1;
  }
  console.log(`ok   templates (${starters.count} starter(s), ${briefs.count} brief(s))`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
