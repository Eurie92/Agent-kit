#!/usr/bin/env node
// Tests for tools/check-templates.mjs. Run: node tools/test-check-templates.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const checker = join(here, 'check-templates.mjs');

let fails = 0;

function writeBriefs(root, cards, readmeContent) {
  const dir = join(root, 'templates', 'briefs');
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'README.md'), readmeContent);
  for (const [name, content] of Object.entries(cards)) {
    writeFileSync(join(dir, name), content);
  }
}

const OK_CARD = '# Card\n## Goal\n## Scope\n## Rules\n## Checks\n## Return\n';

function runRoot(setupFn, { briefs = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'check-templates-'));
  try {
    if (briefs) writeBriefs(root, { 'card.md': OK_CARD }, '# Briefs\n\n- [Card](card.md)\n');
    setupFn(root);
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

expect('valid briefs pass with defaults', () => {
  const r = runRoot(() => {});
  return r.code === 0 && r.out.includes('ok   templates (1 brief(s))') ? '' : JSON.stringify(r);
});

expect('missing templates/briefs fails', () => {
  const r = runRoot((root) => {
  }, { briefs: false });
  return r.code === 1 && r.out.includes('templates/briefs: directory not found') ? '' : JSON.stringify(r);
});

expect('valid briefs pass', () => {
  const r = runRoot((root) => {
    writeBriefs(
      root,
      {
        'feature.md': '# Feature\r\n## Goal\r\nG\r\n## Scope\r\nS\r\n## Rules\r\nR\r\n## Checks\r\nC\r\n## Return\r\nRet\r\n',
      },
      '# Briefs\r\n\r\n- [Feature](feature.md)\r\n',
    );
  });
  return r.code === 0 && r.out.includes('1 brief(s)') ? '' : JSON.stringify(r);
});

expect('brief not linked from README fails', () => {
  const r = runRoot((root) => {
    writeBriefs(
      root,
      {
        'orphan.md': '# Orphan\n## Goal\n## Scope\n## Rules\n## Checks\n## Return\n',
      },
      '# Briefs\n',
    );
  });
  return r.code === 1 && r.out.includes('orphan.md: not linked from templates/briefs/README.md') ? '' : JSON.stringify(r);
});

expect('briefs README linking to missing .md fails', () => {
  const r = runRoot((root) => {
    writeBriefs(root, {}, '# Briefs\n\n- [Missing](missing.md)\n');
  });
  return r.code === 1 && r.out.includes('README.md links to missing missing.md') ? '' : JSON.stringify(r);
});

expect('brief card missing required heading fails', () => {
  const r = runRoot((root) => {
    writeBriefs(
      root,
      {
        'bug.md': '# Bug\n## Goal\n## Scope\n## Rules\n## Checks\n',
      },
      '# Briefs\n\n- [Bug](bug.md)\n',
    );
  });
  return r.code === 1 && r.out.includes('bug.md: missing heading "## Return"') ? '' : JSON.stringify(r);
});

expect('heading inside a code fence does not count', () => {
  const r = runRoot((root) => {
    writeBriefs(root, { 'x.md': '# X\n## Goal\n## Scope\n## Rules\n## Checks\n```md\n## Return\n```\n' }, '# Briefs\n\n- [X](x.md)\n');
  });
  return r.code === 1 && r.out.includes('x.md: missing heading "## Return"') ? '' : JSON.stringify(r);
});

if (fails) {
  console.log(`test-check-templates: ${fails} failed`);
  process.exit(1);
}
console.log('test-check-templates: all passed');
