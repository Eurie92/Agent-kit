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

function writeValidStarter(root, id, opts = {}) {
  const dir = join(root, 'templates', 'bots', 'starters', id);
  mkdirSync(dir, { recursive: true });
  if (!opts.skipSoul) writeFileSync(join(dir, 'SOUL.md'), opts.soulMd ?? `# ${id}\n`);
  if (!opts.skipTask) {
    const taskContent = opts.taskContent ?? (
      `# ${id}\r\n\r\n## Loader prompt\r\n\`\`\`text\r\nRun me.\r\n\`\`\`\r\n\r\n08:30\r\n\r\n## Test and stop\r\nStop me.\r\n`
    );
    writeFileSync(join(dir, 'TASK.md'), taskContent);
  }
  if (!opts.skipJson) {
    const schedules = opts.schedules ?? [
      { title: 'Morning run', prompt: 'Do work', schedule: { type: 'fixed_time', timeOfDay: '08:30' } },
    ];
    const tpl = { id: `kit-${id}`, schedules };
    if (opts.soul !== null) tpl.soul = opts.soul ?? opts.soulMd ?? `# ${id}\n`;
    writeFileSync(join(dir, 'template.json'), JSON.stringify(tpl, null, 2));
  }
}

function writeBotsSkill(root, ids) {
  const dir = join(root, 'skills', 'bots');
  mkdirSync(dir, { recursive: true });
  const rows = ids.map((id) => `| \`${id}\` | Report | Job | 08:30 | bulk |`).join('\n');
  writeFileSync(
    join(dir, 'SKILL.md'),
    `# Bots\n\n## Starters\n\n| Starter | Level | Job | Default trigger | Routing role |\n|---|---|---|---|---|\n${rows}\n`,
  );
}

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

expect('valid starter and briefs pass', () => {
  const r = runRoot((root) => {
    writeValidStarter(root, 'alpha');
    writeBotsSkill(root, ['alpha']);
  });
  return r.code === 0 && r.out.includes('ok   templates (1 starter(s), 1 brief(s))') ? '' : JSON.stringify(r);
});

expect('missing templates/briefs fails', () => {
  const r = runRoot((root) => {
    writeValidStarter(root, 'alpha');
    writeBotsSkill(root, ['alpha']);
  }, { briefs: false });
  return r.code === 1 && r.out.includes('templates/briefs: directory not found') ? '' : JSON.stringify(r);
});

expect('template.json without soul fails', () => {
  const r = runRoot((root) => {
    writeValidStarter(root, 'alpha', { soul: null });
    writeBotsSkill(root, ['alpha']);
  });
  return r.code === 1 && r.out.includes('template.json has no "soul" string') ? '' : JSON.stringify(r);
});

expect('heading inside a code fence does not count', () => {
  const r = runRoot((root) => {
    writeValidStarter(root, 'alpha', {
      taskContent: '# alpha\n```text\nRun me.\n```\n08:30\n```md\n## Test and stop\n```\n',
    });
    writeBotsSkill(root, ['alpha']);
  });
  return r.code === 1 && r.out.includes('missing heading "## Test and stop"') ? '' : JSON.stringify(r);
});

expect('schedule token must match as a whole token', () => {
  const r = runRoot((root) => {
    writeValidStarter(root, 'alpha', {
      taskContent: '# alpha\n```text\nRun me.\n```\n108:30 and 08:305\n## Test and stop\nBye\n',
    });
    writeBotsSkill(root, ['alpha']);
  });
  return r.code === 1 && r.out.includes('(08:30) not found in TASK.md') ? '' : JSON.stringify(r);
});

expect('starter missing SOUL.md fails', () => {
  const r = runRoot((root) => {
    writeValidStarter(root, 'alpha', { skipSoul: true });
    writeBotsSkill(root, ['alpha']);
  });
  return r.code === 1 && r.out.includes('starters/alpha: missing SOUL.md') ? '' : JSON.stringify(r);
});

expect('starter TASK.md missing required headings fails', () => {
  const r = runRoot((root) => {
    writeValidStarter(root, 'alpha', { taskContent: '# alpha\n\n08:30\n' });
    writeBotsSkill(root, ['alpha']);
  });
  return r.code === 1 &&
    r.out.includes('has no loader prompt') &&
    r.out.includes('missing heading "## Test and stop"')
    ? ''
    : JSON.stringify(r);
});

expect('fixed_time schedule missing from TASK.md fails', () => {
  const r = runRoot((root) => {
    writeValidStarter(root, 'alpha', {
      taskContent: '# alpha\n## Loader prompt\n```text\n```\nHi\n## Test and stop\nBye\n',
      schedules: [{ title: 'Morning run', prompt: 'Do', schedule: { type: 'fixed_time', timeOfDay: '08:30' } }],
    });
    writeBotsSkill(root, ['alpha']);
  });
  return r.code === 1 && r.out.includes('starters/alpha: template.json schedule Morning run (08:30) not found in TASK.md')
    ? ''
    : JSON.stringify(r);
});

