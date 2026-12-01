#!/usr/bin/env node
// Tests for tools/crew-preset.mjs. Run: node tools/test-crew-preset.mjs
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCrew } from './crew-preset.mjs';
import { validateCrew } from './validate-crew.mjs';

const kit = join(dirname(fileURLToPath(import.meta.url)), '..');
const routingPath = join(kit, 'rules', 'routing.example.json');
const baseRouting = () => JSON.parse(readFileSync(routingPath, 'utf8'));

let fails = 0;

function check(name, cond, detail = '') {
  if (cond) {
    console.log(`ok   ${name}`);
  } else {
    fails++;
    console.log(`FAIL ${name}${detail ? ` -> ${detail}` : ''}`);
  }
}

function expectThrows(name, fn, expectedText) {
  try {
    fn();
    check(name, false, 'did not throw');
  } catch (err) {
    const msg = err?.message ?? String(err);
    check(name, msg.includes(expectedText), `got "${msg}", expected substring "${expectedText}"`);
  }
}

// 1. company + one project -> 13 bots, exact template ids, 1 crew entry, paused true, validateCrew returns []
{
  const routing = baseRouting();
  const crew = buildCrew({
    preset: 'company',
    projects: ['~/Dev/app-one'],
    routing,
  });
  const expectedIds = [
    'kit-manager',
    'kit-saver',
    'kit-fixer',
    'kit-tester',
    'kit-reviewer',
    'kit-researcher',
    'kit-guard',
    'kit-deps',
    'kit-anti-slop',
    'kit-ci-fixer',
    'kit-bug-hunter',
    'kit-janitor',
    'kit-shipper',
  ];
  const actualIds = crew.bots.map((b) => b.template);
  const errors = validateCrew(crew, { routing });
  check(
    '1. company + one project -> 13 bots, exact templates, 1 crew, paused true, valid',
    crew.bots.length === 13
      && JSON.stringify(actualIds) === JSON.stringify(expectedIds)
      && crew.crews.length === 1
      && crew.crews[0].project === '~/Dev/app-one'
      && crew.defaults.paused === true
      && errors.length === 0,
    `bots=${crew.bots.length} errors=${JSON.stringify(errors)}`,
  );
}

// 2. starter -> exactly kit-saver, kit-reviewer, kit-guard, kit-deps, kit-anti-slop and crews []
{
  const routing = baseRouting();
  const crew = buildCrew({
    preset: 'starter',
    projects: ['~/Dev/app-one'],
    routing,
  });
  const expectedIds = ['kit-saver', 'kit-reviewer', 'kit-guard', 'kit-deps', 'kit-anti-slop'];
  const actualIds = crew.bots.map((b) => b.template);
  const errors = validateCrew(crew, { routing });
  check(
    '2. starter -> 5 exact templates and crews []',
    JSON.stringify(actualIds) === JSON.stringify(expectedIds)
      && Array.isArray(crew.crews)
      && crew.crews.length === 0
      && errors.length === 0,
    `ids=${JSON.stringify(actualIds)} crews=${JSON.stringify(crew.crews)}`,
  );
}

// 3. company --client -> 14 bots incl. kit-client-update
{
  const routing = baseRouting();
  const crew = buildCrew({
    preset: 'company',
    projects: ['~/Dev/client-app'],
    client: true,
    routing,
  });
  const ids = crew.bots.map((b) => b.template);
  const errors = validateCrew(crew, { routing });
  check(
    '3. company --client -> 14 bots incl. kit-client-update',
    crew.bots.length === 14
      && ids.includes('kit-client-update')
      && ids[ids.length - 1] === 'kit-client-update'
      && errors.length === 0,
    `bots=${crew.bots.length} last=${ids[ids.length - 1]}`,
  );
}

