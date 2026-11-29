#!/usr/bin/env node
// Renders Agent-kit starter bot template.json files with bots-core.md, dod.md, and local/crew.json.
// No dependencies (Node 18+).
//   node tools/render-bot-template.mjs --kit <kitDir> --out <outDir>
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DEFAULT_KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const DOD_STARTERS = new Set(['reviewer', 'tester', 'shipper', 'fixer']);
const PICTURE_KEYS = ['kind', 'mascot', 'emoji', 'initial', 'tile'];

function normalizeText(text) {
  return String(text ?? '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

function appendText(base, extra) {
  const cleanExtra = normalizeText(extra).trim();
  const cleanBase = normalizeText(base).trimEnd();
  if (!cleanExtra) return cleanBase ? `${cleanBase}\n` : '';
  return cleanBase ? `${cleanBase}\n\n${cleanExtra}\n` : `${cleanExtra}\n`;
}

/** Render one starter template object using bots-core.md, optional dod.md, and parsed crew.json. */
export function renderBotTemplate(starterObj, options = {}) {
  const { starterName = '', botsCoreText = '', dodText = '', crew = null } = options;
  const out = structuredClone(starterObj);

  if (Object.hasOwn(out, 'agents') && typeof out.agents === 'string') {
    out.agents = appendText(out.agents, botsCoreText);
    if (DOD_STARTERS.has(starterName)) {
      out.agents = appendText(out.agents, dodText);
    }
  }

  if (crew && Array.isArray(crew.bots)) {
    const templateId = typeof out.id === 'string' && out.id ? out.id : (starterName ? `kit-${starterName}` : '');
    const matches = crew.bots.filter((b) => b && typeof b === 'object' && b.template === templateId);
    for (const entry of matches) {
      if (typeof entry.name === 'string' && entry.name.trim().length > 0 && Object.hasOwn(out, 'name')) {
        out.name = entry.name;
      }

      if (entry.schedules && typeof entry.schedules === 'object' && !Array.isArray(entry.schedules) && Array.isArray(out.schedules)) {
        const nextSchedules = [];
        for (const item of out.schedules) {
          if (!item || typeof item !== 'object') {
            nextSchedules.push(item);
            continue;
          }
          const override = typeof item.title === 'string' && Object.hasOwn(entry.schedules, item.title)
            ? entry.schedules[item.title]
            : null;
          if (!override || typeof override !== 'object') {
            nextSchedules.push(item);
            continue;
          }
          if (override.off === true) continue;
          if (typeof override.timeOfDay === 'string') {
            const sched = { type: 'fixed_time', timeOfDay: override.timeOfDay };
            if (item.schedule?.type === 'fixed_time' && Array.isArray(item.schedule.weekdays)) {
              sched.weekdays = [...item.schedule.weekdays];
            }
            item.schedule = sched;
          } else if (typeof override.everyMinutes === 'number') {
            item.schedule = { type: 'interval', everyMs: Math.round(override.everyMinutes * 60000) };
          }
          nextSchedules.push(item);
        }
        out.schedules = nextSchedules;
      }

      if (entry.picture && typeof entry.picture === 'object' && !Array.isArray(entry.picture) && typeof entry.picture.kind === 'string' && Object.hasOwn(out, 'picture')) {
        const nextPicture = {};
        for (const k of PICTURE_KEYS) {
          if (typeof entry.picture[k] === 'string' && entry.picture[k].length > 0) {
            nextPicture[k] = entry.picture[k];
          }
        }
        if (nextPicture.kind) out.picture = nextPicture;
      }

      if (typeof entry.soulExtra === 'string' && entry.soulExtra.trim().length > 0 && Object.hasOwn(out, 'soul')) {
        out.soul = appendText(out.soul, entry.soulExtra);
      }
    }
  }

  return out;
}

/** Render every starter under <kitDir>/templates/bots/starters into <outDir>/kit-<name>/template.json. */
export function renderAllStarters({ kitDir = DEFAULT_KIT, outDir }) {
  if (!outDir) throw new Error('outDir is required');
  const botsDir = join(kitDir, 'templates', 'bots');
  const startersDir = join(botsDir, 'starters');
  const notes = [];

  if (!existsSync(startersDir)) return { count: 0, notes };

  const botsCorePath = join(botsDir, 'bots-core.md');
  let botsCoreText = '';
  if (existsSync(botsCorePath)) {
    botsCoreText = readFileSync(botsCorePath, 'utf8');
  } else {
    notes.push('note    templates/bots/bots-core.md not found; skipping core rules append');
  }

  const dodPath = join(botsDir, 'dod.md');
  const hasDod = existsSync(dodPath);
  const dodText = hasDod ? readFileSync(dodPath, 'utf8') : '';
  let dodNoted = false;

  const crewPath = join(kitDir, 'local', 'crew.json');
  let crew = null;
  if (existsSync(crewPath)) {
    crew = JSON.parse(readFileSync(crewPath, 'utf8'));
  }

  const dirs = readdirSync(startersDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name));

  let count = 0;
  for (const dir of dirs) {
    const srcPath = join(startersDir, dir.name, 'template.json');
    if (!existsSync(srcPath)) continue;
    if (DOD_STARTERS.has(dir.name) && !hasDod && !dodNoted) {
      notes.push('note    templates/bots/dod.md not found; skipping Definition of Done append');
      dodNoted = true;
    }
    const starterObj = JSON.parse(readFileSync(srcPath, 'utf8'));
    const rendered = renderBotTemplate(starterObj, {
      starterName: dir.name,
      botsCoreText,
      dodText,
      crew,
    });
    const destDir = join(outDir, `kit-${dir.name}`);
    mkdirSync(destDir, { recursive: true });
    writeFileSync(join(destDir, 'template.json'), `${JSON.stringify(rendered, null, 2)}\n`, 'utf8');
    count++;
  }

  return { count, notes };
}

function parseArgs(argv) {
  let kitDir = DEFAULT_KIT;
  let outDir = '';
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--kit' && i + 1 < argv.length) {
      kitDir = resolve(argv[++i]);
    } else if (argv[i] === '--out' && i + 1 < argv.length) {
      outDir = resolve(argv[++i]);
    } else {
      throw new Error(`Unknown or incomplete argument: ${argv[i]}`);
    }
  }
  return { kitDir, outDir };
}

function main(argv) {
  try {
    const { kitDir, outDir } = parseArgs(argv);
    if (!outDir) {
      console.error('Usage: node tools/render-bot-template.mjs --out <dir> [--kit <kitDir>]');
      return 1;
    }
    const { notes } = renderAllStarters({ kitDir, outDir });
    for (const n of notes) console.log(n);
    return 0;
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
