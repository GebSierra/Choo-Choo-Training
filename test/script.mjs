// The grown-up's strip: short lines under the activity, never over it.
// Run alone with `node test/script.mjs`, or as part of test/smoke.mjs.
import { openRows } from './lib.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { SPEECH_STUB } from './stubs.mjs';
import { ROOT, startServer, loadPlaywright, launch, VIEWPORTS, newPage, SEEN, DONE_JSON, SAMPLE_LESSONS } from './lib.mjs';
import { tasksFor, soundPhrase } from '../js/lessons.js';

const CUR = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/curriculum.json'), 'utf8'));
const seed = (settings) => `if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('reading.v1', JSON.stringify({schema:1,lessons:${DONE_JSON},settings:${JSON.stringify(settings)},firstRunDone:true})); }`; // once per tab, so a reload keeps what the page saved
const stageBox = (page) => page.evaluate(() => { const r = document.querySelector('.task-stage').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });

async function open(browser, url, vp, route, settings = { seenScripts: SEEN }, extra) {
  const made = await newPage(browser, vp, extra);
  await made.page.addInitScript(SPEECH_STUB);
  await made.page.addInitScript(seed(settings));
  await made.page.goto(url + route);
  await made.page.waitForSelector(route === '#/home' ? '.home' : '.task-screen');
  await made.page.waitForTimeout(700);
  return made;
}
const route = (n, type) => `#/lesson/${n}/task/${tasksFor(CUR.lessons[n - 1]).find((t) => t.type === type).index}`;

// The controls each kind of task is for: all of them must sit inside the stage and the screen, unclipped.
const PRIMARY = {
  review: ['.slide-track'], newLetter: ['.slide-track', '.word-tile:first-child'], mouth: ['.grownup-art', '.px-hear', '.mouth-how-btn'], heart: ['.hw-word', '.judge-btn'],
  sounds: ['.sounds-stage'], writing: ['.tp-ink', '.writing-buttons .btn'], hunt: ['.sky-letter', '.train-wrap', '.star-row'],
  signals: ['.signal', '.star-row'], wagons: ['.find-card', '.train-wrap', '.star-row'], board: ['.flap-tile', '.star-row'], practice: ['.sack', '.sack-card'], check: ['.opt-card'],
};
async function controlsFit(page, selectors, vp) {
  return page.evaluate(([sels, w, h]) => {
    const stage = document.querySelector('.task-stage').getBoundingClientRect(), bad = [];
    for (const sel of sels) {
      const els = [...document.querySelectorAll(sel)];
      if (!els.length) { bad.push(`${sel}: missing`); continue; }
      for (const e of els) {
        const r = e.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        if (r.left < -1 || r.top < -1 || r.right > w + 1 || r.bottom > h + 1) bad.push(`${sel}: outside the screen`);
        if (r.left < stage.left - 1 || r.right > stage.right + 1 || r.top < stage.top - 1 || r.bottom > stage.bottom + 1) bad.push(`${sel}: outside the stage`);
      }
    }
    const a = document.querySelector('.task-activity');
    if (a.scrollHeight > a.clientHeight + 1) bad.push(`the activity needs scrolling (${a.scrollHeight} in ${a.clientHeight})`);
    return bad;
  }, [selectors, vp.width, vp.height]);
}

// Every task of every lesson, compact and with the full card, at the three viewports.
export async function roomChecks({ browser, url, ok }) {
  for (const vp of VIEWPORTS) {
    const gains = [];
    for (const full of [false, true]) {
      const { ctx, page, errors } = await open(browser, url, vp, '#/home', { seenScripts: SEEN, fullInstructions: full });
      for (const L of SAMPLE_LESSONS) {
        for (const t of tasksFor(CUR.lessons[L - 1])) {
          await page.goto(url + `#/lesson/${L}/task/${t.index}`); await page.reload();
          await page.waitForSelector('.task-screen'); await page.waitForTimeout(650);
          const tag = `${vp.name} L${L} ${t.type} ${full ? 'full card' : 'compact'}`;
          const box = await stageBox(page);
          if (full) gains.push({ key: `${L}${t.type}`, full: box.h, card: await page.evaluate(() => document.querySelector('.script-card').getBoundingClientRect().height) });
          else gains.push({ key: `${L}${t.type}`, compact: box.h });
          if (full) continue;
          const bad = await controlsFit(page, PRIMARY[t.type], vp);
          ok(bad.length === 0, `${tag}: every primary control is fully visible (${bad.join('; ')})`);
          const strip = await page.evaluate(() => { const e = document.querySelector('.script-strip'), t = e.querySelector('.script-text'), r = e.getBoundingClientRect(), g = document.querySelector('.task-stage').getBoundingClientRect(); return { h: r.height, over: t.scrollHeight - t.clientHeight, covers: r.left < g.right - 1 && r.right > g.left + 1 && r.top < g.bottom - 1 && r.bottom > g.top + 1 }; });
          ok(!strip.covers, `${tag}: the strip never covers the activity`);
          ok(strip.over <= 1 && (vp.width > vp.height || strip.h <= 115), `${tag}: every line of the strip shows, in 96 to 114 px (${JSON.stringify(strip)})`);
        }
      }
      ok(errors.length === 0, `${vp.name} room (${full ? 'full' : 'compact'}): errors ${errors.join(' | ')}`);
      await ctx.close();
    }
    const by = {};
    for (const g of gains) by[g.key] = { ...(by[g.key] || {}), ...g };
    const rows = Object.values(by);
    if (vp.width < vp.height) {
      const short = rows.filter((r) => r.compact < r.full - 1);
      ok(short.length === 0, `${vp.name}: the strip never leaves the stage less room than the full card (${rows.map((r) => `${r.key}:${Math.round(r.compact - r.full)}`).join(' ')})`);
    } else {
      ok(rows.every((r) => Math.abs(r.compact - r.full) <= 1), `${vp.name}: in landscape the stage is a column of its own and keeps its size`);
    }
  }
  // The state that clipped on Geb's phone: a revealed picture word in Saying Sounds.
  for (const vp of VIEWPORTS) {
    const { ctx, page, errors } = await open(browser, url, vp, route(1, 'sounds'));
    const b = await page.locator('.sounds-stage .pic-frame').boundingBox();
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForSelector('.slide-band'); await page.waitForTimeout(600);
    let bad = await controlsFit(page, ['.sounds-stage', '.glyph-row'], vp);
    ok(bad.length === 0, `${vp.name}: a revealed picture word stays inside the stage (${bad.join('; ')})`);
    ok(errors.length === 0, `${vp.name} revealed states: errors ${errors.join(' | ')}`);
    await ctx.close();
  }
}