expect('interval schedule missing from TASK.md fails, present passes', () => {
  const rFail = runRoot((root) => {
    writeValidStarter(root, 'alpha', {
      taskContent: '# alpha\n## Loader prompt\n```text\n```\nHi\n## Test and stop\nBye\n',
      schedules: [{ title: 'Poll', prompt: 'Do', schedule: { type: 'interval', everyMs: 1800000 } }],
    });
    writeBotsSkill(root, ['alpha']);
  });
  if (rFail.code !== 1 || !rFail.out.includes('Poll (1800000) not found in TASK.md')) return JSON.stringify(rFail);

  const rOk = runRoot((root) => {
    writeValidStarter(root, 'alpha', {
      taskContent: '# alpha\n## Loader prompt\n```text\n```\n1800000\n## Test and stop\nBye\n',
      schedules: [{ title: 'Poll', prompt: 'Do', schedule: { type: 'interval', everyMs: 1800000 } }],
    });
    writeBotsSkill(root, ['alpha']);
  });
  return rOk.code === 0 ? '' : JSON.stringify(rOk);
});

expect('other schedule type requires type name in TASK.md', () => {
  const rFail = runRoot((root) => {
    writeValidStarter(root, 'alpha', {
      taskContent: '# alpha\n## Loader prompt\n```text\n```\nHi\n## Test and stop\nBye\n',
      schedules: [{ title: 'Once', prompt: 'Do', schedule: { type: 'once', runAt: '2026-12-01T09:00:00Z' } }],
    });
    writeBotsSkill(root, ['alpha']);
  });
  if (rFail.code !== 1 || !rFail.out.includes('Once (once) not found in TASK.md')) return JSON.stringify(rFail);

  const rOk = runRoot((root) => {
    writeValidStarter(root, 'alpha', {
      taskContent: '# alpha\n## Loader prompt\n```text\n```\nonce\n## Test and stop\nBye\n',
      schedules: [{ title: 'Once', prompt: 'Do', schedule: { type: 'once', runAt: '2026-12-01T09:00:00Z' } }],
    });
    writeBotsSkill(root, ['alpha']);
  });
  return rOk.code === 0 ? '' : JSON.stringify(rOk);
});

expect('starter folder missing from skills/bots/SKILL.md fails', () => {
  const r = runRoot((root) => {
    writeValidStarter(root, 'alpha');
    writeBotsSkill(root, []);
  });
  return r.code === 1 && r.out.includes('missing from "## Starters" table') ? '' : JSON.stringify(r);
});

expect('extra row in skills/bots/SKILL.md without folder fails', () => {
  const r = runRoot((root) => {
    writeValidStarter(root, 'alpha');
    writeBotsSkill(root, ['alpha', 'ghost']);
  });
  return r.code === 1 && r.out.includes('row `ghost` has no folder') ? '' : JSON.stringify(r);
});

expect('valid briefs pass', () => {
  const r = runRoot((root) => {
    writeValidStarter(root, 'alpha');
    writeBotsSkill(root, ['alpha']);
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
    writeValidStarter(root, 'alpha');
    writeBotsSkill(root, ['alpha']);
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
    writeValidStarter(root, 'alpha');
    writeBotsSkill(root, ['alpha']);
    writeBriefs(root, {}, '# Briefs\n\n- [Missing](missing.md)\n');
  });
  return r.code === 1 && r.out.includes('README.md links to missing missing.md') ? '' : JSON.stringify(r);
});

expect('brief card missing required heading fails', () => {
  const r = runRoot((root) => {
    writeValidStarter(root, 'alpha');
    writeBotsSkill(root, ['alpha']);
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

const SOUL_MD = '# alpha\n\n## Who I work for\n<owner>\n\n## Rules\n- Write to <path>.\n';

expect('template soul in sync with SOUL.md passes', () => {
  const r = runRoot((root) => {
    writeValidStarter(root, 'alpha', { soulMd: SOUL_MD, soul: '# alpha\n\n## Rules\n- Write to [path].\n' });
    writeBotsSkill(root, ['alpha']);
  });
  return r.code === 0 ? '' : JSON.stringify(r);
});

expect('template soul out of sync with SOUL.md fails', () => {
  const r = runRoot((root) => {
    writeValidStarter(root, 'alpha', { soulMd: SOUL_MD, soul: '# alpha\n\n## Rules\n- Old text.\n' });
    writeBotsSkill(root, ['alpha']);
  });
  return r.code === 1 && r.out.includes('soul is out of sync') ? '' : JSON.stringify(r);
});

if (fails) {
  console.log(`test-check-templates: ${fails} failed`);
  process.exit(1);
}
console.log('test-check-templates: all passed');