// 4. custom with --bots fixer,tester -> 2 bots; unknown name throws; improver throws
{
  const routing = baseRouting();
  const crew = buildCrew({
    preset: 'custom',
    projects: ['~/Dev/app-one'],
    bots: ['fixer', 'tester'],
    routing,
  });
  const errors = validateCrew(crew, { routing });
  check(
    '4a. custom --bots fixer,tester -> 2 bots',
    crew.bots.length === 2
      && crew.bots[0].template === 'kit-fixer'
      && crew.bots[1].template === 'kit-tester'
      && crew.crews.length === 0
      && errors.length === 0,
    `bots=${JSON.stringify(crew.bots.map((b) => b.template))}`,
  );

  expectThrows(
    '4b. custom with unknown bot name throws',
    () => buildCrew({ preset: 'custom', projects: ['~/Dev/app-one'], bots: ['fixer', 'wizard'], routing }),
    'wizard',
  );

  expectThrows(
    '4c. custom including improver throws owner-approval message',
    () => buildCrew({ preset: 'custom', projects: ['~/Dev/app-one'], bots: ['fixer', 'improver'], routing }),
    "Improver needs the owner's approval; turn it on by hand in crew.json",
  );

  expectThrows(
    '4d. unknown preset throws',
    () => buildCrew({ preset: 'mega', projects: ['~/Dev/app-one'], routing }),
    'unknown preset',
  );

  expectThrows(
    '4e. missing project throws',
    () => buildCrew({ preset: 'starter', projects: [], routing }),
    'project',
  );
}

