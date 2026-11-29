#!/usr/bin/env node
// Validates crew config files against schemas/crew.schema.json. No dependencies (Node 18+).
//   node tools/validate-crew.mjs              rules/crew.example.json, plus local/crew.json when present
//   node tools/validate-crew.mjs <file>...    only those files
// Besides the schema, it checks that each bot template exists as a starter folder or is in the
// planned template list, each crew role resolves to a non-excluded routing role (or "off", or
// "saver-bot" on secretary only), and fullAccess / autoMerge / active improver have approval dates.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SCHEMA_PATH = join(KIT, 'schemas', 'crew.schema.json');
const DEFAULT_STARTERS_DIR = join(KIT, 'templates', 'bots', 'starters');

export const PLANNED_TEMPLATES = new Set([
  'kit-manager',
  'kit-reviewer',
  'kit-ci-fixer',
  'kit-bug-hunter',
  'kit-shipper',
  'kit-saver',
  'kit-janitor',
  'kit-client-update',
  'kit-deps',
  'kit-guard',
  'kit-fixer',
  'kit-tester',
  'kit-researcher',
  'kit-improver',
  'kit-anti-slop',
]);

const ISO_DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])(T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d+)?(Z|[+-]([01]\d|2[0-3]):[0-5]\d))?$/;

const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);
const sameType = (v, t) => typeOf(v) === t || (t === 'number' && typeOf(v) === 'integer');
const hasApprovalDate = (v) => typeof v === 'string' && ISO_DATE_RE.test(v);

function itemPath(path, index, item) {
  if (path === '$.bots' && typeOf(item) === 'object') {
    const label = item.name || item.template;
    if (typeof label === 'string' && label) return `${path}[${index}] (${label})`;
  }
  if (path === '$.crews' && typeOf(item) === 'object' && typeof item.project === 'string' && item.project) {
    return `${path}[${index}] (${item.project})`;
  }
  return `${path}[${index}]`;
}

