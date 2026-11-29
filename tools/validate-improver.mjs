#!/usr/bin/env node
// Validates improver config files against schemas/improver.schema.json. No dependencies (Node 18+).
//   node tools/validate-improver.mjs <file>...
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SCHEMA_PATH = join(KIT, 'schemas', 'improver.schema.json');

const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);
const sameType = (v, t) => {
  if (Array.isArray(t)) return t.some((one) => sameType(v, one));
  return typeOf(v) === t || (t === 'number' && typeOf(v) === 'integer');
};

function isRealIsoDate(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

// Small JSON Schema subset matching schemas/improver.schema.json.
function check(schema, value, path, root, errors) {
  if (schema.$ref) {
    const target = schema.$ref.replace(/^#\//, '').split('/').reduce((o, k) => o?.[k], root);
    if (!target) { errors.push(`${path}: unresolved ${schema.$ref}`); return; }
    return check(target, value, path, root, errors);
  }
  if ('const' in schema && value !== schema.const) errors.push(`${path}: must be ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.includes(value)) errors.push(`${path}: must be one of ${schema.enum.join(', ')} (got ${JSON.stringify(value)})`);
  if (schema.type && !sameType(value, schema.type)) {
    const expected = Array.isArray(schema.type) ? schema.type.join(' or ') : schema.type;
    errors.push(`${path}: must be ${expected} (got ${typeOf(value)})`);
    return;
  }
  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) errors.push(`${path}: shorter than ${schema.minLength}`);
    if (schema.maxLength !== undefined && value.length > schema.maxLength) errors.push(`${path}: longer than ${schema.maxLength}`);
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) errors.push(`${path}: ${JSON.stringify(value)} does not match ${schema.pattern}`);
  }
  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) errors.push(`${path}: less than ${schema.minimum}`);
    if (schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum) errors.push(`${path}: must be greater than ${schema.exclusiveMinimum}`);
    if (schema.maximum !== undefined && value > schema.maximum) errors.push(`${path}: more than ${schema.maximum}`);
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) errors.push(`${path}: needs at least ${schema.minItems} item(s)`);
    if (schema.items) value.forEach((v, i) => check(schema.items, v, `${path}[${i}]`, root, errors));
  }
  if (typeOf(value) === 'object') {
    for (const k of schema.required ?? []) if (!(k in value)) errors.push(`${path}: missing "${k}"`);
    const props = schema.properties ?? {};
    for (const [k, v] of Object.entries(value)) {
      if (Object.hasOwn(props, k)) check(props[k], v, `${path}.${k}`, root, errors);
      else if (schema.additionalProperties === false) errors.push(`${path}: unknown field "${k}"`);
      else if (typeOf(schema.additionalProperties) === 'object') check(schema.additionalProperties, v, `${path}.${k}`, root, errors);
    }
  }
}

/** Validate a parsed improver config object against improver.schema.json and semantic rules. */
export function validateImprover(data, options = {}) {
  const schema = options.schema ?? JSON.parse(readFileSync(DEFAULT_SCHEMA_PATH, 'utf8'));
  const errors = [];

  check(schema, data, '$', schema, errors);

  if (typeOf(data) === 'object') {
    if (typeof data.approved === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.approved) && !isRealIsoDate(data.approved)) {
      errors.push(`$.approved: ${JSON.stringify(data.approved)} is not a valid calendar date`);
    }
    const allow = Array.isArray(data.allow) ? data.allow : ['**'];
    const protect = Array.isArray(data.protect) ? data.protect : [];
    const protectSet = new Set(protect);
    for (const glob of allow) {
      if (typeof glob === 'string' && protectSet.has(glob)) {
        errors.push(`$.allow / $.protect: glob ${JSON.stringify(glob)} cannot appear in both`);
      }
    }
  }

  return errors;
}

function main(argv) {
  if (argv.length === 0) {
    console.log('usage: node tools/validate-improver.mjs <file>...');
    return 1;
  }
  let bad = 0;
  for (const f of argv) {
    let errors;
    try {
      errors = validateImprover(JSON.parse(readFileSync(f, 'utf8')));
    } catch (e) {
      errors = [`cannot read or parse: ${e.message}`];
    }
    if (errors.length) {
      bad++;
      for (const e of errors) console.log(`${f}: ${e}`);
    } else {
      console.log(`ok ${f}`);
    }
  }
  return bad ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
