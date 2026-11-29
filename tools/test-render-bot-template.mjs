#!/usr/bin/env node
// Tests for tools/render-bot-template.mjs. Run: node tools/test-render-bot-template.mjs
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderAllStarters, renderBotTemplate } from './render-bot-template.mjs';

const kit = join(dirname(fileURLToPath(import.meta.url)), '..');
const loadStarter = (name) => JSON.parse(readFileSync(join(kit, 'templates', 'bots', 'starters', name, 'template.json'), 'utf8'));

let fails = 0;
function check(name, cond, detail = '') {
  if (cond) {
    console.log(`ok   ${name}`);
  } else {
    fails++;
    console.log(`FAIL ${name}${detail ? ` -> ${detail}` : ''}`);
  }
}

// 1. bots-core.md always appended; dod.md only for reviewer, tester, shipper, fixer
{
  const saver = renderBotTemplate(loadStarter('saver'), {
    starterName: 'saver',
    botsCoreText: 'CORE_TEXT',
    dodText: 'DOD_TEXT',
  });
  check('saver gets bots-core', saver.agents.includes('CORE_TEXT'));
  check('saver skips dod', !saver.agents.includes('DOD_TEXT'));

  for (const name of ['reviewer', 'shipper']) {
    const rendered = renderBotTemplate(loadStarter(name), {
      starterName: name,
      botsCoreText: 'CORE_TEXT',
      dodText: 'DOD_TEXT',
    });
    check(`${name} gets bots-core and dod`, rendered.agents.includes('CORE_TEXT') && rendered.agents.includes('DOD_TEXT'));
  }

  for (const name of ['tester', 'fixer']) {
    const fake = { ...loadStarter('saver'), id: `kit-${name}`, name };
    const rendered = renderBotTemplate(fake, {
      starterName: name,
      botsCoreText: 'CORE_TEXT',
      dodText: 'DOD_TEXT',
    });
    check(`${name} gets bots-core and dod`, rendered.agents.includes('CORE_TEXT') && rendered.agents.includes('DOD_TEXT'));
  }
}

// 2. crew.json overrides: name, schedule timeOfDay (with and without weekdays), everyMinutes, off:true, picture, soulExtra, no unknown fields
{
  const crew = {
    version: 1,
    defaults: { replyLanguage: 'en', paused: true, fullAccess: false, autoMerge: false },
    bots: [
      {
        template: 'kit-saver',
        name: 'Night Saver',
        projects: ['~/Dev/app'],
        schedules: { 'Nightly state save': { timeOfDay: '23:30' } },
        picture: { kind: 'emoji', emoji: 'S', tile: 'slate' },
        soulExtra: 'Extra soul note.',
      },
      {
        template: 'kit-reviewer',
        name: 'Reviewer',
        projects: ['~/Dev/app'],
        schedules: { 'Diff and PR review': { everyMinutes: 45 } },
      },
      {
        template: 'kit-client-update',
        name: 'Client Update',
        projects: ['~/Dev/app'],
        schedules: { 'Weekday client update': { timeOfDay: '16:45' } },
      },
    ],
    crews: [],
  };

  const saver = renderBotTemplate(loadStarter('saver'), { starterName: 'saver', crew });
  const nightly = saver.schedules.find((s) => s.title === 'Nightly state save');
  check('crew overrides name', saver.name === 'Night Saver');
  check('crew overrides fixed_time timeOfDay', Boolean(nightly) && nightly.schedule.type === 'fixed_time' && nightly.schedule.timeOfDay === '23:30');
  check('crew overrides picture without keeping old mascot', saver.picture.kind === 'emoji' && saver.picture.emoji === 'S' && !('mascot' in saver.picture));
  check('crew appends soulExtra', saver.soul.includes('Extra soul note.'));
  check('crew adds no unknown top-level keys', !('projects' in saver) && !('soulExtra' in saver) && !('template' in saver));

  const reviewer = renderBotTemplate(loadStarter('reviewer'), { starterName: 'reviewer', crew });
  check('crew converts everyMinutes to interval everyMs', reviewer.schedules[0].schedule.type === 'interval' && reviewer.schedules[0].schedule.everyMs === 45 * 60000);

  const clientUpdate = renderBotTemplate(loadStarter('client-update'), { starterName: 'client-update', crew });
  check(
    'crew timeOfDay preserves weekdays on fixed_time schedule',
    clientUpdate.schedules[0].schedule.type === 'fixed_time'
      && clientUpdate.schedules[0].schedule.timeOfDay === '16:45'
      && JSON.stringify(clientUpdate.schedules[0].schedule.weekdays) === '[1,2,3,4,5]',
  );

  const crewOff = {
    bots: [{ template: 'kit-client-update', schedules: { 'Weekday client update': { off: true } } }],
  };
  const clientOff = renderBotTemplate(loadStarter('client-update'), { starterName: 'client-update', crew: crewOff });
  check('crew off:true drops schedule', Array.isArray(clientOff.schedules) && clientOff.schedules.length === 0);
}

// 3. renderAllStarters notes when bots-core.md / dod.md missing, and writes UTF-8 without BOM + LF
{
  const tmp = mkdtempSync(join(tmpdir(), 'render-bot-test-'));
  try {
    const fakeKit = join(tmp, 'kit');
    const startersDest = join(fakeKit, 'templates', 'bots', 'starters');
    for (const name of ['saver', 'reviewer']) {
      mkdirSync(join(startersDest, name), { recursive: true });
      writeFileSync(join(startersDest, name, 'template.json'), readFileSync(join(kit, 'templates', 'bots', 'starters', name, 'template.json')));
    }
    const out1 = join(tmp, 'out1');
    const res1 = renderAllStarters({ kitDir: fakeKit, outDir: out1 });
    check('missing core + dod returns 2 notes', res1.notes.length === 2 && res1.count === 2, JSON.stringify(res1));

    writeFileSync(join(fakeKit, 'templates', 'bots', 'bots-core.md'), '# Core\nRule 1\r\n', 'utf8');
    writeFileSync(join(fakeKit, 'templates', 'bots', 'dod.md'), '# DoD\nItem 1\r\n', 'utf8');
    const out2 = join(tmp, 'out2');
    const res2 = renderAllStarters({ kitDir: fakeKit, outDir: out2 });
    check('present core + dod returns 0 notes', res2.notes.length === 0 && res2.count === 2);

    const rawBytes = readFileSync(join(out2, 'kit-reviewer', 'template.json'));
    const hasBom = rawBytes[0] === 0xef && rawBytes[1] === 0xbb && rawBytes[2] === 0xbf;
    const text = rawBytes.toString('utf8');
    check('output is UTF-8 without BOM and LF only', !hasBom && !text.includes('\r'));
    check('reviewer output exists and parses', existsSync(join(out2, 'kit-reviewer', 'template.json')) && JSON.parse(text).agents.includes('Item 1'));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

if (fails) {
  console.log(`test-render-bot-template: ${fails} failed`);
  process.exit(1);
}
console.log('test-render-bot-template: all passed');
