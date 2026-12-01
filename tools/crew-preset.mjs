#!/usr/bin/env node
// Builds local/crew.json from a preset (starter, company, or custom). No dependencies (Node 18+).
//   node tools/crew-preset.mjs --preset starter|company|custom --project <path> [--project <path>...]
//     [--client] [--bots a,b,c] [--merge <existing crew.json>] [--routing <routing.json>] [--out <file>]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadDefaultRouting, validateCrew } from './validate-crew.mjs';

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const IMPROVER_ERROR = "Improver needs the owner's approval; turn it on by hand in crew.json";
const STARTER_NAME_RE = /^[a-z0-9-]+$/;

export const PRESETS = {
  starter: ['saver', 'reviewer', 'guard', 'deps', 'anti-slop'],
  company: [
    'manager',
    'saver',
    'fixer',
    'tester',
    'reviewer',
    'researcher',
    'guard',
    'deps',
    'anti-slop',
    'ci-fixer',
    'bug-hunter',
    'janitor',
    'shipper',
  ],
};

const DEFAULT_DEFAULTS = {
  replyLanguage: 'en',
  paused: true,
  fullAccess: false,
  autoMerge: false,
};

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function uniqueStrings(list) {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (!seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

function loadJson(filePath, label) {
  try {
    const raw = readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
    return JSON.parse(raw);
  } catch (err) {
    throw new Error(`cannot read ${label} (${filePath}): ${err.message}`);
  }
}

function parseBotsList(bots) {
  if (bots === undefined || bots === null) return [];
  if (Array.isArray(bots)) {
    return bots.map((s) => String(s).trim()).filter(Boolean);
  }
  if (typeof bots === 'string') {
    return bots.split(',').map((s) => s.trim()).filter(Boolean);
  }
  throw new Error('bots must be an array or comma-separated string');
}

function resolveStarterNames({ preset, client, bots, startersDir }) {
  if (!preset || (preset !== 'starter' && preset !== 'company' && preset !== 'custom')) {
    throw new Error(`unknown preset ${JSON.stringify(preset)} (expected starter, company, or custom)`);
  }

  const customBots = parseBotsList(bots);
  if (customBots.includes('improver') || customBots.includes('kit-improver')) {
    throw new Error(IMPROVER_ERROR);
  }

  let names;
  if (preset === 'starter') {
    names = [...PRESETS.starter];
  } else if (preset === 'company') {
    names = client ? [...PRESETS.company, 'client-update'] : [...PRESETS.company];
  } else {
    names = [...customBots];
    if (client) names.push('client-update');
    if (names.length === 0) {
      throw new Error('custom preset requires --bots <name,...> (or --client)');
    }
  }

  if (names.includes('improver') || names.includes('kit-improver')) {
    throw new Error(IMPROVER_ERROR);
  }

  names = uniqueStrings(names);
  for (const name of names) {
    const templatePath = join(startersDir, name, 'template.json');
    if (!STARTER_NAME_RE.test(name) || !existsSync(templatePath)) {
      throw new Error(`unknown bot "${name}" (expected a folder under templates/bots/starters)`);
    }
  }
  return names;
}

function buildBotEntry(name, projects, startersDir) {
  const starterPath = join(startersDir, name, 'template.json');
  const starter = loadJson(starterPath, `starter template "${name}"`);
  return {
    template: `kit-${name}`,
    name: starter.name,
    projects: [...projects],
    schedules: {},
  };
}

function buildCrewEntry(project, routingRoles) {
  const pick = (role) => (Object.hasOwn(routingRoles, role) ? role : 'off');
  return {
    project,
    roles: {
      manager: pick('lead'),
      fixer: pick('implementation'),
      tester: pick('bulk'),
      reviewer: pick('auditor'),
      researcher: pick('researcher'),
      secretary: 'saver-bot',
      improver: 'off',
    },
    maxActive: 3,
  };
}

function mergeBots(newBots, oldBots) {
  const matchedIndices = new Set();
  const merged = [];

  for (const newBot of newBots) {
    const idx = oldBots.findIndex(
      (b, i) => !matchedIndices.has(i) && isPlainObject(b) && b.template === newBot.template,
    );
    if (idx === -1) {
      merged.push(newBot);
      continue;
    }
    matchedIndices.add(idx);
    const oldBot = oldBots[idx];
    const oldProjects = Array.isArray(oldBot.projects) ? oldBot.projects : [];
    const entry = {
      template: newBot.template,
      name: typeof oldBot.name === 'string' && oldBot.name.length > 0 ? oldBot.name : newBot.name,
      projects: uniqueStrings([...oldProjects, ...newBot.projects]),
      schedules: isPlainObject(oldBot.schedules) ? structuredClone(oldBot.schedules) : {},
    };
    if (oldBot.picture !== undefined) entry.picture = structuredClone(oldBot.picture);
    if (oldBot.soulExtra !== undefined) entry.soulExtra = oldBot.soulExtra;
    merged.push(entry);
  }

  oldBots.forEach((oldBot, i) => {
    if (!matchedIndices.has(i)) merged.push(structuredClone(oldBot));
  });
  return merged;
}

function mergeCrews(preset, projects, routingRoles, oldCrews) {
  const merged = Array.isArray(oldCrews) ? structuredClone(oldCrews) : [];
  if (preset !== 'company') return merged;

  const existing = new Set(merged.map((c) => (isPlainObject(c) ? c.project : null)).filter(Boolean));
  for (const project of projects) {
    if (!existing.has(project)) {
      merged.push(buildCrewEntry(project, routingRoles));
      existing.add(project);
    }
  }
  return merged;
}

/** Build and validate a crew config object from a preset and options. */
export function buildCrew({
  preset,
  projects,
  client = false,
  bots,
  merge,
  routing,
  kitDir = KIT,
} = {}) {
  if (!Array.isArray(projects) || projects.length === 0) {
    throw new Error('at least one --project is required');
  }
  for (const p of projects) {
    if (typeof p !== 'string' || p.length === 0) {
      throw new Error('each --project must be a non-empty string');
    }
  }
  const projectList = uniqueStrings(projects);

  let routingObj;
  if (typeof routing === 'string') {
    routingObj = loadJson(routing, 'routing file');
  } else if (isPlainObject(routing)) {
    routingObj = routing;
  } else if (routing === undefined || routing === null) {
    routingObj = loadDefaultRouting(kitDir);
  } else {
    throw new Error('routing must be a file path or parsed routing object');
  }

  let oldCrew = null;
  if (typeof merge === 'string') {
    oldCrew = loadJson(merge, 'merge file');
  } else if (isPlainObject(merge)) {
    oldCrew = merge;
  } else if (merge !== undefined && merge !== null) {
    throw new Error('merge must be a file path or parsed crew object');
  }
  if (oldCrew !== null && !isPlainObject(oldCrew)) {
    throw new Error('merge config must be a JSON object');
  }

  const startersDir = join(kitDir, 'templates', 'bots', 'starters');
  const names = resolveStarterNames({ preset, client: Boolean(client), bots, startersDir });
  const newBots = names.map((name) => buildBotEntry(name, projectList, startersDir));
  const routingRoles = isPlainObject(routingObj?.roles) ? routingObj.roles : {};

  const result = {
    $schema: '../schemas/crew.schema.json',
    version: 1,
    defaults: oldCrew && isPlainObject(oldCrew.defaults)
      ? structuredClone(oldCrew.defaults)
      : { ...DEFAULT_DEFAULTS },
    bots: oldCrew && Array.isArray(oldCrew.bots)
      ? mergeBots(newBots, oldCrew.bots)
      : newBots,
    crews: oldCrew
      ? mergeCrews(preset, projectList, routingRoles, oldCrew.crews)
      : (preset === 'company' ? projectList.map((p) => buildCrewEntry(p, routingRoles)) : []),
  };
  if (oldCrew && oldCrew.approvals !== undefined) {
    result.approvals = structuredClone(oldCrew.approvals);
  }

  const schemaPath = join(kitDir, 'schemas', 'crew.schema.json');
  const validateOpts = { routing: routingObj, startersDir };
  if (existsSync(schemaPath)) validateOpts.schema = loadJson(schemaPath, 'crew schema');
  const errors = validateCrew(result, validateOpts);
  if (errors.length) {
    const err = new Error(errors.join('; '));
    err.validationErrors = errors;
    throw err;
  }

  return result;
}

function parseArgs(argv) {
  const opts = { projects: [], client: false };
  const takeValue = (flag, i) => {
    if (i + 1 >= argv.length) throw new Error(`missing value for ${flag}`);
    return argv[i + 1];
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--preset') {
      opts.preset = takeValue(arg, i);
      i++;
    } else if (arg === '--project') {
      opts.projects.push(takeValue(arg, i));
      i++;
    } else if (arg === '--client') {
      opts.client = true;
    } else if (arg === '--bots') {
      opts.bots = takeValue(arg, i);
      i++;
    } else if (arg === '--merge') {
      opts.merge = takeValue(arg, i);
      i++;
    } else if (arg === '--routing') {
      opts.routing = takeValue(arg, i);
      i++;
    } else if (arg === '--out') {
      opts.out = takeValue(arg, i);
      i++;
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  return opts;
}

export function main(argv = process.argv.slice(2)) {
  try {
    const { out, ...opts } = parseArgs(argv);
    const result = buildCrew(opts);
    const json = `${JSON.stringify(result, null, 2)}\n`;
    if (out !== undefined) {
      if (!out) throw new Error('--out path cannot be empty');
      const outPath = resolve(out);
      mkdirSync(dirname(outPath), { recursive: true });
      writeFileSync(outPath, json, 'utf8');
    } else {
      process.stdout.write(json);
    }
    return 0;
  } catch (err) {
    if (Array.isArray(err.validationErrors) && err.validationErrors.length) {
      for (const e of err.validationErrors) console.error(`ERROR: ${e}`);
    } else {
      console.error(`ERROR: ${err.message}`);
    }
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
