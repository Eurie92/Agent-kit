#!/usr/bin/env node
// Tests for tools/validate-crew.mjs. Run: node tools/test-validate-crew.mjs
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateCrew } from './validate-crew.mjs';

const kit = join(dirname(fileURLToPath(import.meta.url)), '..');
const baseCrew = () => JSON.parse(readFileSync(join(kit, 'rules', 'crew.example.json'), 'utf8'));
const baseRouting = () => JSON.parse(readFileSync(join(kit, 'rules', 'routing.example.json'), 'utf8'));

let fails = 0;

function expect(name, mutate, wanted, mutateRouting = null, options = {}) {
  const data = baseCrew();
  const routing = baseRouting();
  mutate(data);
  if (mutateRouting) mutateRouting(routing);
  const errors = validateCrew(data, { routing, ...options });
  const wantedList = wanted === null ? [] : Array.isArray(wanted) ? wanted : [wanted];
  const ok = wanted === null
    ? errors.length === 0
    : wantedList.every((w) => errors.some((e) => e.includes(w)));
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  -> ${JSON.stringify(errors)}`}`);
  if (!ok) fails++;
}

expect('good example passes', () => {}, null);

expect(
  'approvals allow fullAccess, autoMerge, and improver',
  (d) => {
    d.defaults.fullAccess = true;
    d.defaults.autoMerge = true;
    d.crews[0].roles.improver = 'implementation';
    d.approvals = {
      fullAccess: '2026-11-29',
      autoMerge: '2026-11-29T08:00:00Z',
      improver: '2026-11-29',
    };
  },
  null,
);

expect(
  'unknown role fails naming it',
  (d) => { d.crews[0].roles.fixer = 'wizard'; },
  ['fixer', 'wizard'],
);

expect(
  'excluded routing role fails naming it',
  () => {},
  ['reviewer', 'auditor'],
  (r) => { r.excludedModels = ['claude-fable-5-2']; },
);

expect(
  'maxActive 4 fails',
  (d) => { d.crews[0].maxActive = 4; },
  'maxActive',
);

expect(
  'maxActive 0 fails',
  (d) => { d.crews[0].maxActive = 0; },
  'maxActive',
);

expect(
  'autoMerge true without approval fails',
  (d) => { d.defaults.autoMerge = true; },
  'autoMerge',
);

expect(
  'fullAccess true without approval fails',
  (d) => { d.defaults.fullAccess = true; },
  'fullAccess',
);

expect(
  'improver on without approval fails',
  (d) => { d.crews[0].roles.improver = 'implementation'; },
  'improver',
);

expect(
  'saver-bot on a role other than secretary fails',
  (d) => { d.crews[0].roles.fixer = 'saver-bot'; },
  ['fixer', 'secretary'],
);

expect(
  'secretary can be off',
  (d) => { d.crews[0].roles.secretary = 'off'; },
  null,
);

expect(
  'kit-anti-slop template passes',
  (d) => { d.bots[0].template = 'kit-anti-slop'; },
  null,
);

expect(
  'unknown template fails naming bot',
  (d) => { d.bots[0].template = 'kit-nope'; },
  ['Saver', 'kit-nope'],
);

{
  const tempStarters = mkdtempSync(join(tmpdir(), 'crew-starters-'));
  try {
    mkdirSync(join(tempStarters, 'custom-helper'), { recursive: true });
    expect(
      'starter folder under startersDir passes',
      (d) => {
        d.bots.push({
          template: 'kit-custom-helper',
          name: 'Custom Helper',
          projects: ['~/Dev/example-app'],
          schedules: { Daily: { timeOfDay: '09:00' } },
        });
      },
      null,
      null,
      { startersDir: tempStarters },
    );
  } finally {
    rmSync(tempStarters, { recursive: true, force: true });
  }
}

expect(
  'invalid schedule timeOfDay fails naming bot',
  (d) => { d.bots[0].schedules['Nightly state save'] = { timeOfDay: '25:00' }; },
  ['Saver', 'Nightly state save'],
);

expect(
  'mixed schedule fields fail',
  (d) => { d.bots[0].schedules['Nightly state save'] = { timeOfDay: '22:00', off: true }; },
  'Saver',
);

expect(
  'unknown top-level field fails',
  (d) => { d.extra = true; },
  'unknown field "extra"',
);

expect(
  'invalid approval date fails',
  (d) => {
    d.defaults.autoMerge = true;
    d.approvals = { autoMerge: 'yesterday' };
  },
  'approvals.autoMerge',
);

expect(
  'missing required role fails',
  (d) => { delete d.crews[0].roles.manager; },
  'missing "manager"',
);

if (fails) {
  console.log(`test-validate-crew: ${fails} failed`);
  process.exit(1);
}
console.log('test-validate-crew: all passed');
