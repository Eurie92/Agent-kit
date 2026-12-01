#!/usr/bin/env node
// Tests for tools/lite-bots.mjs. Run: node tools/test-lite-bots.mjs
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyLite, buildLite } from './lite-bots.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const kit = resolve(here, '..');
const kitPosix = kit.replace(/\\/g, '/');
const cliPath = join(here, 'lite-bots.mjs');
const baseRouting = JSON.parse(readFileSync(join(kit, 'rules', 'routing.example.json'), 'utf8'));

const FORBIDDEN_PLACEHOLDERS = [
  '<Bot name>',
  '<bot-id>',
  '<bot-slug>',
  '<YYYY-MM-DD',
  '<owner name',
  '<exact title',
];

let fails = 0;

function check(name, cond, detail = '') {
  if (cond) {
    console.log(`ok   ${name}`);
  } else {
    fails++;
    console.log(`FAIL ${name}${detail ? ` -> ${detail}` : ''}`);
  }
}

function makeCrew(projectDir, overrides = {}) {
  return {
    version: 1,
    defaults: {
      replyLanguage: 'en',
      paused: true,
      fullAccess: false,
      autoMerge: false,
    },
    bots: [
      {
        template: 'kit-manager',
        name: 'Manager',
        projects: [projectDir],
        schedules: {},
      },
      {
        template: 'kit-saver',
        name: 'Saver',
        projects: [projectDir],
        schedules: {
          'Nightly state save': { timeOfDay: '21:00' },
        },
      },
      {
        template: 'kit-fixer',
        name: 'Fixer',
        projects: [projectDir],
        schedules: {},
      },
    ],
    crews: [],
    ...overrides,
  };
}