// 5. merge keeps old bot's schedules override, name, picture, soulExtra, defaults, approvals, extra bots, and unions projects
{
  const dir = mkdtempSync(join(tmpdir(), 'crew-preset-merge-'));
  try {
    const routing = baseRouting();
    const existingPath = join(dir, 'crew.json');
    const existing = {
      $schema: '../schemas/crew.schema.json',
      version: 1,
      defaults: {
        replyLanguage: 'tl',
        paused: false,
        fullAccess: true,
        autoMerge: false,
      },
      approvals: {
        fullAccess: '2026-11-29',
      },
      bots: [
        {
          template: 'kit-saver',
          name: 'Night Saver',
          projects: ['~/Dev/old-app', '~/Dev/new-app'],
          schedules: { 'Nightly state save': { timeOfDay: '23:15' } },
          picture: { kind: 'emoji', emoji: 'S', tile: 'mint' },
          soulExtra: 'Remember old context.',
        },
        {
          template: 'kit-shipper',
          name: 'Custom Shipper',
          projects: ['~/Dev/old-app'],
          schedules: {},
        },
      ],
      crews: [
        {
          project: '~/Dev/old-app',
          roles: {
            manager: 'lead',
            fixer: 'implementation',
            tester: 'bulk',
            reviewer: 'off',
            researcher: 'researcher',
            secretary: 'saver-bot',
            improver: 'off',
          },
          maxActive: 2,
        },
      ],
    };
    writeFileSync(existingPath, JSON.stringify(existing, null, 2), 'utf8');

    const merged = buildCrew({
      preset: 'starter',
      projects: ['~/Dev/new-app', '~/Dev/third-app'],
      merge: existingPath,
      routing,
    });
    const saver = merged.bots.find((b) => b.template === 'kit-saver');
    const shipper = merged.bots.find((b) => b.template === 'kit-shipper');
    const errors = validateCrew(merged, { routing });

    check(
      '5. merge keeps old bot overrides, approvals, extra bots, and unions projects without duplicates',
      saver?.name === 'Night Saver'
        && saver?.schedules?.['Nightly state save']?.timeOfDay === '23:15'
        && saver?.picture?.emoji === 'S'
        && saver?.soulExtra === 'Remember old context.'
        && JSON.stringify(saver?.projects) === JSON.stringify(['~/Dev/old-app', '~/Dev/new-app', '~/Dev/third-app'])
        && merged.defaults.replyLanguage === 'tl'
        && merged.defaults.paused === false
        && merged.approvals?.fullAccess === '2026-11-29'
        && merged.bots[merged.bots.length - 1]?.template === 'kit-shipper'
        && shipper?.name === 'Custom Shipper'
        && merged.crews.length === 1
        && merged.crews[0].maxActive === 2
        && errors.length === 0,
      `errors=${JSON.stringify(errors)} saver=${JSON.stringify(saver)}`,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// 6. company with two projects -> 2 crew entries (plus merge adds only missing project)
{
  const routing = baseRouting();
  const crew = buildCrew({
    preset: 'company',
    projects: ['~/Dev/alpha', '~/Dev/beta'],
    routing,
  });
  const errors = validateCrew(crew, { routing });
  check(
    '6a. company with two projects -> 2 crew entries',
    crew.crews.length === 2
      && crew.crews[0].project === '~/Dev/alpha'
      && crew.crews[1].project === '~/Dev/beta'
      && errors.length === 0,
    `crews=${JSON.stringify(crew.crews.map((c) => c.project))}`,
  );

  const mergedCompany = buildCrew({
    preset: 'company',
    projects: ['~/Dev/alpha', '~/Dev/gamma'],
    merge: {
      ...crew,
      crews: [{ ...crew.crews[0], maxActive: 2 }],
    },
    routing,
  });
  check(
    '6b. company merge keeps existing crew entry and adds only new project',
    mergedCompany.crews.length === 2
      && mergedCompany.crews[0].project === '~/Dev/alpha'
      && mergedCompany.crews[0].maxActive === 2
      && mergedCompany.crews[1].project === '~/Dev/gamma'
      && mergedCompany.crews[1].maxActive === 3,
    `crews=${JSON.stringify(mergedCompany.crews)}`,
  );
}

// 7. routing without an "auditor" role -> crew reviewer is "off" and still validates
{
  const routing = baseRouting();
  delete routing.roles.auditor;
  const crew = buildCrew({
    preset: 'company',
    projects: ['~/Dev/app-one'],
    routing,
  });
  const errors = validateCrew(crew, { routing });
  check(
    '7. routing without auditor role -> crew reviewer is "off" and validates',
    crew.crews[0].roles.reviewer === 'off'
      && crew.crews[0].roles.manager === 'lead'
      && crew.crews[0].roles.secretary === 'saver-bot'
      && crew.crews[0].roles.improver === 'off'
      && errors.length === 0,
    `roles=${JSON.stringify(crew.crews[0].roles)} errors=${JSON.stringify(errors)}`,
  );
}

// 8. CLI smoke via child_process.spawnSync: exit 0 + valid JSON on stdout; --out writes file; bad preset -> exit 1
{
  const dir = mkdtempSync(join(tmpdir(), 'crew-preset-cli-'));
  try {
    const cliPath = join(kit, 'tools', 'crew-preset.mjs');
    const okRun = spawnSync(
      process.execPath,
      [cliPath, '--preset', 'starter', '--project', '~/Dev/cli-app', '--routing', routingPath],
      { encoding: 'utf8' },
    );
    let parsed = null;
    try {
      parsed = JSON.parse(okRun.stdout);
    } catch {
      parsed = null;
    }
    check(
      '8a. CLI stdout exits 0 and emits valid JSON',
      okRun.status === 0
        && parsed !== null
        && parsed.bots.length === 5
        && validateCrew(parsed, { routing: baseRouting() }).length === 0,
      `status=${okRun.status} stderr=${okRun.stderr}`,
    );

    const outPath = join(dir, 'nested', 'crew.json');
    const outRun = spawnSync(
      process.execPath,
      [cliPath, '--preset', 'custom', '--project', '~/Dev/cli-app', '--bots', 'fixer,tester', '--client', '--routing', routingPath, '--out', outPath],
      { encoding: 'utf8' },
    );
    const fileOk = existsSync(outPath) && JSON.parse(readFileSync(outPath, 'utf8')).bots.length === 3;
    check(
      '8b. CLI --out writes valid JSON file',
      outRun.status === 0 && fileOk,
      `status=${outRun.status} stderr=${outRun.stderr}`,
    );

    const badOutPath = join(dir, 'should-not-exist.json');
    const badRun = spawnSync(
      process.execPath,
      [cliPath, '--preset', 'bogus', '--project', '~/Dev/cli-app', '--routing', routingPath, '--out', badOutPath],
      { encoding: 'utf8' },
    );
    check(
      '8c. CLI bad preset exits 1, prints ERROR to stderr, writes nothing',
      badRun.status === 1
        && badRun.stderr.includes('ERROR:')
        && !existsSync(badOutPath),
      `status=${badRun.status} stderr=${badRun.stderr}`,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (fails) {
  console.log(`test-crew-preset: ${fails} failed`);
  process.exit(1);
}
console.log('test-crew-preset: all passed');