// The strip's text, with the drawn single-story "a" read back as the letter.
const stripOf = (page) => page.evaluate(() => { const c = document.querySelector('.screen:not(.leaving) .script-strip .script-text').cloneNode(true); c.querySelectorAll('svg[data-letter]').forEach((g) => g.replaceWith(g.dataset.letter)); return c.textContent.replace(/\s+/g, ' ').trim(); });
const overflow = (page) => page.evaluate(() => { const e = document.querySelector('.screen:not(.leaving) .script-strip .script-text'); return Math.max(e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth); });

// Every task of every lesson on the narrowest phone: the lines fit the strip with nothing to scroll, before and after "Missed?",
// they name the current word, and they follow it when it changes.
export async function gistChecks({ browser, url, ok }) {
  const vp = { ...VIEWPORTS[2], height: 640 };
  const { ctx, page, errors } = await open(browser, url, vp, '#/home');
  let seen = 0;
  for (const L of CUR.lessons) {
    for (const t of tasksFor(L)) {
      await page.evaluate((r) => { location.hash = r; }, `#/lesson/${L.number}/task/${t.index}`);
      await page.waitForFunction((r) => location.hash === r && document.querySelector('.screen:not(.leaving) .script-strip') && !document.querySelector('.screen.leaving'), `#/lesson/${L.number}/task/${t.index}`);
      await page.waitForTimeout(150);
      const text = await stripOf(page), tag = `lesson ${L.number} ${t.type}`;
      ok(/^(My turn|Ask) /.test(text) && (await overflow(page)) <= 1, `${tag}: "${text}" fits the strip`);
      if (t.type === 'sounds') {
        const list = L.sayingSounds;
        for (let k = 0; k < list.length; k++) {
          if (k) { await page.click('.btn.next'); await page.waitForTimeout(200); }
          const g = await stripOf(page);
          ok(g.toLowerCase().includes(list[k].word) && (await overflow(page)) <= 1, `${tag}: the strip follows the word ${list[k].word} ("${g}")`);
        }
      }
      if (await page.locator('.screen:not(.leaving) .strip-btn').isVisible()) {
        await page.locator('.screen:not(.leaving) .strip-btn').click();
        const m = await stripOf(page);
        ok(/^If missed /.test(m) && (await overflow(page)) <= 1, `${tag}: the correction "${m}" fits the strip`);
      }
      seen++;
    }
  }
  ok(seen === CUR.lessons.reduce((n, L) => n + tasksFor(L).length, 0), 'every task of every lesson was checked');
  ok(errors.length === 0, 'strip: errors ' + errors.join(' | '));
  await ctx.close();
}