function withTempEnv(fn) {
  const root = mkdtempSync(join(tmpdir(), 'lite-bots-test-'));
  const botsDir = join(root, 'bots');
  const projectDir = join(root, 'My App');
  mkdirSync(botsDir, { recursive: true });
  mkdirSync(projectDir, { recursive: true });
  try {
    fn({ root, botsDir, projectDir });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

// 1-6: Core generation, MEMORY.md preservation, SOUL.md hand-edit vs AGENTS.md unchanged, lite-tasks.json rules
withTempEnv(({ botsDir, projectDir }) => {
  const crew = makeCrew(projectDir);
  const res1 = buildLite({
    crew,
    routing: baseRouting,
    botsDir,
    kitDir: kit,
    owner: 'Alex',
    today: '2026-12-01',
  });
  applyLite(res1);

  // 1. Each folder has 4 files, no placeholder from the list
  const expectedFiles = ['SOUL.md', 'MEMORY.md', 'AGENTS.md', 'bot.json'];
  let allFourPresent = true;
  let noPlaceholders = true;
  let placeholderDetail = '';

  for (const slug of ['manager', 'saver', 'fixer']) {
    const dir = join(botsDir, slug);
    for (const f of expectedFiles) {
      const p = join(dir, f);
      if (!existsSync(p)) {
        allFourPresent = false;
        continue;
      }
      const txt = readFileSync(p, 'utf8');
      for (const tok of FORBIDDEN_PLACEHOLDERS) {
        if (txt.includes(tok)) {
          noPlaceholders = false;
          placeholderDetail = `${slug}/${f} has ${tok}`;
        }
      }
    }
  }
  check('1a. manager, saver, fixer folders each have 4 files', allFourPresent);
  check('1b. no forbidden placeholders remain in any written file', noPlaceholders, placeholderDetail);

  const saverBotJson = JSON.parse(readFileSync(join(botsDir, 'saver', 'bot.json'), 'utf8'));
  const saverMem = readFileSync(join(botsDir, 'saver', 'MEMORY.md'), 'utf8');
  const fixerAgents = readFileSync(join(botsDir, 'fixer', 'AGENTS.md'), 'utf8');
  check(
    '1c. bot.json and MEMORY.md fields are populated cleanly',
    saverBotJson.id === 'saver'
      && saverBotJson.slug === 'saver'
      && saverBotJson.lite.owner === 'Alex'
      && saverBotJson.lite.permissionMode === 'ask'
      && saverBotJson.template === 'kit-saver'
      && saverMem.includes('2026-12-01: Created by tools/lite-bots.mjs from kit-saver')
      && fixerAgents.includes('## Lite (stock T3 Code)')
      && fixerAgents.includes(`${kitPosix}/rules/BOTS.md`)
      && fixerAgents.includes('board slug: `my-app`'),
  );

  // 2. Existing MEMORY.md with custom text -> second run leaves it byte-identical, action "kept"
  const saverMemPath = join(botsDir, 'saver', 'MEMORY.md');
  const customMemory = '# Memory\n\n- 2026-12-01: Custom owner fact do not touch.\n';
  writeFileSync(saverMemPath, customMemory, 'utf8');

  // 3. Hand-edited SOUL.md -> second run reports "edited, kept" and leaves it; unedited AGENTS.md -> "unchanged"
  const fixerSoulPath = join(botsDir, 'fixer', 'SOUL.md');
  const editedSoul = `${readFileSync(fixerSoulPath, 'utf8')}\n- Custom hand edit.\n`;
  writeFileSync(fixerSoulPath, editedSoul, 'utf8');

  const res2 = buildLite({
    crew,
    routing: baseRouting,
    botsDir,
    kitDir: kit,
    owner: 'Alex',
    today: '2026-12-02',
  });
  applyLite(res2);

  const saverMemFile = res2.files.find((f) => f.path === saverMemPath);
  const fixerSoulFile = res2.files.find((f) => f.path === fixerSoulPath);
  const fixerAgentsFile = res2.files.find((f) => f.path === join(botsDir, 'fixer', 'AGENTS.md'));
  const saverBotJson2 = JSON.parse(readFileSync(join(botsDir, 'saver', 'bot.json'), 'utf8'));

  check(
    '2. existing MEMORY.md kept byte-identical with action "kept"',
    saverMemFile?.action === 'kept' && readFileSync(saverMemPath, 'utf8') === customMemory,
    JSON.stringify(saverMemFile?.action),
  );
  check(
    '3a. hand-edited SOUL.md reports "edited, kept" and is preserved',
    fixerSoulFile?.action === 'edited, kept' && readFileSync(fixerSoulPath, 'utf8') === editedSoul,
    JSON.stringify(fixerSoulFile?.action),
  );
  check(
    '3b. unedited AGENTS.md reports "unchanged"',
    fixerAgentsFile?.action === 'unchanged',
    JSON.stringify(fixerAgentsFile?.action),
  );
  check(
    '3c. bot.json preserves createdAt across runs',
    saverBotJson2.createdAt === saverBotJson.createdAt,
  );

  // 3d. unedited SOUL.md updates cleanly ("updated") when crew soulExtra changes, while hand-edited SOUL.md stays "edited, kept"
  crew.bots[1].soulExtra = 'Extra saver instruction.';
  crew.bots[2].soulExtra = 'Extra fixer instruction.';
  const res3 = buildLite({
    crew,
    routing: baseRouting,
    botsDir,
    kitDir: kit,
    owner: 'Alex',
    today: '2026-12-03',
  });
  applyLite(res3);
  const saverSoulPath = join(botsDir, 'saver', 'SOUL.md');
  const saverSoulFile3 = res3.files.find((f) => f.path === saverSoulPath);
  const fixerSoulFile3 = res3.files.find((f) => f.path === fixerSoulPath);
  check(
    '3d. unedited SOUL.md updates ("updated") while hand-edited SOUL.md stays "edited, kept"',
    saverSoulFile3?.action === 'updated'
      && readFileSync(saverSoulPath, 'utf8').includes('Extra saver instruction.')
      && fixerSoulFile3?.action === 'edited, kept'
      && readFileSync(fixerSoulPath, 'utf8') === editedSoul,
  );

  // 4. lite-tasks.json checks
  const tasksJsonPath = join(botsDir, 'lite-tasks.json');
  const tasksDoc = JSON.parse(readFileSync(tasksJsonPath, 'utf8'));
  const titles = tasksDoc.tasks.map((t) => t.title);
  const allDisabled = tasksDoc.tasks.every((t) => t.enabled === false && t.bindToCurrentThread === false);
  const uniqueTitles = new Set(titles).size === titles.length;
  const allHaveKit = tasksDoc.tasks.every((t) => t.prompt.includes(kitPosix));
  const needsYouHits = tasksDoc.tasks.filter((t) => t.prompt.includes('Needs you')).map((t) => t.title);

  check('4a. lite-tasks.json all tasks enabled:false and bindToCurrentThread:false', allDisabled);
  check('4b. lite-tasks.json titles are unique', uniqueTitles);
  check('4c. lite-tasks.json prompts contain absolute kit path', allHaveKit);
  check(
    '4d. lite-tasks.json no prompt contains "Needs you"',
    needsYouHits.length === 0,
    needsYouHits.join(', '),
  );

  // 5. Fixer gets one "on demand" task (runAt 2099-01-01T00:00:00Z) and one "board check" interval task
  const projBase = basename(projectDir);
  const fixerTasks = tasksDoc.tasks.filter((t) => t.botSlug === 'fixer');
  const onDemand = fixerTasks.find((t) => t.title === `Fixer: on demand (${projBase})`);
  const boardCheck = fixerTasks.find((t) => t.title === `Fixer: board check (${projBase})`);
  check(
    '5. fixer gets on demand (2099-01-01T00:00:00Z) and board check (interval 3600000)',
    fixerTasks.length === 2
      && onDemand?.schedule?.type === 'once'
      && onDemand?.schedule?.runAt === '2099-01-01T00:00:00Z'
      && boardCheck?.schedule?.type === 'interval'
      && boardCheck?.schedule?.everyMs === 3600000
      && onDemand?.prompt.includes('tools/board.mjs" open --project my-app --for fixer'),
    JSON.stringify(fixerTasks.map((t) => ({ title: t.title, schedule: t.schedule }))),
  );

  // 6. Saver gets 2 schedule tasks, with Nightly state save overridden to 21:00
  const saverTasks = tasksDoc.tasks.filter((t) => t.botSlug === 'saver');
  const nightly = saverTasks.find((t) => t.title === `Saver: Nightly state save (${projBase})`);
  const morning = saverTasks.find((t) => t.title === `Saver: Morning state save (${projBase})`);
  check(
    '6. saver gets 2 schedule tasks with Nightly state save timeOfDay 21:00',
    saverTasks.length === 2
      && morning?.schedule?.timeOfDay === '08:00'
      && nightly?.schedule?.type === 'fixed_time'
      && nightly?.schedule?.timeOfDay === '21:00',
    JSON.stringify(saverTasks.map((t) => ({ title: t.title, schedule: t.schedule }))),
  );
});

// 7. Invalid crew (template "kit-nope") -> exit 1 via CLI spawnSync, bots-dir stays empty
withTempEnv(({ root, botsDir, projectDir }) => {
  const badCrewPath = join(root, 'bad-crew.json');
  const badCrew = makeCrew(projectDir);
  badCrew.bots[0].template = 'kit-nope';
  writeFileSync(badCrewPath, `${JSON.stringify(badCrew, null, 2)}\n`, 'utf8');

  const proc = spawnSync(
    process.execPath,
    [cliPath, '--crew', badCrewPath, '--bots-dir', botsDir, '--kit', kit],
    { encoding: 'utf8' },
  );
  check(
    '7. invalid crew exits 1 via CLI and leaves bots-dir empty',
    proc.status === 1 && proc.stderr.includes('ERROR:') && readdirSync(botsDir).length === 0,
    `status=${proc.status} stderr=${JSON.stringify(proc.stderr)} files=${JSON.stringify(readdirSync(botsDir))}`,
  );
});

// 8. --dry-run writes nothing
withTempEnv(({ root, botsDir, projectDir }) => {
  const crewPath = join(root, 'crew.json');
  writeFileSync(crewPath, `${JSON.stringify(makeCrew(projectDir), null, 2)}\n`, 'utf8');

  const proc = spawnSync(
    process.execPath,
    [cliPath, '--crew', crewPath, '--bots-dir', botsDir, '--kit', kit, '--dry-run'],
    { encoding: 'utf8' },
  );
  check(
    '8. --dry-run prints "would " lines, exits 0, and writes nothing',
    proc.status === 0
      && proc.stdout.includes('would created')
      && proc.stdout.includes('tasks: 5 (all paused)')
      && readdirSync(botsDir).length === 0,
    `status=${proc.status} files=${JSON.stringify(readdirSync(botsDir))} stdout=${JSON.stringify(proc.stdout)}`,
  );
});

// 9. duplicate task titles -> exit 1 before writing
withTempEnv(({ root, botsDir, projectDir }) => {
  const projA = join(root, 'a', 'same-name');
  const projB = join(root, 'b', 'same-name');
  mkdirSync(projA, { recursive: true });
  mkdirSync(projB, { recursive: true });
  const dupCrewPath = join(root, 'dup-crew.json');
  const dupCrew = makeCrew(projA);
  dupCrew.bots = [
    {
      template: 'kit-saver',
      name: 'Saver',
      projects: [projA, projB],
      schedules: {},
    },
  ];
  writeFileSync(dupCrewPath, `${JSON.stringify(dupCrew, null, 2)}\n`, 'utf8');

  const proc = spawnSync(
    process.execPath,
    [cliPath, '--crew', dupCrewPath, '--bots-dir', botsDir, '--kit', kit],
    { encoding: 'utf8' },
  );
  check(
    '9. duplicate task titles exit 1 before writing',
    proc.status === 1 && proc.stderr.includes('duplicate task title') && readdirSync(botsDir).length === 0,
    `status=${proc.status} stderr=${JSON.stringify(proc.stderr)}`,
  );
});

if (fails) {
  console.log(`test-lite-bots: ${fails} failed`);
  process.exit(1);
}
console.log('test-lite-bots: all passed');
