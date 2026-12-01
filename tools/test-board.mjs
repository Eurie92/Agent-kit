#!/usr/bin/env node
// Tests for tools/board.mjs. Run: node tools/test-board.mjs
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  openTasks,
  postMessage,
  projectSlug,
  readBoard,
  validateMessage,
} from './board.mjs';

const kit = join(dirname(fileURLToPath(import.meta.url)), '..');
const boardScript = join(kit, 'tools', 'board.mjs');

let fails = 0;

function check(name, fn) {
  try {
    fn();
    console.log(`ok   ${name}`);
  } catch (err) {
    fails++;
    console.log(`FAIL ${name}  -> ${err?.message ?? String(err)}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function assertThrows(fn, msg) {
  let threw = false;
  try {
    fn();
  } catch {
    threw = true;
  }
  if (!threw) throw new Error(msg);
}

const tempRoot = mkdtempSync(join(tmpdir(), 'agent-kit-board-'));

try {
  // 1. empty board: manager posts status mentioning fixer with task_id T1 -> open for fixer lists T1
  check('1. manager assigns T1 to fixer on empty board', () => {
    const dir = join(tempRoot, 't1');
    const file = join(dir, 'demo.jsonl');
    assert(openTasks(readBoard(file), 'fixer').length === 0, 'expected empty open list initially');
    const posted = postMessage({
      boardDir: dir,
      project: 'demo',
      from: 'manager',
      type: 'status',
      mentions: ['fixer'],
      task_id: 'T1',
      body: 'Fix the login bug',
    });
    assert(/^\d+-[0-9a-f]{6}$/.test(posted.id), `unexpected id format: ${posted.id}`);
    assert(posted.reply_to === null, 'reply_to should default to null');
    const tasks = openTasks(readBoard(file), 'fixer');
    assert(tasks.length === 1, `expected 1 open task, got ${tasks.length}`);
    assert(tasks[0].task_id === 'T1', 'wrong task_id');
    assert(tasks[0].from === 'manager', 'wrong from');
    assert(tasks[0].body === 'Fix the login bug', 'wrong body');
    assert(tasks[0].claimed === false, 'expected claimed=false');
  });

  // 2. fixer posts done with task_id T1 -> open for fixer is empty
  check('2. fixer posts done for T1 -> open for fixer is empty', () => {
    const dir = join(tempRoot, 't1');
    const file = join(dir, 'demo.jsonl');
    postMessage({
      boardDir: dir,
      project: 'demo',
      from: 'fixer',
      type: 'done',
      task_id: 'T1',
      body: 'Fixed and tested',
    });
    const tasks = openTasks(readBoard(file), 'fixer');
    assert(tasks.length === 0, `expected 0 open tasks, got ${tasks.length}`);
  });

  // 3. bad type, empty body, body of 4001 chars, bad bot name -> refused and file unchanged (or absent)
  check('3. invalid messages refused without creating or modifying board file', () => {
    const absentDir = join(tempRoot, 't3-absent');
    const absentFile = join(absentDir, 'proj.jsonl');

    const badCases = [
      { from: 'manager', type: 'invalid-type', mentions: [], body: 'hi' },
      { from: 'manager', type: 'status', mentions: [], body: '   \n\t  ' },
      { from: 'manager', type: 'status', mentions: [], body: 'x'.repeat(4001) },
      { from: 'BadBot', type: 'status', mentions: [], body: 'hi' },
      { from: 'manager', type: 'status', mentions: ['Bad_Mention'], body: 'hi' },
      { from: 'manager', type: 'status', mentions: [], task_id: 'bad id!', body: 'hi' },
    ];

    for (const c of badCases) {
      assertThrows(() => postMessage({ boardDir: absentDir, project: 'proj', ...c }), `should reject ${JSON.stringify(c)}`);
      assert(!existsSync(absentFile), 'board file should remain absent after invalid post');
    }

    const existingDir = join(tempRoot, 't3-existing');
    postMessage({
      boardDir: existingDir,
      project: 'proj',
      from: 'owner',
      type: 'system',
      body: 'initial',
    });
    const existingFile = join(existingDir, 'proj.jsonl');
    const beforeBytes = readFileSync(existingFile);

    for (const c of badCases) {
      assertThrows(() => postMessage({ boardDir: existingDir, project: 'proj', ...c }), `should reject ${JSON.stringify(c)}`);
      const afterBytes = readFileSync(existingFile);
      assert(Buffer.compare(beforeBytes, afterBytes) === 0, 'board file bytes changed on rejected post');
    }

    assert(validateMessage({ from: 'manager', type: 'status', mentions: ['fixer'], task_id: 'T1', reply_to: null, body: 'ok' }).length === 0, 'valid message should have 0 errors');
  });

  // 4. same task_id T2 assigned twice -> open shows T2 once (keeps first assignment)
  check('4. duplicate task_id T2 assignment deduplicated keeping first', () => {
    const dir = join(tempRoot, 't4');
    postMessage({
      boardDir: dir,
      project: 'dup',
      from: 'manager',
      type: 'status',
      mentions: ['fixer'],
      task_id: 'T2',
      body: 'first assignment',
    });
    postMessage({
      boardDir: dir,
      project: 'dup',
      from: 'owner',
      type: 'status',
      mentions: ['fixer'],
      task_id: 'T2',
      body: 'second assignment',
    });
    const tasks = openTasks(readBoard(join(dir, 'dup.jsonl')), 'fixer');
    assert(tasks.length === 1, `expected 1 task, got ${tasks.length}`);
    assert(tasks[0].from === 'manager', 'should keep first assignment from');
    assert(tasks[0].body === 'first assignment', 'should keep first assignment body');
  });

  // 5. assignment from a bot other than manager/owner is not a task
  check('5. status from non-manager/owner bot is not an assignment', () => {
    const dir = join(tempRoot, 't5');
    postMessage({
      boardDir: dir,
      project: 'roles',
      from: 'reviewer',
      type: 'status',
      mentions: ['fixer'],
      task_id: 'T9',
      body: 'not an assignment',
    });
    const tasks = openTasks(readBoard(join(dir, 'roles.jsonl')), 'fixer');
    assert(tasks.length === 0, `expected 0 tasks, got ${tasks.length}`);
  });

  // 6. claimed flag true after fixer posts status with T3
  check('6. claimed flag becomes true after fixer posts status for T3', () => {
    const dir = join(tempRoot, 't6');
    const file = join(dir, 'claim.jsonl');
    postMessage({
      boardDir: dir,
      project: 'claim',
      from: 'owner',
      type: 'status',
      mentions: ['fixer'],
      task_id: 'T3',
      body: 'investigate T3',
    });
    let tasks = openTasks(readBoard(file), 'fixer');
    assert(tasks.length === 1 && tasks[0].claimed === false, 'expected claimed=false before fixer status');

    postMessage({
      boardDir: dir,
      project: 'claim',
      from: 'fixer',
      type: 'status',
      task_id: 'T3',
      body: 'working on T3',
    });
    tasks = openTasks(readBoard(file), 'fixer');
    assert(tasks.length === 1 && tasks[0].claimed === true, 'expected claimed=true after fixer status');
  });

  // 7. garbage line in the file is skipped, valid lines still read
  check('7. garbage line skipped with stderr warning, valid lines read', () => {
    const dir = join(tempRoot, 't7');
    postMessage({ boardDir: dir, project: 'corrupt', from: 'manager', type: 'status', mentions: ['fixer'], task_id: 'T4', body: 'valid 1' });
    const file = join(dir, 'corrupt.jsonl');
    writeFileSync(file, `${readFileSync(file, 'utf8')}{not valid json\n`, 'utf8');
    postMessage({ boardDir: dir, project: 'corrupt', from: 'fixer', type: 'question', task_id: 'T4', body: 'valid 2' });

    const warnings = [];
    const origWrite = process.stderr.write.bind(process.stderr);
    process.stderr.write = (chunk, ...rest) => {
      warnings.push(String(chunk));
      return true;
    };
    let msgs;
    try {
      msgs = readBoard(file);
    } finally {
      process.stderr.write = origWrite;
    }

    assert(msgs.length === 2, `expected 2 valid messages, got ${msgs.length}`);
    assert(msgs[0].body === 'valid 1' && msgs[1].body === 'valid 2', 'wrong valid message bodies');
    assert(warnings.some((w) => w.includes('warn: line 2 skipped')), `expected line 2 warning, got ${JSON.stringify(warnings)}`);
  });

  // 8. projectSlug path normalization
  check('8. projectSlug normalizes Windows and tilde paths', () => {
    assert(projectSlug('C:\\Users\\x\\My App') === 'my-app', `got ${projectSlug('C:\\Users\\x\\My App')}`);
    assert(projectSlug('~/Desktop/gcash') === 'gcash', `got ${projectSlug('~/Desktop/gcash')}`);
    assert(projectSlug('agent-kit') === 'agent-kit', 'plain slug failed');
    assertThrows(() => projectSlug('Bad Slug!'), 'invalid plain slug should throw');
  });

  // 9. CLI smoke: spawn post then open via spawnSync with --board-dir
  check('9. CLI smoke test via spawnSync', () => {
    const dir = join(tempRoot, 't9-cli');
    const bodyFile = join(tempRoot, 't9-body.txt');
    writeFileSync(bodyFile, 'Handle CLI task via @file', 'utf8');

    const missingOpen = spawnSync(
      process.execPath,
      [boardScript, 'open', '--project', 'my-proj', '--for', 'fixer', '--board-dir', dir],
      { encoding: 'utf8' },
    );
    assert(missingOpen.status === 0, `expected exit 0 on missing board, got ${missingOpen.status}: ${missingOpen.stderr}`);
    assert(JSON.parse(missingOpen.stdout).length === 0, 'expected [] on missing board');

    const postRes = spawnSync(
      process.execPath,
      [
        boardScript,
        'post',
        '--project', 'my-proj',
        '--from', 'manager',
        '--type', 'status',
        '--mentions', 'fixer',
        '--task-id', 'T10',
        '--body', `@${bodyFile}`,
        '--board-dir', dir,
      ],
      { encoding: 'utf8' },
    );
    assert(postRes.status === 0, `post failed (${postRes.status}): ${postRes.stderr}`);
    const posted = JSON.parse(postRes.stdout);
    assert(posted.task_id === 'T10' && posted.body === 'Handle CLI task via @file', 'unexpected post stdout');

    const openRes = spawnSync(
      process.execPath,
      [boardScript, 'open', '--project', 'my-proj', '--for', 'fixer', '--board-dir', dir],
      { encoding: 'utf8' },
    );
    assert(openRes.status === 0, `open failed (${openRes.status}): ${openRes.stderr}`);
    const openList = JSON.parse(openRes.stdout);
    assert(openList.length === 1 && openList[0].task_id === 'T10', `unexpected open output: ${openRes.stdout}`);

    const tailRes = spawnSync(
      process.execPath,
      [boardScript, 'tail', '--project', 'my-proj', '-n', '5', '--board-dir', dir],
      { encoding: 'utf8' },
    );
    assert(tailRes.status === 0, `tail failed (${tailRes.status}): ${tailRes.stderr}`);
    const tailLines = tailRes.stdout.trim().split(/\r?\n/).map((l) => JSON.parse(l));
    assert(tailLines.length === 1 && tailLines[0].task_id === 'T10', 'unexpected tail output');

    const badPost = spawnSync(
      process.execPath,
      [boardScript, 'post', '--project', 'my-proj', '--from', 'manager', '--type', 'bogus', '--body', 'x', '--board-dir', dir],
      { encoding: 'utf8' },
    );
    assert(badPost.status === 1 && badPost.stderr.startsWith('ERROR:'), `expected ERROR on stderr, got ${badPost.stderr}`);

    const badCmd = spawnSync(
      process.execPath,
      [boardScript, 'bogus'],
      { encoding: 'utf8' },
    );
    assert(badCmd.status === 1 && badCmd.stderr.includes('Usage:'), `expected usage on stderr, got ${badCmd.stderr}`);
  });
} finally {
  rmSync(tempRoot, { recursive: true, force: true });
}

if (fails) {
  console.log(`test-board: ${fails} failed`);
  process.exit(1);
}
console.log('test-board: all passed');