// "Missed?" swaps the correction in and "Done" returns, in the same place: nothing opens, moves, resizes or covers the activity.
export async function barChecks({ browser, url, ok, vp, shot }) {
  const tag = `${vp.name} strip`;
  const { ctx, page, errors } = await open(browser, url, vp, route(1, 'sounds'));
  const first = await stripOf(page), before = await stageBox(page);
  ok(/^My turn /.test(first) && /Moon\. First sound: mmm\./.test(first), `${tag}: it opens on what to say (${first})`);
  if (shot) await shot(page, 'main');
  await page.click('.strip-btn');
  const after = await stageBox(page), missed = await stripOf(page);
  ok(/^If missed /.test(missed) && (await page.locator('.strip-btn').innerText()) === 'Done', `${tag}: "Missed?" shows the correction (${missed})`);
  ok(['x', 'y', 'w', 'h'].every((k) => Math.abs(after[k] - before[k]) < 0.5), `${tag}: the activity keeps its exact place and size`);
  if (shot) await shot(page, 'missed');
  await page.click('.strip-btn');
  ok((await stripOf(page)) === first, `${tag}: "Done" returns to what to say`);
  await page.click('.strip-btn'); await page.click('.btn.next'); await page.waitForTimeout(200);
  ok(/^Ask /.test(await stripOf(page)), `${tag}: the next word starts with what to say, not the correction`);
  const b = await page.locator('.strip-btn').boundingBox();
  ok(b.width >= 48 && b.height >= 48, `${tag}: the button is a 48 px target`);
  ok(errors.length === 0, `${tag}: errors ${errors.join(' | ')}`);
  await ctx.close();
}

export async function timerAndFirstVisitChecks({ browser, url, ok }) {
  const vp = VIEWPORTS[0];
  // A tip shows once, in the strip, before the lines; "OK" puts it away for good.
  const { ctx, page, errors } = await open(browser, url, vp, route(1, 'newLetter'), {});
  ok(/^Tip .*mmm, not/.test(await stripOf(page)) && (await page.locator('.strip-btn').innerText()) === 'OK', `tip: it shows first (${await stripOf(page)})`);
  await page.click('.strip-btn');
  ok(/^My turn /.test(await stripOf(page)), 'tip: OK shows what to say');
  await page.goto(url + route(1, 'sounds')); await page.goto(url + route(1, 'newLetter')); await page.waitForTimeout(700);
  ok(/^My turn /.test(await stripOf(page)), 'tip: it does not come back');
  ok(errors.length === 0, 'tip: errors ' + errors.join(' | '));
  await ctx.close();
}

export async function grownupsScriptChecks({ browser, url, ok }) {
  const vp = VIEWPORTS[0];
  const { ctx, page, errors } = await open(browser, url, vp, '#/home');
  await page.waitForSelector('.pill-hold');
  const gb = await page.locator('.pill-hold').boundingBox();
  await page.mouse.move(gb.x + gb.width / 2, gb.y + gb.height / 2);
  await page.mouse.down(); await page.waitForTimeout(2250); await page.mouse.up();
  await page.waitForSelector('.grownups');
  await page.waitForTimeout(400);
  await openRows(page);
  const setting = () => page.evaluate(() => JSON.parse(localStorage.getItem('reading.v1')).settings.fullInstructions);
  ok((await page.getAttribute('[aria-label="Always show full instructions"]', 'aria-checked')) === 'false' && !(await setting()), 'Grownups: "Always show full instructions" is off by default');
  await page.click('[aria-label="Always show full instructions"]');
  ok((await setting()) === true, 'Grownups: the switch turns the full instructions on');
  await page.goto(url + route(1, 'sounds')); await page.reload();
  await page.waitForSelector('.task-screen');
  await page.waitForTimeout(600);
  ok((await page.locator('.script-card.full').count()) === 1 && (await page.locator('.script-strip').count()) === 0 && /If missed/.test(await page.locator('.script-card.full').innerText()), 'full instructions: the card lists the correction too, no strip');
  ok((await page.evaluate(() => getComputedStyle(document.querySelector('.script-card .script-text')).fontSize)) === '16px', 'full instructions: compact 16 px type');
  const box = await stageBox(page);
  ok(box.h >= 300, `full instructions: the stage gets its room first (${Math.round(box.h)} px)`);
  const fullSaid = await (async () => { await page.evaluate(() => { window.__spoken.length = 0; }); await page.locator('.script-card .speak-btn').click(); await page.waitForTimeout(250); return page.evaluate(() => window.__spoken.join(' | ')); })();
  ok(fullSaid.length > 10, `full instructions: its speaker still speaks the script ("${fullSaid.slice(0, 40)}...")`);
  await page.reload(); await page.waitForSelector('.task-screen');
  ok((await page.locator('.script-card.full').count()) === 1, 'full instructions: the choice survives a reload');
  ok(errors.length === 0, 'Grownups script: errors ' + errors.join(' | '));
  await ctx.close();
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  fs.mkdirSync(path.join(ROOT, '_test'), { recursive: true });
  let failures = 0, checks = 0;
  const ok = (c, m) => { checks++; if (!c) { failures++; console.error('FAIL: ' + m); } };
  const { server, url } = await startServer();
  const browser = await launch(await loadPlaywright());
  await roomChecks({ browser, url, ok });
  await gistChecks({ browser, url, ok });
  for (const vp of VIEWPORTS) await barChecks({ browser, url, ok, vp });
  await timerAndFirstVisitChecks({ browser, url, ok });
  await grownupsScriptChecks({ browser, url, ok });
  await browser.close(); server.close();
  console.log(`script: ${checks - failures}/${checks} checks passed`);
  process.exit(failures ? 1 : 0);
}
