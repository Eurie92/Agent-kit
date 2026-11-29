#!/usr/bin/env node
// Tests for tools/improver.mjs covering spec items 1-12 and main-checkout refusal.
// Run: node tools/test-improver.mjs
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const kit = join(dirname(fileURLToPath(import.meta.url)), '..');
const improverScript = join(kit, 'tools', 'improver.mjs');

let fails = 0;

function check(name, cond, detail = '') {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${cond ? '' : `  -> ${detail}`}`);
  if (!cond) fails++;
}

function git(cwd, args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

const posix = (p) => p.replace(/\\/g, '/');

function runImprover(cwd, args) {
  const res = spawnSync(process.execPath, [improverScript, ...args], { cwd, encoding: 'utf8' });
  let json = null;
  try {
    const lines = res.stdout.trim().split(/\r?\n/).filter(Boolean);
    if (lines.length === 1) json = JSON.parse(lines[0]);
  } catch {
    json = null;
  }
  return { code: res.status, stdout: res.stdout, stderr: res.stderr, json };
}

function makeConfig(overrides = {}) {
  return {
    score: { command: 'node score.js', direction: 'lower', runs: 1, minGainPercent: 5, ...(overrides.score ?? {}) },
    mustNotWorsen: overrides.mustNotWorsen ?? [],
    fastChecks: overrides.fastChecks ?? ['node -e "process.exit(0)"'],
    fullTests: overrides.fullTests ?? 'node -e "process.exit(0)"',
    allow: overrides.allow ?? ['src/**', 'value.txt'],
    protect: overrides.protect ?? [],
    maxChangedLines: overrides.maxChangedLines ?? 80,
    maxFiles: overrides.maxFiles ?? 3,
    budget: {
      maxTries: 20,
      maxMinutes: 60,
      minutesPerTry: 1,
      missesToStop: 5,
      crashesToStop: 3,
      target: null,
      ...(overrides.budget ?? {}),
    },
    approved: '2026-12-01',
  };
}

function setupRepo(baseDir, configObj, initialValue = '100') {
  const repoDir = join(baseDir, 'repo');
  const wtDir = join(baseDir, 'wt');
  mkdirSync(join(repoDir, 'src'), { recursive: true });

  git(repoDir, ['init', '-b', 'main']);
  git(repoDir, ['config', 'user.name', 'test']);
  git(repoDir, ['config', 'user.email', 'test@example.invalid']);

  writeFileSync(join(repoDir, 'improver.json'), JSON.stringify(configObj, null, 2), 'utf8');
  writeFileSync(join(repoDir, 'value.txt'), `${initialValue}\n`, 'utf8');
  writeFileSync(
    join(repoDir, 'score.js'),
    "const fs = require('node:fs'); console.log(fs.readFileSync('value.txt', 'utf8').trim());\n",
    'utf8',
  );
  const lines = Array.from({ length: 20 }, (_, i) => `export const line${i} = ${i};`).join('\n') + '\n';
  writeFileSync(join(repoDir, 'src', 'app.js'), lines, 'utf8');

  git(repoDir, ['add', '-A']);
  git(repoDir, ['commit', '-m', 'init']);
  git(repoDir, ['worktree', 'add', '-b', 'improver/t', wtDir]);

  return { repoDir, wtDir };
}

const tempRoot = mkdtempSync(join(tmpdir(), 'improver-test-'));

try {
  // Refusal in main checkout and non-improver branch (item 11)
  {
    const dir = mkdtempSync(join(tempRoot, 'guard-'));
    const { repoDir, wtDir } = setupRepo(dir, makeConfig());
    const logPath = join(dir, 'log.tsv');

    const mainRes = runImprover(repoDir, ['baseline', '--log', logPath]);
    check('item 11a: refuses in main checkout', mainRes.code === 2 && mainRes.json?.status === 'refused', mainRes.stdout);

    git(wtDir, ['checkout', '-b', 'feat/not-improver']);
    const branchRes = runImprover(wtDir, ['baseline', '--log', logPath]);
    check('item 11b: refuses on branch not named improver/*', branchRes.code === 2 && branchRes.json?.status === 'refused', branchRes.stdout);
  }

  // Items 1, 2, 3, 4, 5, 7, 8, 9
  {
    const dir = mkdtempSync(join(tempRoot, 'core-'));
    const markerFile = join(dir, 'marker.txt');
    const mnwFile = join(dir, 'mnw.txt');
    writeFileSync(mnwFile, '100\n', 'utf8');
    const cfg = makeConfig({
      fastChecks: [`node -e "require('node:fs').appendFileSync('${posix(markerFile)}', 'ran\\n')"`],
      mustNotWorsen: [
        {
          name: 'latency',
          command: `node -e "console.log(require('node:fs').readFileSync('${posix(mnwFile)}', 'utf8').trim())"`,
          direction: 'lower',
          runs: 1,
          tolerancePercent: 5,
        },
      ],
    });
    const { wtDir } = setupRepo(dir, cfg, '100');
    const logPath = join(dir, 'logs', 'run.tsv');

    const baseRes = runImprover(wtDir, ['baseline', '--log', logPath]);
    check('baseline succeeds', baseRes.code === 0 && baseRes.json?.status === 'baseline' && baseRes.json?.score === 100, baseRes.stdout);

    // Item 1: keep when score improves >= minGain and checks pass
    writeFileSync(join(wtDir, 'value.txt'), '90\n', 'utf8');
    writeFileSync(join(wtDir, 'src', 'app.js'), readFileSync(join(wtDir, 'src', 'app.js'), 'utf8') + '// tweak\n', 'utf8');
    const keepRes = runImprover(wtDir, ['try', '--note', 'faster loop', '--log', logPath]);
    const headMsg = git(wtDir, ['log', '-1', '--pretty=%s']);
    check(
      'item 1: keeps improvement and commits with score change',
      keepRes.code === 0 && keepRes.json?.status === 'keep' && headMsg.includes('100 -> 90') && readFileSync(logPath, 'utf8').includes('\tkeep\t'),
      `${keepRes.stdout} msg=${headMsg}`,
    );

    // Item 2a: discard when fullTests fail (via mustNotWorsen or fullTests)
    writeFileSync(join(wtDir, 'value.txt'), '80\n', 'utf8');
    writeFileSync(mnwFile, '120\n', 'utf8'); // +20% worse > 5% tolerance
    const mnwFail = runImprover(wtDir, ['try', '--note', 'regress latency', '--log', logPath]);
    check(
      'item 2: discards when mustNotWorsen fails and resets worktree',
      mnwFail.code === 0 && mnwFail.json?.status === 'discard' && readFileSync(join(wtDir, 'value.txt'), 'utf8').trim() === '90',
      mnwFail.stdout,
    );
    writeFileSync(mnwFile, '100\n', 'utf8');

    // Item 3: reject protected path before any command runs
    rmSync(markerFile, { force: true });
    writeFileSync(join(wtDir, 'package.json'), '{"name":"tamper"}\n', 'utf8');
    const protRes = runImprover(wtDir, ['try', '--note', 'touch pkg', '--log', logPath]);
    check(
      'item 3: rejects protected path before running commands',
      protRes.code === 0 && protRes.json?.status === 'rejected' && !existsSync(markerFile) && !existsSync(join(wtDir, 'package.json')),
      protRes.stdout,
    );

    // Item 4: reject suppressions in added lines
    rmSync(markerFile, { force: true });
    appendFileSync(join(wtDir, 'src', 'app.js'), '// eslint-disable-next-line\n', 'utf8');
    const supRes = runImprover(wtDir, ['try', '--note', 'add suppression', '--log', logPath]);
    check(
      'item 4: rejects suppression in added lines',
      supRes.code === 0 && supRes.json?.status === 'rejected' && !existsSync(markerFile),
      supRes.stdout,
    );

    // Item 5: non-numeric / crashing score logs crash
    writeFileSync(join(wtDir, 'value.txt'), 'NaN\n', 'utf8');
    const crashRes = runImprover(wtDir, ['try', '--note', 'nan score', '--log', logPath]);
    check(
      'item 5: non-numeric score logs crash and resets',
      crashRes.code === 0 && crashRes.json?.status === 'crash' && readFileSync(join(wtDir, 'value.txt'), 'utf8').trim() === '90',
      crashRes.stdout,
    );

    // Item 7: simplify keeps when |change| < minGain and net removed >= 10 lines
    const remaining = readFileSync(join(wtDir, 'src', 'app.js'), 'utf8').split('\n').slice(0, 8).join('\n') + '\n';
    writeFileSync(join(wtDir, 'src', 'app.js'), remaining, 'utf8');
    const simpRes = runImprover(wtDir, ['try', '--note', 'trim dead code', '--log', logPath]);
    const simpMsg = git(wtDir, ['log', '-1', '--pretty=%s']);
    check(
      'item 7: keep-simplify when >=10 net lines removed',
      simpRes.code === 0 && simpRes.json?.status === 'keep-simplify' && simpMsg.startsWith('refactor(improver): simplify'),
      `${simpRes.stdout} msg=${simpMsg}`,
    );

    // Item 8: gain < 2*minGain (7% < 10%) with > 20 net added lines -> "too much code for the gain"
    writeFileSync(join(wtDir, 'value.txt'), '83.7\n', 'utf8'); // 90 -> 83.7 is 7% gain (< 2*5%)
    const bloat = Array.from({ length: 25 }, (_, i) => `export const extra${i} = ${i};`).join('\n') + '\n';
    appendFileSync(join(wtDir, 'src', 'app.js'), bloat, 'utf8');
    const bloatRes = runImprover(wtDir, ['try', '--note', 'bloated gain', '--log', logPath]);
    check(
      'item 8: discards small gain with >20 net lines',
      bloatRes.code === 0 && bloatRes.json?.status === 'discard' && bloatRes.json?.reason === 'too much code for the gain',
      bloatRes.stdout,
    );

    // Item 9: diff larger than maxChangedLines -> rejected as too big
    const tooBig = Array.from({ length: 85 }, (_, i) => `export const big${i} = ${i};`).join('\n') + '\n';
    appendFileSync(join(wtDir, 'src', 'app.js'), tooBig, 'utf8');
    const bigRes = runImprover(wtDir, ['try', '--note', 'huge diff', '--log', logPath]);
    check(
      'item 9: rejects diff over size limit as too big',
      bigRes.code === 0 && bigRes.json?.status === 'rejected' && bigRes.json?.reason?.startsWith('too big'),
      bigRes.stdout,
    );
  }

  // Item 2b: fullTests failing discards
  {
    const dir = mkdtempSync(join(tempRoot, 'fulltest-'));
    const { wtDir } = setupRepo(dir, makeConfig({ fullTests: 'node -e "process.exit(1)"' }), '100');
    const logPath = join(dir, 'log.tsv');
    runImprover(wtDir, ['baseline', '--log', logPath]);
    writeFileSync(join(wtDir, 'value.txt'), '80\n', 'utf8');
    const res = runImprover(wtDir, ['try', '--note', 'break tests', '--log', logPath]);
    check(
      'item 2b: discards when fullTests fails',
      res.code === 0 && res.json?.status === 'discard' && res.json?.reason === 'fullTests failed',
      res.stdout,
    );
  }

  // Item 6: baseline stops when spread > minGainPercent
  {
    const dir = mkdtempSync(join(tempRoot, 'noisy-'));
    const countFile = join(dir, 'count.txt');
    writeFileSync(countFile, '0', 'utf8');
    const noisyCmd = `node -e "const fs=require('node:fs'); const n=Number(fs.readFileSync('${posix(countFile)}','utf8'))+1; fs.writeFileSync('${posix(countFile)}',String(n)); console.log(n===1?100:n===2?105:120);"`;
    const { wtDir } = setupRepo(dir, makeConfig({ score: { command: noisyCmd, runs: 3, minGainPercent: 5 } }));
    const logPath = join(dir, 'log.tsv');
    const noisyRes = runImprover(wtDir, ['baseline', '--log', logPath]);
    check(
      'item 6: baseline stops on noisy score',
      noisyRes.code === 0 && noisyRes.json?.status === 'stop' && noisyRes.json?.reason === 'score too noisy' && !existsSync(logPath),
      noisyRes.stdout,
    );
  }

  // Item 10: status stops on missesToStop, crashesToStop, maxTries, target reached
  {
    const dir = mkdtempSync(join(tempRoot, 'status-'));
    const { wtDir } = setupRepo(dir, makeConfig({ budget: { maxTries: 10, missesToStop: 5, crashesToStop: 3, target: 50 } }), '100');
    const logPath = join(dir, 'log.tsv');
    runImprover(wtDir, ['baseline', '--log', logPath]);

    // 3 crashes in a row -> stop (crashesToStop = 3)
    for (let i = 0; i < 3; i++) {
      writeFileSync(join(wtDir, 'value.txt'), 'true\n', 'utf8');
      runImprover(wtDir, ['try', '--note', `crash ${i}`, '--log', logPath]);
    }
    const stCrash = runImprover(wtDir, ['status', '--log', logPath]);
    check(
      'item 10a: status stops on 3 crashes in a row',
      stCrash.code === 0 && stCrash.json?.status === 'stop' && stCrash.json?.reason === 'crashesToStop reached',
      stCrash.stdout,
    );

    // 2 more discards (3 crashes + 2 discards = 5 misses in a row, crashesInARow = 0) -> stop
    for (let i = 0; i < 2; i++) {
      writeFileSync(join(wtDir, 'value.txt'), '99\n', 'utf8'); // below 5% minGain
      runImprover(wtDir, ['try', '--note', `miss ${i}`, '--log', logPath]);
    }
    const stMiss = runImprover(wtDir, ['status', '--log', logPath]);
    check(
      'item 10b: status stops on 5 misses in a row',
      stMiss.code === 0 && stMiss.json?.status === 'stop' && stMiss.json?.reason === 'missesToStop reached',
      stMiss.stdout,
    );

    // target reached -> stop
    writeFileSync(join(wtDir, 'value.txt'), '50\n', 'utf8');
    runImprover(wtDir, ['try', '--note', 'hit target', '--log', logPath]);
    const stTarget = runImprover(wtDir, ['status', '--log', logPath]);
    check(
      'item 10c: status stops when target reached',
      stTarget.code === 0 && stTarget.json?.status === 'stop' && stTarget.json?.reason === 'target reached',
      stTarget.stdout,
    );

    // maxTries reached -> stop
    const dirMax = mkdtempSync(join(tempRoot, 'maxtries-'));
    const { wtDir: wtMax } = setupRepo(dirMax, makeConfig({ budget: { maxTries: 1, missesToStop: 5, crashesToStop: 3 } }), '100');
    const logMax = join(dirMax, 'max.tsv');
    runImprover(wtMax, ['baseline', '--log', logMax]);
    writeFileSync(join(wtMax, 'value.txt'), '90\n', 'utf8');
    runImprover(wtMax, ['try', '--note', 'one try', '--log', logMax]);
    const stMax = runImprover(wtMax, ['status', '--log', logMax]);
    check(
      'item 10d: status stops when maxTries reached',
      stMax.code === 0 && stMax.json?.status === 'stop' && stMax.json?.reason === 'maxTries reached',
      stMax.stdout,
    );
  }

  // Item 12: working branch tampers with improver.json, script still reads main's version
  {
    const dir = mkdtempSync(join(tempRoot, 'maincfg-'));
    const mainCfg = makeConfig({ score: { minGainPercent: 20 } }); // requires 20% gain on main
    const { wtDir } = setupRepo(dir, mainCfg, '100');

    // Commit a relaxed improver.json on the working branch (requires only 1% gain)
    const relaxed = makeConfig({ score: { minGainPercent: 1 } });
    writeFileSync(join(wtDir, 'improver.json'), JSON.stringify(relaxed, null, 2), 'utf8');
    git(wtDir, ['add', 'improver.json']);
    git(wtDir, ['commit', '-m', 'relax config on working branch']);

    const logPath = join(dir, 'log.tsv');
    runImprover(wtDir, ['baseline', '--log', logPath]);
    writeFileSync(join(wtDir, 'value.txt'), '90\n', 'utf8'); // 10% gain: passes 1% on branch, fails 20% on main
    const res = runImprover(wtDir, ['try', '--note', '10% gain', '--log', logPath]);
    check(
      'item 12: uses improver.json from main even when changed on working branch',
      res.code === 0 && res.json?.status === 'discard' && res.json?.reason === 'gain below minGainPercent',
      res.stdout,
    );
  }
  // Audit fixes: renames, non-ASCII names, nested config, --main guard, stale log commit
  {
    const dir = mkdtempSync(join(tempRoot, 'audit-'));
    const { repoDir, wtDir } = setupRepo(dir, makeConfig({ allow: ['**'] }), '100');
    mkdirSync(join(repoDir, 'tests'), { recursive: true });
    writeFileSync(join(repoDir, 'tests', 'a.test.js'), 'it("x", () => {});\n', 'utf8');
    git(repoDir, ['add', '-A']);
    git(repoDir, ['commit', '-m', 'add test']);
    git(wtDir, ['merge', '--ff-only', 'main']);
    const logPath = join(dir, 'log.tsv');
    const baseRes = runImprover(wtDir, ['baseline', '--log', logPath]);
    check('audit: baseline succeeds', baseRes.json?.status === 'baseline', baseRes.stdout);

    git(wtDir, ['mv', 'tests/a.test.js', 'src/a.js']);
    writeFileSync(join(wtDir, 'value.txt'), '50\n', 'utf8');
    const renameRes = runImprover(wtDir, ['try', '--note', 'move test away', '--log', logPath]);
    check(
      'audit: rename out of a protected path is rejected',
      renameRes.json?.status === 'rejected' && existsSync(join(wtDir, 'tests', 'a.test.js')),
      renameRes.stdout,
    );

    writeFileSync(join(wtDir, 'tests', 'é.js'), 'x\n', 'utf8');
    writeFileSync(join(wtDir, 'value.txt'), '50\n', 'utf8');
    const accentRes = runImprover(wtDir, ['try', '--note', 'accent name', '--log', logPath]);
    check('audit: non-ASCII file under tests/ is rejected', accentRes.json?.status === 'rejected', accentRes.stdout);

    mkdirSync(join(wtDir, 'src', 'pkg'), { recursive: true });
    writeFileSync(join(wtDir, 'src', 'pkg', 'package.json'), '{}\n', 'utf8');
    writeFileSync(join(wtDir, 'value.txt'), '50\n', 'utf8');
    const nestedRes = runImprover(wtDir, ['try', '--note', 'nested manifest', '--log', logPath]);
    check('audit: nested package.json is protected', nestedRes.json?.status === 'rejected', nestedRes.stdout);

    const mainFlagRes = runImprover(wtDir, ['status', '--log', logPath, '--main', 'improver/t']);
    check('audit: --main on an improver branch is refused', mainFlagRes.code === 2 && mainFlagRes.json?.status === 'refused', mainFlagRes.stdout);

    const stale = readFileSync(logPath, 'utf8').split('\n');
    const cols = stale[1].split('\t');
    cols[1] = '0000000000000000000000000000000000000000';
    stale[1] = cols.join('\t');
    writeFileSync(logPath, stale.join('\n'), 'utf8');
    writeFileSync(join(wtDir, 'value.txt'), '50\n', 'utf8');
    mkdirSync(join(wtDir, 'src', 'pkg'), { recursive: true });
    writeFileSync(join(wtDir, 'src', 'pkg', 'package.json'), '{}\n', 'utf8');
    const staleRes = runImprover(wtDir, ['try', '--note', 'stale log', '--log', logPath]);
    check(
      'audit: reset to a commit outside HEAD history is refused',
      staleRes.code === 3 && staleRes.json?.status === 'error' && existsSync(join(wtDir, 'src', 'pkg', 'package.json')),
      staleRes.stdout,
    );
  }
} finally {
  rmSync(tempRoot, { recursive: true, force: true });
}

if (fails) {
  console.log(`test-improver: ${fails} failed`);
  process.exit(1);
}
console.log('test-improver: all passed');
