#!/usr/bin/env node
// Tests for tools/validate-improver.mjs. Run: node tools/test-validate-improver.mjs
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateImprover } from './validate-improver.mjs';

const kit = join(dirname(fileURLToPath(import.meta.url)), '..');
const examplePath = join(kit, 'rules', 'improver.example.json');
const validatorPath = join(kit, 'tools', 'validate-improver.mjs');
const baseExample = () => JSON.parse(readFileSync(examplePath, 'utf8'));

let fails = 0;

function expect(name, mutate, wanted) {
  const data = baseExample();
  mutate(data);
  const errors = validateImprover(data);
  const wantedList = wanted === null ? [] : Array.isArray(wanted) ? wanted : [wanted];
  const ok = wanted === null
    ? errors.length === 0
    : wantedList.every((w) => errors.some((e) => e.includes(w)));
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  -> ${JSON.stringify(errors)}`}`);
  if (!ok) fails++;
}

function expectCli(name, filePath, expectedCode, expectedOut) {
  const res = spawnSync(process.execPath, [validatorPath, filePath], { encoding: 'utf8' });
  const ok = res.status === expectedCode && res.stdout.includes(expectedOut);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  -> code=${res.status} out=${JSON.stringify(res.stdout)}`}`);
  if (!ok) fails++;
}

expect('valid example passes', () => {}, null);

expect(
  'missing approved fails (spec item 13)',
  (d) => { delete d.approved; },
  'missing "approved"',
);

expect(
  'non-calendar approved date fails',
  (d) => { d.approved = '2026-02-30'; },
  'valid calendar date',
);

expect(
  'bad direction fails',
  (d) => { d.score.direction = 'sideways'; },
  'direction',
);

expect(
  'extra property fails',
  (d) => { d.extraField = true; },
  'unknown field "extraField"',
);

expect(
  'allow/protect overlap fails',
  (d) => {
    d.allow = ['src/**'];
    d.protect = ['src/**'];
  },
  'cannot appear in both',
);

const tempDir = mkdtempSync(join(tmpdir(), 'validate-improver-'));
try {
  expectCli('CLI passes on rules/improver.example.json', examplePath, 0, 'ok ');
  const badFile = join(tempDir, 'bad.json');
  const badObj = baseExample();
  delete badObj.approved;
  writeFileSync(badFile, JSON.stringify(badObj), 'utf8');
  expectCli('CLI exits 1 on invalid file', badFile, 1, 'approved');
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}

if (fails) {
  console.log(`test-validate-improver: ${fails} failed`);
  process.exit(1);
}
console.log('test-validate-improver: all passed');