// Small JSON Schema subset: $ref (local), type, const, enum, pattern, minLength, maxLength,
// minimum, maximum, required, properties, additionalProperties (false or a schema),
// propertyNames, items, minItems, uniqueItems, oneOf, not.
function check(schema, value, path, root, errors) {
  if (schema.$ref) {
    const target = schema.$ref.replace(/^#\//, '').split('/').reduce((o, k) => o?.[k], root);
    if (!target) { errors.push(`${path}: unresolved ${schema.$ref}`); return; }
    return check(target, value, path, root, errors);
  }
  if (schema.oneOf) {
    let matches = 0;
    for (const branch of schema.oneOf) {
      const branchErrors = [];
      check(branch, value, path, root, branchErrors);
      if (branchErrors.length === 0) matches++;
    }
    if (matches !== 1) errors.push(`${path}: must match exactly one allowed shape (got ${JSON.stringify(value)})`);
    return;
  }
  if (schema.not) {
    const probe = [];
    check(schema.not, value, path, root, probe);
    if (probe.length === 0) errors.push(`${path}: ${JSON.stringify(value)} is not allowed here`);
  }
  if ('const' in schema && value !== schema.const) errors.push(`${path}: must be ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.includes(value)) errors.push(`${path}: must be one of ${schema.enum.join(', ')} (got ${JSON.stringify(value)})`);
  if (schema.type && !sameType(value, schema.type)) { errors.push(`${path}: must be ${schema.type} (got ${typeOf(value)})`); return; }
  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) errors.push(`${path}: shorter than ${schema.minLength}`);
    if (schema.maxLength !== undefined && value.length > schema.maxLength) errors.push(`${path}: longer than ${schema.maxLength}`);
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) errors.push(`${path}: ${JSON.stringify(value)} does not match ${schema.pattern}`);
  }
  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) errors.push(`${path}: less than ${schema.minimum}`);
    if (schema.maximum !== undefined && value > schema.maximum) errors.push(`${path}: more than ${schema.maximum}`);
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) errors.push(`${path}: needs at least ${schema.minItems} item(s)`);
    if (schema.uniqueItems && new Set(value.map((v) => JSON.stringify(v))).size !== value.length) errors.push(`${path}: items must be unique`);
    if (schema.items) value.forEach((v, i) => check(schema.items, v, itemPath(path, i, v), root, errors));
  }
  if (typeOf(value) === 'object') {
    for (const k of schema.required ?? []) if (!(k in value)) errors.push(`${path}: missing "${k}"`);
    const props = schema.properties ?? {};
    for (const [k, v] of Object.entries(value)) {
      if (schema.propertyNames) check(schema.propertyNames, k, `${path} key "${k}"`, root, errors);
      if (Object.hasOwn(props, k)) check(props[k], v, `${path}.${k}`, root, errors);
      else if (schema.additionalProperties === false) errors.push(`${path}: unknown field "${k}"`);
      else if (typeOf(schema.additionalProperties) === 'object') check(schema.additionalProperties, v, `${path}.${k}`, root, errors);
    }
  }
}

export function loadDefaultRouting(kitDir = KIT) {
  const localFile = join(kitDir, 'local', 'routing.json');
  const file = existsSync(localFile) ? localFile : join(kitDir, 'rules', 'routing.example.json');
  return JSON.parse(readFileSync(file, 'utf8'));
}

function isExcludedRole(routing, roleObj) {
  if (!roleObj || typeOf(roleObj) !== 'object') return false;
  const lc = (list) => (Array.isArray(list) ? list.map((s) => String(s).toLowerCase()) : []);
  const badProviders = lc(routing.excludedProviders);
  const badModels = lc(routing.excludedModels);
  const p = typeof roleObj.provider === 'string' ? roleObj.provider.toLowerCase() : '';
  const m = typeof roleObj.model === 'string' ? roleObj.model.toLowerCase() : '';
  if (p && badProviders.includes(p)) return true;
  if (m && badModels.includes(m)) return true;
  if (m && badProviders.some((x) => m.startsWith(x))) return true;
  return false;
}

function templateExists(templateId, startersDir) {
  if (PLANNED_TEMPLATES.has(templateId)) return true;
  if (!templateId.startsWith('kit-')) return false;
  const starterFolder = join(startersDir, templateId.slice(4));
  return statSync(starterFolder, { throwIfNoEntry: false })?.isDirectory() ?? false;
}

function checkTemplates(data, startersDir, errors) {
  if (!Array.isArray(data.bots)) return;
  data.bots.forEach((bot, i) => {
    if (typeOf(bot) !== 'object' || typeof bot.template !== 'string') return;
    if (!/^kit-[a-z0-9-]+$/.test(bot.template)) return;
    if (!templateExists(bot.template, startersDir)) {
      const label = itemPath('$.bots', i, bot);
      errors.push(`${label}.template: unknown template "${bot.template}" (not a starter folder or planned kit template)`);
    }
  });
}

function checkCrewsAndApprovals(data, routing, errors) {
  if (typeOf(data.defaults) === 'object') {
    if (data.defaults.fullAccess === true && !hasApprovalDate(data.approvals?.fullAccess)) {
      errors.push('$.defaults.fullAccess: cannot be true without an ISO date in approvals.fullAccess');
    }
    if (data.defaults.autoMerge === true && !hasApprovalDate(data.approvals?.autoMerge)) {
      errors.push('$.defaults.autoMerge: cannot be true without an ISO date in approvals.autoMerge');
    }
  }

  if (!Array.isArray(data.crews)) return;
  const routingRoles = typeOf(routing?.roles) === 'object' ? routing.roles : {};

  data.crews.forEach((crew, i) => {
    if (typeOf(crew) !== 'object' || typeOf(crew.roles) !== 'object') return;
    const prefix = itemPath('$.crews', i, crew);
    for (const [crewRole, val] of Object.entries(crew.roles)) {
      if (typeof val !== 'string') continue;
      if (val === 'off') continue;
      if (val === 'saver-bot') {
        if (crewRole !== 'secretary') {
          errors.push(`${prefix}.roles.${crewRole}: "saver-bot" is only allowed for secretary`);
        }
        continue;
      }
      if (!Object.hasOwn(routingRoles, val)) {
        errors.push(`${prefix}.roles.${crewRole}: unknown routing role "${val}"`);
      } else if (isExcludedRole(routing, routingRoles[val])) {
        errors.push(`${prefix}.roles.${crewRole}: routing role "${val}" uses an excluded provider or model`);
      }
      if (crewRole === 'improver' && !hasApprovalDate(data.approvals?.improver)) {
        errors.push(`${prefix}.roles.improver: cannot be "${val}" without an ISO date in approvals.improver`);
      }
    }
  });
}

/** Validate a parsed crew config object against crew.schema.json and semantic rules. */
export function validateCrew(data, options = {}) {
  const schema = options.schema ?? JSON.parse(readFileSync(DEFAULT_SCHEMA_PATH, 'utf8'));
  const startersDir = options.startersDir ?? DEFAULT_STARTERS_DIR;
  const errors = [];

  let routing = options.routing;
  if (!routing) {
    try {
      routing = loadDefaultRouting(KIT);
    } catch (e) {
      errors.push(`cannot read routing file: ${e.message}`);
      return errors;
    }
  }

  check(schema, data, '$', schema, errors);
  if (typeOf(data) === 'object') {
    checkTemplates(data, startersDir, errors);
    checkCrewsAndApprovals(data, routing, errors);
  }
  return errors;
}

function main(argv) {
  const files = argv.length
    ? argv
    : [join(KIT, 'rules', 'crew.example.json'), join(KIT, 'local', 'crew.json')].filter((f, i) => i === 0 || existsSync(f));
  let bad = 0;
  for (const f of files) {
    let errors;
    try {
      errors = validateCrew(JSON.parse(readFileSync(f, 'utf8')));
    } catch (e) {
      errors = [`cannot read or parse: ${e.message}`];
    }
    if (errors.length) {
      bad++;
      console.log(`FAIL ${f}`);
      for (const e of errors) console.log(`  ${e}`);
    } else {
      console.log(`ok   ${f}`);
    }
  }
  if (!argv.length && !existsSync(join(KIT, 'local', 'crew.json'))) {
    console.log('note local/crew.json not found (run the setup skill to write it)');
  }
  return bad ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
