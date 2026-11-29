#!/usr/bin/env node
// Tests for tools/slop-scan.mjs. Run: node tools/test-slop-scan.mjs
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RULES, SUPPRESSIONS, scanDiff } from './slop-scan.mjs';

const kit = join(dirname(fileURLToPath(import.meta.url)), '..');
const scannerPath = join(kit, 'tools', 'slop-scan.mjs');

let fails = 0;

function expect(name, fn) {
  try {
    fn();
    console.log(`ok   ${name}`);
  } catch (err) {
    fails++;
    console.log(`FAIL ${name}  -> ${err.message}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function runCli(args, cwd = kit) {
  return spawnSync(process.execPath, [scannerPath, ...args], {
    cwd,
    encoding: 'utf8',
  });
}

function git(args, cwd) {
  const res = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (res.status !== 0) {
    throw new Error(`git ${args.join(' ')} failed: ${res.stderr || res.stdout}`);
  }
  return res.stdout;
}

// Sanity check on exports
expect('exports RULES array and SUPPRESSIONS list', () => {
  assert(Array.isArray(RULES) && RULES.length >= 10, 'RULES should be populated');
  assert(SUPPRESSIONS.includes('eslint-disable') && SUPPRESSIONS.includes('# noqa'), 'SUPPRESSIONS missing items');
});

// 1. Spec item 14: README.md stock word + a.test.js empty assert via scanDiff and CLI --diff
expect('spec 14: delve in README.md and expect(true).toBe(true) in a.test.js', () => {
  const diff = [
    'diff --git a/README.md b/README.md',
    'index 1111111..2222222 100644',
    '--- a/README.md',
    '+++ b/README.md',
    '@@ -1,0 +2,1 @@',
    '+We delve into it.',
    'diff --git a/a.test.js b/a.test.js',
    'index 1111111..2222222 100644',
    '--- a/a.test.js',
    '+++ b/a.test.js',
    '@@ -4,0 +5,1 @@',
    '+expect(true).toBe(true);',
    '',
  ].join('\n');

  const res = scanDiff(diff);
  assert(res.findings.length === 2, `expected 2 findings, got ${res.findings.length}`);
  const readmeFinding = res.findings.find((f) => f.file === 'README.md');
  const testFinding = res.findings.find((f) => f.file === 'a.test.js');
  assert(readmeFinding && readmeFinding.line === 2 && readmeFinding.level === 'fix' && readmeFinding.rule === 'stock-word', 'bad README finding');
  assert(testFinding && testFinding.line === 5 && testFinding.level === 'block' && testFinding.rule === 'empty-assert', 'bad test finding');
  assert(res.summary.block === 1 && res.summary.fix === 1, 'bad summary');

  const dir = mkdtempSync(join(tmpdir(), 'slop-diff-'));
  try {
    const diffPath = join(dir, 'pr.diff');
    writeFileSync(diffPath, diff, 'utf8');
    const cli = runCli(['--diff', diffPath]);
    assert(cli.status === 1, `expected exit 1, got ${cli.status}: ${cli.stderr}`);
    assert(cli.stdout.includes('README.md:2  fix  stock-word'), `missing README line in stdout: ${cli.stdout}`);
    assert(cli.stdout.includes('a.test.js:5  block  empty-assert'), `missing test line in stdout: ${cli.stdout}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// 2. Spec item 15: unchanged context lines are never reported
expect('spec 15: unchanged context lines are ignored', () => {
  const diff = [
    'diff --git a/README.md b/README.md',
    '--- a/README.md',
    '+++ b/README.md',
    '@@ -1,3 +1,4 @@',
    ' We delve into it.',
    '+Plain new line.',
    ' Robust context.',
    'diff --git a/a.test.js b/a.test.js',
    '--- a/a.test.js',
    '+++ b/a.test.js',
    '@@ -1,2 +1,3 @@',
    ' expect(true).toBe(true);',
    '+const x = 1;',
    '',
  ].join('\n');

  const res = scanDiff(diff);
  assert(res.findings.length === 0, `expected 0 findings, got ${JSON.stringify(res.findings)}`);
});

// 3. Spec item 16: slop-ignore with reason keeps on record; empty reason stays a finding
expect('spec 16: slop-ignore with reason vs empty reason', () => {
  const diff = [
    'diff --git a/src/api.ts b/src/api.ts',
    '--- a/src/api.ts',
    '+++ b/src/api.ts',
    '@@ -1,2 +1,6 @@',
    ' // slop-ignore: needed for legacy API',
    '+const a: any = 1;',
    '+const b: any = 2; // slop-ignore: third-party SDK type',
    '+// slop-ignore:',
    '+const c: any = 3;',
    '',
  ].join('\n');

  const res = scanDiff(diff);
  assert(res.kept.length === 2, `expected 2 kept, got ${res.kept.length}`);
  assert(res.kept[0].line === 2 && res.kept[0].reason === 'needed for legacy API', 'context-above ignore failed');
  assert(res.kept[1].line === 3 && res.kept[1].reason === 'third-party SDK type', 'same-line ignore failed');
  assert(res.findings.length === 1 && res.findings[0].line === 5 && res.findings[0].rule === 'ts-any', 'empty reason should stay a finding');
});

// 4. A suppression alone gives level fix and exit 0
expect('suppression alone gives level fix and exit 0', () => {
  const dir = mkdtempSync(join(tmpdir(), 'slop-sup-'));
  try {
    const diffPath = join(dir, 'sup.diff');
    writeFileSync(diffPath, [
      'diff --git a/src/app.js b/src/app.js',
      '--- a/src/app.js',
      '+++ b/src/app.js',
      '@@ -1,0 +1,1 @@',
      '+// eslint-disable-next-line no-unused-vars',
      '',
    ].join('\n'), 'utf8');

    const cli = runCli(['--diff', diffPath, '--json']);
    assert(cli.status === 0, `expected exit 0, got ${cli.status}`);
    const data = JSON.parse(cli.stdout);
    assert(data.findings.length === 1 && data.findings[0].level === 'fix' && data.findings[0].rule === 'suppression', 'bad suppression JSON');
    assert(data.summary.block === 0 && data.summary.fix === 1, 'bad suppression summary');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// 5. ease-in-out is not flagged; ease-in is
expect('ui: ease-in-out allowed, ease-in flagged', () => {
  const diff = [
    'diff --git a/src/styles.css b/src/styles.css',
    '--- a/src/styles.css',
    '+++ b/src/styles.css',
    '@@ -1,0 +1,2 @@',
    '+.good { transition: opacity 200ms ease-in-out; }',
    '+.bad { transition: opacity 200ms ease-in; }',
    '',
  ].join('\n');

  const res = scanDiff(diff);
  assert(res.findings.length === 1, `expected 1 finding, got ${res.findings.length}`);
  assert(res.findings[0].line === 2 && res.findings[0].rule === 'ui-ease-in', 'wrong ease-in finding');
});

// 6. --config disable, words, and allowWords work
expect('config disable, words, and allowWords work', () => {
  const dir = mkdtempSync(join(tmpdir(), 'slop-cfg-'));
  try {
    const diffPath = join(dir, 'doc.diff');
    const cfgPath = join(dir, '.slop.json');
    writeFileSync(diffPath, [
      'diff --git a/README.md b/README.md',
      '--- a/README.md',
      '+++ b/README.md',
      '@@ -1,0 +1,3 @@',
      '+We delve into synergy.',
      '+Let me know if you need help.',
      '+Foo — bar — baz — qux.',
      '',
    ].join('\n'), 'utf8');
    writeFileSync(cfgPath, JSON.stringify({
      disable: ['em-dash-overuse'],
      words: ['synergy'],
      allowWords: ['delve'],
    }), 'utf8');

    const cli = runCli(['--diff', diffPath, '--config', cfgPath, '--json']);
    assert(cli.status === 0, `expected exit 0, got ${cli.status}: ${cli.stderr}`);
    const data = JSON.parse(cli.stdout);
    const rules = data.findings.map((f) => f.rule);
    assert(rules.includes('stock-word'), 'expected custom word synergy to trigger stock-word');
    assert(rules.includes('chat-leftover'), 'expected chat-leftover');
    assert(!rules.includes('em-dash-overuse'), 'em-dash-overuse should be disabled');

    // Verify allowWords dropped 'delve' when synergy is not present
    const delveOnly = scanDiff([
      'diff --git a/README.md b/README.md',
      '--- a/README.md',
      '+++ b/README.md',
      '@@ -1,0 +1,1 @@',
      '+We delve into it.',
      '',
    ].join('\n'), { config: { allowWords: ['delve'] } });
    assert(delveOnly.findings.length === 0, 'allowWords should suppress delve');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// 7. Line numbers match the new file across deletions, context, and multiple hunks
expect('line numbers match the new file', () => {
  const diff = [
    'diff --git a/src/index.ts b/src/index.ts',
    '--- a/src/index.ts',
    '+++ b/src/index.ts',
    '@@ -3,4 +3,3 @@',
    ' const keep = 1;',
    '-const old1 = 1;',
    '-const old2 = 2;',
    '+const bad1: any = 1;',
    ' const tail = 2;',
    '@@ -12,0 +11,2 @@',
    '+const clean = true;',
    '+const bad2: any = 2;',
    '',
  ].join('\n');

  const res = scanDiff(diff);
  assert(res.findings.length === 2, `expected 2 findings, got ${res.findings.length}`);
  assert(res.findings[0].line === 4, `expected line 4, got ${res.findings[0].line}`);
  assert(res.findings[1].line === 12, `expected line 12, got ${res.findings[1].line}`);
});

// 8. Spawn CLI with --base main in a temporary git repository (committed + working tree)
expect('CLI --base main in temp git repo on feature branch', () => {
  const repo = mkdtempSync(join(tmpdir(), 'slop-git-'));
  try {
    git(['init', '-b', 'main'], repo);
    git(['config', 'user.name', 'test'], repo);
    git(['config', 'user.email', 'test@example.invalid'], repo);
    writeFileSync(join(repo, 'README.md'), '# App\n', 'utf8');
    writeFileSync(join(repo, 'app.js'), 'export const ok = 1;\n', 'utf8');
    git(['add', '.'], repo);
    git(['commit', '-m', 'init'], repo);

    git(['checkout', '-b', 'feat/test'], repo);
    writeFileSync(join(repo, 'README.md'), '# App\nWe leverage seamless tools.\n', 'utf8');
    git(['add', 'README.md'], repo);
    git(['commit', '-m', 'docs update'], repo);

    // Uncommitted working tree change with a block finding
    writeFileSync(join(repo, 'app.test.js'), 'it.skip("x", () => {});\n', 'utf8');
    git(['add', 'app.test.js'], repo);

    const cli = runCli(['--base', 'main', '--json'], repo);
    assert(cli.status === 1, `expected exit 1, got ${cli.status}: ${cli.stderr}`);
    const data = JSON.parse(cli.stdout);
    const readme = data.findings.find((f) => f.file === 'README.md');
    const test = data.findings.find((f) => f.file === 'app.test.js');
    assert(readme && readme.line === 2 && readme.rule === 'stock-word', `bad committed finding: ${cli.stdout}`);
    assert(test && test.line === 1 && test.rule === 'skipped-test' && test.level === 'block', `bad working finding: ${cli.stdout}`);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

// 9. Extra coverage: debug prints skip scripts/bin/tools, pytest skip reason, --message, exit 2
expect('debug print excludes scripts/bin/tools, pytest skip reason, --message, exit 2', () => {
  const diff = [
    'diff --git a/tools/cli.js b/tools/cli.js',
    '--- a/tools/cli.js',
    '+++ b/tools/cli.js',
    '@@ -1,0 +1,1 @@',
    '+console.log("ok in tools");',
    'diff --git a/src/lib.py b/src/lib.py',
    '--- a/src/lib.py',
    '+++ b/src/lib.py',
    '@@ -1,0 +1,1 @@',
    '+print("debug")',
    'diff --git a/tests/test_app.py b/tests/test_app.py',
    '--- a/tests/test_app.py',
    '+++ b/tests/test_app.py',
    '@@ -1,0 +1,4 @@',
    '+@pytest.mark.skip(reason="upstream bug")',
    '+def test_one(): pass',
    '+@pytest.mark.skip',
    '+def test_two(): pass',
    '',
  ].join('\n');

  const res = scanDiff(diff, { message: 'Great question! Ship 🚀', messageFile: 'COMMIT_EDITMSG' });
  const rules = res.findings.map((f) => `${f.file}:${f.line}:${f.rule}`);
  assert(!rules.some((r) => r.startsWith('tools/cli.js')), 'tools/ should skip debug-print');
  assert(rules.includes('src/lib.py:1:debug-print-py'), 'python print should be flagged');
  assert(!rules.includes('tests/test_app.py:1:skipped-test'), 'pytest skip with reason should pass');
  assert(rules.includes('tests/test_app.py:3:skipped-test'), 'pytest skip without reason should block');
  assert(rules.includes('COMMIT_EDITMSG:1:chat-leftover'), 'commit message chat leftover should flag');
  assert(rules.includes('COMMIT_EDITMSG:1:no-emoji'), 'commit message emoji should flag');

  const badCli = runCli(['--unknown-flag']);
  assert(badCli.status === 2, `expected exit 2 for bad flag, got ${badCli.status}`);
});

if (fails) {
  console.log(`test-slop-scan: ${fails} failed`);
  process.exit(1);
}
console.log('test-slop-scan: all passed');
