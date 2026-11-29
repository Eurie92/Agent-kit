#!/usr/bin/env node
// Tests for tools/check-markdown.mjs. Run: node tools/test-check-markdown.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const checker = join(here, 'check-markdown.mjs');

let fails = 0;

function runFixture(setupFn) {
  const root = mkdtempSync(join(tmpdir(), 'check-markdown-'));
  try {
    const targetFile = setupFn(root);
    try {
      const out = execFileSync(process.execPath, [checker, targetFile], { cwd: root, encoding: 'utf8' });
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

expect('ok file passes', () => {
  const r = runFixture((root) => {
    writeFileSync(join(root, 'target.md'), '# Target\n');
    const file = join(root, 'doc.md');
    writeFileSync(file, '# Title\n\nSee [target](target.md) and [web](https://example.com) and [sec](#title).\n\n```js\nconst x = 1;\n```\n');
    return file;
  });
  return r.code === 0 && r.out.startsWith('ok') ? '' : JSON.stringify(r);
});

expect('unclosed fence fails', () => {
  const r = runFixture((root) => {
    const file = join(root, 'unclosed.md');
    writeFileSync(file, '# Title\n\n```bash\necho hi\n');
    return file;
  });
  return r.code === 1 && r.out.includes('unclosed code fence') ? '' : JSON.stringify(r);
});

expect('4-backtick outer with 3-backtick inner passes', () => {
  const r = runFixture((root) => {
    const file = join(root, 'outer4.md');
    writeFileSync(file, '# Title\n\n````markdown\n```bash\necho hi\n```\n````\n');
    return file;
  });
  return r.code === 0 ? '' : JSON.stringify(r);
});

expect('3-backtick outer with 3-backtick inner fails as nested fence', () => {
  const r = runFixture((root) => {
    const file = join(root, 'nested3.md');
    writeFileSync(file, '# Title\n\n```markdown\n```bash\necho hi\n```\n');
    return file;
  });
  return r.code === 1 && r.out.includes('nested fence') && r.out.includes('use a longer outer fence')
    ? ''
    : JSON.stringify(r);
});

expect('tilde fences work and detect nesting', () => {
  const rOk = runFixture((root) => {
    const file = join(root, 'tilde-ok.md');
    writeFileSync(file, '~~~~markdown\n~~~bash\necho hi\n~~~\n~~~~\n');
    return file;
  });
  if (rOk.code !== 0) return `expected tilde-ok to pass: ${JSON.stringify(rOk)}`;

  const rFail = runFixture((root) => {
    const file = join(root, 'tilde-fail.md');
    writeFileSync(file, '~~~markdown\n~~~bash\necho hi\n~~~\n');
    return file;
  });
  return rFail.code === 1 && rFail.out.includes('nested fence') ? '' : JSON.stringify(rFail);
});

expect('indented 4-space line is not a fence', () => {
  const r = runFixture((root) => {
    const file = join(root, 'indent4.md');
    writeFileSync(file, '# Title\n\n    ```bash\n    echo hi\n\nStill normal text.\n');
    return file;
  });
  return r.code === 0 ? '' : JSON.stringify(r);
});

expect('link inside a fence is ignored', () => {
  const r = runFixture((root) => {
    const file = join(root, 'fence-link.md');
    writeFileSync(file, '```markdown\nSee [nope](does-not-exist.md)\n```\n');
    return file;
  });
  return r.code === 0 ? '' : JSON.stringify(r);
});

expect('link inside inline code is ignored', () => {
  const r = runFixture((root) => {
    const file = join(root, 'inline-code.md');
    writeFileSync(file, 'Use `[nope](does-not-exist.md)` or `` `[also](missing.md)` `` here.\n');
    return file;
  });
  return r.code === 0 ? '' : JSON.stringify(r);
});

expect('missing relative link fails', () => {
  const r = runFixture((root) => {
    const file = join(root, 'broken.md');
    writeFileSync(file, 'See [missing](no-such-file.md#section "Title").\n');
    return file;
  });
  return r.code === 1 && r.out.includes('links to missing no-such-file.md') ? '' : JSON.stringify(r);
});

expect('existing relative link with fragment and title passes', () => {
  const r = runFixture((root) => {
    mkdirSync(join(root, 'sub'));
    writeFileSync(join(root, 'sub', 'guide.md'), '# Guide\n');
    const file = join(root, 'ok-link.md');
    writeFileSync(file, 'See [guide](sub/guide.md#intro "Guide Title") and [mail](mailto:a@b.c).\n');
    return file;
  });
  return r.code === 0 ? '' : JSON.stringify(r);
});

expect('CRLF file passes', () => {
  const r = runFixture((root) => {
    writeFileSync(join(root, 'other.md'), '# Other\r\n');
    const file = join(root, 'crlf.md');
    writeFileSync(file, '# Title\r\n\r\nSee [other](other.md).\r\n\r\n```sh\r\necho ok\r\n```\r\n');
    return file;
  });
  return r.code === 0 ? '' : JSON.stringify(r);
});

if (fails) {
  console.log(`test-check-markdown: ${fails} failed`);
  process.exit(1);
}
console.log('test-check-markdown: all passed');
