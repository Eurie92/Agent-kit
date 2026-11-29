#!/usr/bin/env node
// Tests for tools/check-frontmatter.mjs. Run: node tools/test-check-frontmatter.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const checker = join(here, 'check-frontmatter.mjs');

let fails = 0;

function runSkill(folderName, content) {
  const root = mkdtempSync(join(tmpdir(), 'check-frontmatter-'));
  try {
    const skillDir = join(root, folderName);
    mkdirSync(skillDir, { recursive: true });
    writeFileSync(join(skillDir, 'SKILL.md'), content);
    try {
      const out = execFileSync(process.execPath, [checker, root], { encoding: 'utf8' });
      return { code: 0, out };
    } catch (e) {
      return { code: e.status ?? 1, out: `${e.stdout ?? ''}${e.stderr ?? ''}` };
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function expect(name, fn) {
  const err = fn();
  console.log(`${err ? 'FAIL' : 'ok  '} ${name}${err ? `  -> ${err}` : ''}`);
  if (err) fails++;
}

expect('good frontmatter passes', () => {
  const r = runSkill('my-skill', '---\nname: my-skill\ndescription: A valid skill description with enough characters.\n---\n\n# Body\n');
  return r.code === 0 && r.out.startsWith('ok') ? '' : JSON.stringify(r);
});

expect('missing closing --- fails', () => {
  const r = runSkill('my-skill', '---\nname: my-skill\ndescription: A valid skill description with enough characters.\n\n# Body\n');
  return r.code === 1 && r.out.includes('missing closing "---"') ? '' : JSON.stringify(r);
});

expect('empty quoted description "" fails', () => {
  const r = runSkill('my-skill', '---\nname: my-skill\ndescription: ""\n---\n');
  return r.code === 1 && r.out.includes('description') ? '' : JSON.stringify(r);
});

expect('duplicate key fails', () => {
  const r = runSkill('my-skill', '---\nname: my-skill\nname: my-skill\ndescription: A valid skill description with enough characters.\n---\n');
  return r.code === 1 && r.out.includes('duplicate frontmatter key "name"') ? '' : JSON.stringify(r);
});

expect('name mismatch fails', () => {
  const r = runSkill('my-skill', '---\nname: other-skill\ndescription: A valid skill description with enough characters.\n---\n');
  return r.code === 1 && r.out.includes('must equal folder name') ? '' : JSON.stringify(r);
});

expect('uppercase name fails', () => {
  const r = runSkill('MySkill', '---\nname: MySkill\ndescription: A valid skill description with enough characters.\n---\n');
  return r.code === 1 && r.out.includes('lowercase letters, digits, and hyphens') ? '' : JSON.stringify(r);
});

expect('folded description good passes', () => {
  const r = runSkill(
    'folded-skill',
    '---\nname: folded-skill\ndescription: >\n  First line of a folded description\n  that continues cleanly.\n---\n\n# Body\n',
  );
  return r.code === 0 ? '' : JSON.stringify(r);
});

expect('CRLF good passes', () => {
  const r = runSkill('crlf-skill', '---\r\nname: crlf-skill\r\ndescription: A valid skill description with CRLF line endings.\r\n---\r\n\r\n# Body\r\n');
  return r.code === 0 ? '' : JSON.stringify(r);
});

expect('1025-char description fails', () => {
  const longDesc = 'a'.repeat(1025);
  const r = runSkill('long-skill', `---\nname: long-skill\ndescription: ${longDesc}\n---\n`);
  return r.code === 1 && r.out.includes('at most 1024 characters') ? '' : JSON.stringify(r);
});

const DESC = 'A valid skill description with enough characters.';
const malformed = [
  ['key without space after colon fails', `name:my-skill\ndescription: ${DESC}`, 'invalid frontmatter line'],
  ['unbalanced double quote fails', `name: my-skill\ndescription: "${DESC}`, 'unbalanced quote'],
  ['unbalanced single quote fails', `name: my-skill\ndescription: '${DESC}`, 'unbalanced quote'],
  ['unescaped inner double quote fails', `name: my-skill\ndescription: "Use "this" one. ${DESC}"`, 'unescaped double quote'],
  ['flow sequence value fails', `name: my-skill\ndescription: [${DESC}]`, 'flow sequence or mapping'],
  ['flow mapping value fails', `name: my-skill\ndescription: {a: b}`, 'flow sequence or mapping'],
  ['unquoted colon-space in value fails', `name: my-skill\ndescription: Use it when: ${DESC}`, 'unquoted ": "'],
];
for (const [title, fm, needle] of malformed) {
  expect(title, () => {
    const r = runSkill('my-skill', `---\n${fm}\n---\n`);
    return r.code === 1 && r.out.includes(needle) ? '' : JSON.stringify(r);
  });
}

expect('quoted value with colon-space and escaped quote passes', () => {
  const r = runSkill('my-skill', `---\nname: my-skill\ndescription: "Use it when: the user says \\"go\\". ${DESC}"\n---\n`);
  return r.code === 0 ? '' : JSON.stringify(r);
});

for (const bad of ['-my-skill', 'my-skill-', 'my--skill']) {
  expect(`name "${bad}" with bad hyphens fails`, () => {
    const r = runSkill(bad, `---\nname: ${bad}\ndescription: ${DESC}\n---\n`);
    return r.code === 1 && r.out.includes('lowercase letters, digits, and hyphens') ? '' : JSON.stringify(r);
  });
}

if (fails) {
  console.log(`test-check-frontmatter: ${fails} failed`);
  process.exit(1);
}
console.log('test-check-frontmatter: all passed');
