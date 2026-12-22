// The three tap games (Green Light, Wagon Parade, Station Board) and the lesson rotation that places them.
// They reach a game through a routed copy of data/curriculum.json that gives one lesson a `games` list and a matching middle (see open()).
// Run alone with `node test/tap-games.mjs`; SHOTS=1 also saves screenshots to docs/screenshots/v19/.
import fs from 'node:fs';
import path from 'node:path';
import { SPEECH_STUB, silentWav } from './stubs.mjs';
import { ROOT, startServer, loadPlaywright, launch, VIEWPORTS, newPage, SEEN, DONE_JSON } from './lib.mjs';
import { tasksFor } from '../js/lessons.js';
import { middleFor, TAP_GAMES, order as orderOf } from '../js/games-data.js';

const SHOT_DIR = path.join(ROOT, 'docs/screenshots/v19');
const RAF_COUNT = () => { window.__raf = 0; const o = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => o((t) => { window.__raf++; cb(t); }); };
const rects = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }), sel);
const overlaps = (a, b) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;
const anyOverlap = (list) => list.some((a, i) => list.slice(i + 1).some((b) => overlaps(a, b)));
const inside = (r, o) => r.x >= o.x - 1 && r.y >= o.y - 1 && r.x + r.w <= o.x + o.w + 1 && r.y + r.h <= o.y + o.h + 1;
const clips = (page) => page.evaluate(() => window.__events.filter((e) => e.type === 'clip').map((e) => e.src));
const ttsAll = (page) => page.evaluate(() => window.__events.filter((e) => e.type === 'tts').map((e) => e.text));
const popCount = (page) => page.evaluate(() => window.__audioNotes().filter((n) => n.event === 'pop').length);
const unlock = (page) => page.mouse.click(3, 3);

// Opens a game: lesson `n` is given `games` (and sounds can be given other clip paths) in a routed copy of the curriculum.
export async function open(browser, url, vp, { n, type, games, settings = {}, clipsPatch, reduced = false, extra = {} }) {
  const made = await newPage(browser, vp, { ...(reduced ? { reducedMotion: 'reduce' } : {}), ...extra });
  const { page } = made;
  await page.addInitScript(SPEECH_STUB);
  await page.addInitScript(RAF_COUNT);
  await page.addInitScript(`localStorage.setItem('reading.v1', JSON.stringify(${JSON.stringify({ schema: 1, lessons: JSON.parse(DONE_JSON), settings: { seenScripts: SEEN, ...settings }, firstRunDone: true, meetDue: false })}))`);
  const CUR = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/curriculum.json'), 'utf8'));
  if (games) { const L = CUR.lessons[n - 1]; L.games = games; L.middle = ['sounds', ...games, 'writing']; } // the lesson's middle now holds exactly these games
  for (const [k, v] of Object.entries(clipsPatch || {})) CUR.sounds[k].clip = v;
  if (games || clipsPatch) await page.route('**/data/curriculum.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(CUR) }));
  // A clip patched to a path with no file behind it is given a silent stand-in, so the recorded path can be tested.
  for (const k of Object.keys(clipsPatch || {})) if (!/none|missing/.test(clipsPatch[k]) && !fs.existsSync(path.join(ROOT, clipsPatch[k]))) await page.route('**/' + clipsPatch[k], (r) => r.fulfill({ status: 200, contentType: 'audio/wav', body: silentWav() }));
  const index = tasksFor(CUR.lessons[n - 1]).find((t) => t.type === type).index;
  await page.goto(url + `#/lesson/${n}/task/${index}`);
  return { ...made, CUR };
}

const state = (page, cls) => page.evaluate((c) => document.querySelector('.' + c).dataset.state, cls);
const roundOf = (page, cls) => page.evaluate((c) => Number(document.querySelector('.' + c).dataset.round), cls);

// After done: 1.5 s of settling, then 3 s of idle: at most 2 animation frames and no endless animation.
async function idleCheck(page, ok, tag) {
  await page.waitForTimeout(1500);
  const r0 = await page.evaluate(() => window.__raf);
  await page.waitForTimeout(3000);
  const frames = (await page.evaluate(() => window.__raf)) - r0;
  const endless = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().endTime === Infinity).length);
  ok(frames <= 2, `${tag}: at most 2 frames while idle (${frames})`);
  ok(endless === 0, `${tag}: no endless animation (${endless})`);
}
const lastButton = (page) => page.evaluate(() => document.querySelector('.btn.next').textContent.trim());
const tapEl = async (page, loc) => { const b = await loc.boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
const shotOf = async (page, name) => { if (!process.env.SHOTS) return; fs.mkdirSync(SHOT_DIR, { recursive: true }); await page.screenshot({ path: path.join(SHOT_DIR, name + '.png') }); };

export async function signalChecks({ browser, url, ok, CUR }) {
  // 1 and 2. Layout at all viewports; one target per round; the first round of lesson 2 is the sound a.
  for (const vp of VIEWPORTS) {
    const { ctx, page, errors } = await open(browser, url, vp, { n: 2, type: 'signals', games: ['signals'] });
    await page.waitForSelector('.signal');
    await page.waitForTimeout(700);
    const tag = `${vp.name} Green Light`;
    const sig = await rects(page, '.signal'), scene = (await rects(page, '.farm'))[0], eng = (await rects(page, '.train-wrap'))[0];
    ok(sig.length === 4, `${tag}: four signal posts`);
    ok(sig.every((r) => r.w >= 72 && r.h >= 72), `${tag}: every post is at least 72 px (${sig.map((r) => Math.round(r.w) + 'x' + Math.round(r.h))})`);
    ok(sig.every((r) => inside(r, scene)), `${tag}: every post is inside the scene`);
    ok(!anyOverlap(sig), `${tag}: posts do not overlap`);
    ok(!sig.some((r) => overlaps(r, eng)), `${tag}: no post sits on the engine`);
    const bell = (await rects(page, '.signal-hear'))[0];
    ok(bell.w >= 72 && !sig.some((r) => overlaps(r, bell)), `${tag}: the bell is 72 px and clear of the posts`);
    await page.evaluate(() => { document.querySelector('.say-prompt').hidden = false; document.querySelector('.say-text').textContent = 'Say: aaa (as in apple)'; });
    const pr = (await rects(page, '.say-prompt'))[0];
    ok(!sig.some((r) => overlaps(r, pr)) && !overlaps(pr, bell), `${tag}: the prompt is clear of the posts and the bell`);
    ok(await page.evaluate(() => { const t = document.querySelector('.task-activity'); return t.scrollHeight <= t.clientHeight + 1; }), `${tag}: the stage does not scroll`);
    const tg = await page.locator('.signal[data-target="1"]').evaluateAll((l) => l.map((b) => b.dataset.letter));
    ok(tg.length === 1 && tg[0] === 'a', `${tag}: exactly one target and it is a (${tg})`);
    ok(errors.length === 0, `${tag}: errors ${errors.join(' | ')}`);
    await ctx.close();
  }
  const vp = VIEWPORTS[0];
  // 3. Clip path.
  {
    const { ctx, page, errors } = await open(browser, url, vp, { n: 2, type: 'signals', games: ['signals'], settings: { playSounds: true } });
    await page.waitForSelector('.signal');
    await unlock(page);
    await tapEl(page, page.locator('.signal-hear'));
    await page.waitForFunction(() => window.__events.some((e) => e.type === 'clip' && e.src === 'a.mp3'), null, { timeout: 2000 }).catch(() => {});
    ok((await clips(page)).includes('a.mp3'), 'Green Light clip path: a.mp3 played');
    await page.waitForTimeout(200);
    ok(await page.evaluate(() => !document.querySelector('.say-prompt').hidden), 'Green Light clip path: the grown-up prompt stays visible (no autoplay rule)');
    ok((await ttsAll(page)).every((t) => !/^\s*a+\s*$/i.test(t)), 'Green Light clip path: no bare sound spoken by the phone voice');
    ok(errors.length === 0, 'Green Light clip path: errors ' + errors.join(' | '));
    await ctx.close();
  }
  // 4. Prompt path.
  {
    const { ctx, page } = await open(browser, url, vp, { n: 2, type: 'signals', games: ['signals'], settings: { playSounds: false, migrated1912: true } });
    await page.waitForSelector('.signal');
    await unlock(page);
    await page.waitForSelector('.say-prompt:not([hidden])', { timeout: 3000, state: 'attached' });
    const t = await page.evaluate(() => ({ text: document.querySelector('.say-text').textContent, key: document.querySelector('.say-prompt').dataset.key }));
    ok(t.text === 'Say: aaa (as in apple)' && t.key === 'a', `Green Light prompt path: "${t.text}"`);
    ok((await clips(page)).length === 0, 'Green Light prompt path: no clip played');
    await ctx.close();
  }
  // 5. Missing recording: the prompt appears after the failed attempt.
  {
    const { ctx, page } = await open(browser, url, vp, { n: 2, type: 'signals', games: ['signals'], settings: { playSounds: true }, clipsPatch: { a: 'assets/audio/sounds/none.mp3' } });
    await page.waitForSelector('.signal');
    await unlock(page);
    await tapEl(page, page.locator('.signal-hear'));
    await page.waitForSelector('.say-prompt:not([hidden])', { timeout: 3000, state: 'attached' });
    ok(await page.evaluate(() => document.querySelector('.say-text').textContent === 'Say: aaa (as in apple)'), 'Green Light missing recording: the prompt shows after the failed attempt');
    await ctx.close();
  }
  // 6, 7, 8. Wrong tap, right taps, done, idle.
  {
    const { ctx, page, errors } = await open(browser, url, vp, { n: 2, type: 'signals', games: ['signals'], settings: { playSounds: true } });
    await page.waitForSelector('.signal');
    await page.waitForTimeout(700);
    await unlock(page);
    const c0 = (await clips(page)).length, p0 = await popCount(page);
    await tapEl(page, page.locator('.signal[data-target="0"]').first());
    await page.waitForTimeout(700);
    ok((await roundOf(page, 'signals')) === 0 && (await popCount(page)) === p0, 'Green Light: a wrong tap leaves the round and adds no pop');
    ok((await clips(page)).length === c0, 'Green Light: a wrong tap plays nothing (no autoplay rule)');
    ok(await page.evaluate(() => !document.querySelector('.signal.go')), 'Green Light: a wrong tap turns no lamp green');
    let lastSlot = -1, moved = 0;
    for (let r = 1; r <= 5; r++) {
      const slot = await page.evaluate(() => [...document.querySelectorAll('.signal')].findIndex((b) => b.dataset.target === '1'));
      if (slot !== lastSlot) moved++;
      lastSlot = slot;
      const want = await page.evaluate((i) => document.querySelectorAll('.signal')[i].dataset.letter, slot);
      ok(r === 1 ? want === 'a' : true, `Green Light round ${r} target ${want}`);
      if (r === 1) await shotOf(page, 'signals-playing');
      await tapEl(page, page.locator('.signal[data-target="1"]'));
      await page.waitForTimeout(250);
      ok(await page.evaluate(() => !!document.querySelector('.signal.go')), `Green Light: the right lamp turns green (round ${r})`);
      ok((await roundOf(page, 'signals')) === r, `Green Light: round ${r} counted`);
      if (r < 5) await page.waitForTimeout(1100);
    }
    ok(moved === 5, `Green Light: the target slot changes between rounds (${moved})`);
    await page.waitForFunction(() => document.querySelector('.signals').dataset.state === 'done', null, { timeout: 6000 }).catch(() => {});
    ok((await state(page, 'signals')) === 'done', 'Green Light: five rounds reach done');
    ok(/Next|Finish/.test(await lastButton(page)), 'Green Light: the shell button reads Next or Finish');
    await shotOf(page, 'signals-done');
    await idleCheck(page, ok, 'Green Light done');
    ok(errors.length === 0, 'Green Light play: errors ' + errors.join(' | '));
    await ctx.close();
  }
  // 7b. Short count: with two games in the slot there are three rounds. 
  {
    const { ctx, page } = await open(browser, url, vp, { n: 2, type: 'signals', games: ['signals', 'wagons'] });
    await page.waitForSelector('.signal');
    await page.waitForTimeout(600);
    for (let r = 1; r <= 3; r++) { await tapEl(page, page.locator('.signal[data-target="1"]')); await page.waitForTimeout(r < 3 ? 1100 : 300); }
    await page.waitForFunction(() => document.querySelector('.signals').dataset.state === 'done', null, { timeout: 6000 }).catch(() => {});
    ok((await state(page, 'signals')) === 'done', 'Green Light: three rounds when it shares the slot');
    await ctx.close();
  }
  // 9. Reduced motion.
  {
    const { ctx, page, errors } = await open(browser, url, vp, { n: 2, type: 'signals', games: ['signals'], reduced: true });
    await page.waitForSelector('.signal');
    await page.waitForTimeout(600);
    for (let r = 1; r <= 5; r++) { await tapEl(page, page.locator('.signal[data-target="1"]')); await page.waitForTimeout(r < 5 ? 1100 : 300); }
    await page.waitForFunction(() => document.querySelector('.signals').dataset.state === 'done', null, { timeout: 6000 }).catch(() => {});
    ok((await state(page, 'signals')) === 'done', 'Green Light reduced motion: done after all rounds');
    await idleCheck(page, ok, 'Green Light reduced');
    ok(errors.length === 0, 'Green Light reduced: errors ' + errors.join(' | '));
    await ctx.close();
  }
}


export async function wagonChecks({ browser, url, ok, CUR }) {
  const vp = VIEWPORTS[0];
  const dist = new Set(['m', ...CUR.games.hunt.distractors.m]);
  const waitDone = (page) => page.waitForFunction(() => document.querySelector('.wagons').dataset.state === 'done', null, { timeout: 30000 }).catch(() => {});
  // Layout at all viewports, and the parade's letters (lesson 1).
  for (const v of VIEWPORTS) {
    const { ctx, page, errors } = await open(browser, url, v, { n: 1, type: 'wagons', games: ['wagons'] });
    await page.waitForSelector('.parade-wagon');
    await page.waitForTimeout(700);
    const tag = `${v.name} Wagon Parade`;
    const ws = await rects(page, '.parade-wagon');
    ok(ws.length === 8 && ws.every((r) => r.w >= 72 && r.h >= 72), `${tag}: eight wagons, each at least 72 px`);
    const letters = await page.locator('.parade-wagon').evaluateAll((l) => l.map((b) => b.dataset.letter));
    ok(letters.every((l) => dist.has(l)) && !letters.includes('n'), `${tag}: letters are m or a Hunt distractor of m, never n (${letters.join('')})`);
    const tgt = await page.locator('.parade-wagon').evaluateAll((l) => l.map((b) => b.dataset.target));
    ok(tgt.filter((t) => t === '1').length === 3 && !tgt.some((t, i) => t === '1' && tgt[i + 1] === '1'), `${tag}: three targets, never side by side (${tgt.join('')})`);
    const scene = (await rects(page, '.farm'))[0];
    const vis = (await rects(page, '.parade-wagon')).filter((r) => r.x >= scene.x && r.x + r.w <= scene.x + scene.w);
    ok(vis.length >= 2, `${tag}: at least two wagons are in view`);
    ok(vis.every((r) => inside(r, scene)), `${tag}: visible wagons are inside the scene`);
    ok(await page.evaluate(() => { const t = document.querySelector('.task-activity'); return t.scrollHeight <= t.clientHeight + 1; }), `${tag}: the stage does not scroll`);
    ok(errors.length === 0, `${tag}: errors ${errors.join(' | ')}`);
    await ctx.close();
  }
  // Motion, every tap plays the sound, wrong tap, right taps, rAF stops, done.
  {
    const { ctx, page, errors } = await open(browser, url, vp, { n: 1, type: 'wagons', games: ['wagons'], settings: { playSounds: true } });
    await page.waitForSelector('.parade-wagon');
    await unlock(page);
    await page.waitForTimeout(900);
    const x0 = (await rects(page, '.parade-wagon[data-target="1"]'))[0].x;
    await page.waitForTimeout(500);
    const x1 = (await rects(page, '.parade-wagon[data-target="1"]'))[0].x;
    ok(Math.abs(x1 - x0) > 5, `Wagon Parade: a wagon moves (${Math.round(x0)} to ${Math.round(x1)})`);
    await shotOf(page, 'wagons-playing');
    // a wrong tap: the wagon under the finger right now
    const aim = async (sel) => page.evaluate((s) => { const l = [...document.querySelectorAll(s)].map((b) => b.getBoundingClientRect()).filter((r) => r.left > 6 && r.right < innerWidth - 6 && r.top > 0); const r = l[0]; return r ? { x: r.x + r.width / 2, y: r.y + r.height * 0.7 } : null; }, sel);
    let w = null;
    for (let i = 0; i < 40 && !w; i++) { w = await aim('.parade-wagon[data-target="0"]'); if (!w) await page.waitForTimeout(250); }
    const c0 = (await clips(page)).length, p0 = await popCount(page);
    await page.touchscreen.tap(w.x, w.y);
    await page.waitForTimeout(250);
    ok((await page.locator('.no-x').count()) >= 1, 'Wagon Parade: a wrong tap shows a soft red cross');
    ok((await popCount(page)) === p0 && (await roundOf(page, 'wagons')) === 0, 'Wagon Parade: a wrong tap adds no pop and leaves the round');
    ok((await clips(page)).length === c0, 'Wagon Parade: a wrong tap plays nothing (no autoplay rule)');
    // right taps: three targets in the first parade
    const gone = () => page.locator('.parade-wagon[style*="pointer-events"]').count();
    let got = 0;
    for (let i = 0; i < 100 && got < 3; i++) {
      const t = await aim('.parade-wagon[data-target="1"]:not([style*="pointer-events"])');
      if (!t) { await page.waitForTimeout(200); continue; }
      const n0 = (await clips(page)).length;
      await page.touchscreen.tap(t.x, t.y);
      await page.waitForTimeout(450);
      const g = await gone().catch(() => 3);
      if (g > got || (await roundOf(page, 'wagons')) === 1) { got++; ok((await clips(page)).length === n0, `Wagon Parade: right tap ${got} plays nothing (no autoplay rule)`); }
    }
    ok(got === 3, `Wagon Parade: three targets tapped (${got})`);
    await page.waitForTimeout(100);
    // between parades the loop stops: at most 2 frames in 600 ms
    const f0 = await page.evaluate(() => window.__raf);
    await page.waitForTimeout(250);
    const frames = (await page.evaluate(() => window.__raf)) - f0;
    ok(frames <= 2, `Wagon Parade: no frames between parades (${frames})`);
    ok((await roundOf(page, 'wagons')) === 1, 'Wagon Parade: three right taps finish the parade');
    ok(await page.evaluate(() => [...document.querySelectorAll('.parade-wagon[style*="pointer-events"]')].every((b) => b.parentElement.classList.contains('left'))), 'Wagon Parade: a wagon that leaves takes its coupler bar with it');
    // the parade's star flies from the train to its slot, then lands with a soft chime
    const starAt = await page.evaluate(() => (document.querySelector('.star-fly') ? 1 : 0) + Number(document.querySelector('.star-row').dataset.filled) * 10);
    ok(starAt !== 10, `Wagon Parade: the star is not in its slot the moment the third wagon is tapped (${starAt})`);
    await page.waitForFunction(() => document.querySelector('.star-row').dataset.filled === '1', null, { timeout: 3000 }).catch(() => {});
    ok(await page.evaluate(() => document.querySelector('.star-row').dataset.filled === '1' && !document.querySelector('.star-fly')), 'Wagon Parade: the flying star lands in the first slot');
    ok(await page.evaluate(() => window.__audioNotes().some((n) => n.event === 'star')), 'Wagon Parade: a soft star chime plays when the star lands');
    // the other two parades
    for (let p = 2; p <= 3; p++) {
      await page.waitForFunction((k) => Number(document.querySelector('.wagons').dataset.round) === k - 1 && !document.querySelector('.parade-wagon[style*="pointer-events"]'), p, { timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(700);
      for (let i = 0; i < 150 && (await roundOf(page, 'wagons')) < p; i++) {
        const t = await aim('.parade-wagon[data-target="1"]:not([style*="pointer-events"])');
        if (t) { await page.touchscreen.tap(t.x, t.y); await page.waitForTimeout(350); } else await page.waitForTimeout(200);
      }
    }
    await waitDone(page);
    ok((await state(page, 'wagons')) === 'done', 'Wagon Parade: three parades reach done');
    ok(/Next|Finish/.test(await lastButton(page)), 'Wagon Parade: the shell button reads Next or Finish');
    await shotOf(page, 'wagons-done');
    await idleCheck(page, ok, 'Wagon Parade done');
    ok(errors.length === 0, 'Wagon Parade play: errors ' + errors.join(' | '));
    await ctx.close();
  }
  // Prompt path.
  {
    const { ctx, page } = await open(browser, url, vp, { n: 1, type: 'wagons', games: ['wagons'], settings: { playSounds: false, migrated1912: true } });
    await page.waitForSelector('.parade-wagon');
    await unlock(page);
    await page.waitForSelector('.say-prompt:not([hidden])', { timeout: 3000, state: 'attached' });
    ok(await page.evaluate(() => document.querySelector('.say-text').textContent === 'Say: mmm'), 'Wagon Parade prompt path: "Say: mmm"');
    ok((await clips(page)).length === 0, 'Wagon Parade prompt path: no clip');
    await ctx.close();
  }
  // Reduced motion: wagons stand still, few frames, done.
  {
    const { ctx, page, errors } = await open(browser, url, vp, { n: 1, type: 'wagons', games: ['wagons'], reduced: true });
    await page.waitForSelector('.parade-wagon');
    await page.waitForTimeout(700);
    const ws = await rects(page, '.parade-wagon'), scene = (await rects(page, '.farm'))[0];
    ok(ws.length === 8 && ws.every((r) => r.w >= 72 && r.h >= 72 && inside(r, scene)), 'Wagon Parade reduced: eight wagons, at least 72 px, inside the scene');
    const x0 = (await rects(page, '.parade-wagon'))[2].x;
    const f0 = await page.evaluate(() => window.__raf);
    await page.waitForTimeout(1000);
    ok(Math.abs((await rects(page, '.parade-wagon'))[2].x - x0) < 0.5, 'Wagon Parade reduced: wagons do not move');
    await page.waitForTimeout(2000);
    ok((await page.evaluate(() => window.__raf)) - f0 <= 2, 'Wagon Parade reduced: at most 2 frames mid-round');
    await shotOf(page, 'wagons-reduced');
    for (let p = 1; p <= 3; p++) {
      for (let n = 0; n < 3; n++) { await tapEl(page, page.locator('.parade-wagon[data-target="1"]:not([style*="pointer-events"])').first()); await page.waitForTimeout(450); }
      await page.waitForTimeout(1300);
    }
    await waitDone(page);
    ok((await state(page, 'wagons')) === 'done', 'Wagon Parade reduced: done after all parades');
    ok(errors.length === 0, 'Wagon Parade reduced: errors ' + errors.join(' | '));
    await ctx.close();
  }
}

// Wagon Parade taps that do not depend on where a rolling wagon is on screen: a pointerdown straight on the nth wagon
// matching `sel` (a real touch tap is used elsewhere). `extra` adds a click (as a screen reader or a double fire would).
const poke = (page, sel, n = 0, extra = false) => page.evaluate(([s, i, x]) => {
  const b = document.querySelectorAll(s)[i]; if (!b) return false;
  b.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true, cancelable: true, button: 0 }));
  if (x) { b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); b.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true, button: 0 })); }
  return true;
}, [sel, n, extra]);
const hitsOf = (page) => page.evaluate(() => Number(document.querySelector('.wagons').dataset.hits));
const coupledOf = (page) => page.evaluate(() => ({ n: document.querySelectorAll('.train-wrap .coupled-wagon').length, pending: document.querySelectorAll('.train-wrap .coupled-wagon.pending').length }));
const T1 = '.parade-wagon[data-target="1"]', T0 = '.parade-wagon[data-target="0"]';

export async function wagonCoupleChecks({ browser, url, ok }) {
  // Quick taps, taps while earlier wagons are still hopping and travelling, a double fire, a tap while a cross shows.
  {
    const { ctx, page, errors } = await open(browser, url, VIEWPORTS[0], { n: 1, type: 'wagons', games: ['wagons'] });
    await page.waitForSelector('.parade-wagon');
    await page.waitForTimeout(600);
    ok((await hitsOf(page)) === 0 && (await coupledOf(page)).n === 0, 'Wagon Parade couple: a new parade starts with 0 hits and an empty train');
    ok(await poke(page, T1, 0, true), 'Wagon Parade couple: the first target exists');
    ok((await hitsOf(page)) === 1, `Wagon Parade couple: tap 1 counts at once, even with a double fire (${await hitsOf(page)})`);
    // a wrong tap, and while its cross shows a right one
    await poke(page, T0, 0);
    ok((await page.locator('.no-x').count()) >= 1, 'Wagon Parade couple: the wrong tap shows its cross');
    ok((await hitsOf(page)) === 1, 'Wagon Parade couple: a wrong tap does not count');
    await poke(page, T1 + ':not([style*="pointer-events"])', 0);
    ok((await hitsOf(page)) === 2 && (await page.locator('.no-x').count()) >= 1, `Wagon Parade couple: tap 2, made while the cross shows, counts (${await hitsOf(page)})`);
    // the first wagon is still flying: tapping it again does nothing
    await poke(page, '.parade-wagon[style*="pointer-events"]', 0);
    ok((await hitsOf(page)) === 2, 'Wagon Parade couple: a wagon that has already hopped is not counted twice');
    await page.waitForTimeout(150);
    const c = await coupledOf(page);
    ok(c.n === 2, `Wagon Parade couple: two cars are in the train while the first still travels (${c.n})`);
    await poke(page, T1 + ':not([style*="pointer-events"])', 0);
    ok((await hitsOf(page)) === 3 && (await roundOf(page, 'wagons')) === 1, 'Wagon Parade couple: tap 3 counts and fills the star');
    // a tap in the gap between parades is ignored and never eats a counted tap
    await poke(page, T0, 0); await poke(page, T1 + ':not([style*="pointer-events"])', 0);
    ok((await hitsOf(page)) === 3, 'Wagon Parade couple: taps in the gap between parades are ignored');
    await page.waitForFunction(() => document.querySelectorAll('.train-wrap .coupled-wagon:not(.pending)').length === 3, null, { timeout: 4000 }).catch(() => {});
    const done3 = await coupledOf(page);
    ok(done3.n === 3 && done3.pending === 0, `Wagon Parade couple: three coupled wagons stand behind the engine once the animations settle (${done3.n}, ${done3.pending} pending)`);
    ok(await page.evaluate(() => [...document.querySelectorAll('.train-wrap .coupled-wagon')].every((c) => c.dataset.letter === 'm')), 'Wagon Parade couple: the coupled wagons carry the target letter');
    await shotOf(page, 'wagons-coupled-3');
    // the next parade: the train uncouples and starts empty, and the first right tap counts as hit 1
    await page.waitForFunction(() => document.querySelector('.wagons').dataset.hits === '0' && document.querySelector('.wagons').dataset.round === '1', null, { timeout: 5000 }).catch(() => {});
    ok((await hitsOf(page)) === 0 && (await coupledOf(page)).n === 0, 'Wagon Parade couple: the next parade starts with an empty train');
    await page.waitForTimeout(400);
    await poke(page, T1, 0);
    ok((await hitsOf(page)) === 1 && (await coupledOf(page)).n === 1, 'Wagon Parade couple: the first right tap of the next parade counts');
    // hidden tab mid-hop, then back: the count stands and the wagon couples
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await poke(page, T1 + ':not([style*="pointer-events"])', 0);
    ok((await hitsOf(page)) === 2, 'Wagon Parade couple: a tap right after the tab was hidden still counts');
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForFunction(() => document.querySelectorAll('.train-wrap .coupled-wagon.pending').length === 0, null, { timeout: 4000 }).catch(() => {});
    ok((await coupledOf(page)).n === 2 && (await coupledOf(page)).pending === 0, 'Wagon Parade couple: both wagons are coupled after the tab returns');
    // Again mid-parade: the count and train reset, nothing is stuck
    await page.locator('.btn.again, button:has-text("Again")').first().click().catch(() => {});
    await page.waitForTimeout(500);
    ok((await hitsOf(page)) === 0 && (await coupledOf(page)).n === 0 && (await roundOf(page, 'wagons')) === 0, 'Wagon Parade couple: Again resets the count and the train');
    await poke(page, T1, 0);
    ok((await hitsOf(page)) === 1, 'Wagon Parade couple: a right tap after Again counts');
    ok(errors.length === 0, 'Wagon Parade couple: errors ' + errors.join(' | '));
    await ctx.close();
  }
  // Reduced motion: the coupled wagon simply appears, at once.
  {
    const { ctx, page, errors } = await open(browser, url, VIEWPORTS[0], { n: 1, type: 'wagons', games: ['wagons'], reduced: true });
    await page.waitForSelector('.parade-wagon');
    await page.waitForTimeout(500);
    for (let k = 1; k <= 3; k++) {
      await poke(page, T1 + ':not([style*="pointer-events"])', 0);
      const c = await coupledOf(page);
      ok((await hitsOf(page)) === k && c.n === k && c.pending === 0, `Wagon Parade couple reduced: tap ${k} shows ${k} coupled wagon(s) at once (${c.n}, ${c.pending} pending)`);
    }
    ok((await page.evaluate(() => document.getAnimations().filter((a) => a.effect && a.effect.target && a.effect.target.classList && a.effect.target.classList.contains('parade-wagon')).length)) === 0, 'Wagon Parade couple reduced: no travel animation');
    ok(errors.length === 0, 'Wagon Parade couple reduced: errors ' + errors.join(' | '));
    await ctx.close();
  }
  // Fit: engine plus three coupled wagons inside the scene, clear of the hear button and the find card, hear button >= 48 px.
  for (const v of [...VIEWPORTS, { name: '360x640', width: 360, height: 640, deviceScaleFactor: 2 }, { name: '390x844', width: 390, height: 844, deviceScaleFactor: 2 }]) {
    const { ctx, page } = await open(browser, url, v, { n: 1, type: 'wagons', games: ['wagons'], reduced: true });
    await page.waitForSelector('.parade-wagon');
    await page.waitForTimeout(500);
    for (let k = 0; k < 3; k++) await poke(page, T1 + ':not([style*="pointer-events"])', 0);
    const [scene] = await rects(page, '.farm'), cars = await rects(page, '.train-wrap .coupled-wagon'), eng = (await rects(page, '.train-hop'))[0];
    const [hear] = await rects(page, '.wagon-hear'), [card] = await rects(page, '.find-card'), [prompt] = await rects(page, '.say-prompt');
    const tag = `${v.name} Wagon Parade train`;
    ok(cars.length === 3 && [...cars, eng].every((r) => inside(r, scene)), `${tag}: engine and three coupled wagons are inside the scene`);
    ok(![...cars, eng].some((r) => overlaps(r, hear)) && !overlaps(hear, card) && !overlaps(hear, prompt), `${tag}: the hear button overlaps nothing`);
    ok(hear.w >= 48 && hear.h >= 48 && inside(hear, scene), `${tag}: the hear button is at least 48 px and inside the scene (${hear.w}x${hear.h})`);
    ok(!anyOverlap([...cars, eng].map((r) => ({ ...r, x: r.x + 6, w: r.w - 12 }))), `${tag}: the wagons do not overlap each other`);
    if (v.name === '360x640' || v.name === '390x844') await shotOf(page, `wagons-coupled-reduced-${v.name}`);
    await ctx.close();
  }
}

export async function boardChecks({ browser, url, ok }) {
  const vp = VIEWPORTS[0];
  const spelled = (page) => page.evaluate(() => [...document.querySelectorAll('.flap-tile')].map((b) => b.dataset.letter).join(''));
  const waitWord = (page, w) => page.waitForFunction((x) => document.querySelector('.board-game').dataset.word === x, w, { timeout: 4000 }).catch(() => {});
  const stable = (page, w) => page.waitForFunction((x) => { const t = [...document.querySelectorAll('.flap-tile')]; return t.map((b) => b.dataset.letter).join('') === x && document.getAnimations().filter((a) => a.effect && /rotateX/.test(JSON.stringify(a.effect.getKeyframes()))).length === 0; }, w, { timeout: 4000 }).catch(() => {});
  for (const v of VIEWPORTS) {
    const { ctx, page, errors } = await open(browser, url, v, { n: 5, type: 'board', games: ['board'] });
    await page.waitForSelector('.flap-tile');
    await page.waitForTimeout(600);
    const tag = `${v.name} Station Board`;
    const t = await rects(page, '.flap-tile'), board = (await rects(page, '.flap-board'))[0], scene = (await rects(page, '.farm'))[0];
    ok((await spelled(page)) === 'sat', `${tag}: the tiles spell sat`);
    ok(t.every((r) => r.w >= 72 && r.h >= 72 && inside(r, board) && inside(r, scene) && r.x >= 0 && r.x + r.w <= v.width), `${tag}: tiles are at least 72 px, inside the board, the scene and the screen (${t.map((r) => Math.round(r.w) + 'x' + Math.round(r.h))})`);
    ok(inside(board, scene), `${tag}: the board is inside the scene`);
    await page.evaluate(() => { document.querySelector('.say-prompt').hidden = false; document.querySelector('.say-text').textContent = 'Say: This is sat. Tap t-.'; });
    const pr = (await rects(page, '.say-prompt'))[0], bell = (await rects(page, '.say-hear'))[0], eng = (await rects(page, '.train-wrap'))[0];
    ok(!overlaps(pr, board) && !overlaps(bell, board) && !overlaps(board, eng) && !overlaps(pr, bell), `${tag}: prompt, bell, board and engine do not overlap`);
    ok(await page.evaluate(() => { const a = document.querySelector('.task-activity'); return a.scrollHeight <= a.clientHeight + 1; }), `${tag}: the stage does not scroll`);
    ok(errors.length === 0, `${tag}: errors ${errors.join(' | ')}`);
    await ctx.close();
  }
  // Prompt path, wrong and right taps through four words.
  {
    const { ctx, page, errors } = await open(browser, url, vp, { n: 5, type: 'board', games: ['board'], settings: { playSounds: false, migrated1912: true } });
    await page.waitForSelector('.flap-tile');
    await unlock(page);
    await page.waitForSelector('.say-prompt:not([hidden])', { timeout: 3000, state: 'attached' });
    ok(await page.evaluate(() => document.querySelector('.say-text').textContent === 'Say: This is sat. Tap t-.'), 'Station Board prompt path: "Say: This is sat. Tap t-."');
    ok((await ttsAll(page)).every((x) => !/sat/.test(x)), 'Station Board: the word is never sent to text to speech');
    await tapEl(page, page.locator('.flap-tile[data-target="0"]').first());
    await page.waitForTimeout(500);
    ok((await spelled(page)) === 'sat' && (await roundOf(page, 'board-game')) === 0, 'Station Board: a wrong tap leaves the round');
    for (const [i, w] of ['sit', 'it', 'mist'].entries()) {
      await tapEl(page, page.locator('.flap-tile[data-target="1"]'));
      await waitWord(page, w); await stable(page, w);
      ok((await spelled(page)) === w, `Station Board: round ${i + 2} spells ${w}`);
      if (i === 0) await shotOf(page, 'board-playing');
      await page.waitForTimeout(150);
    }
    await tapEl(page, page.locator('.flap-tile[data-target="1"]'));
    await page.waitForFunction(() => document.querySelector('.board-game').dataset.state === 'done', null, { timeout: 8000 }).catch(() => {});
    ok((await state(page, 'board-game')) === 'done', 'Station Board: four words reach done');
    ok(/Next|Finish/.test(await lastButton(page)), 'Station Board: the shell button reads Next or Finish');
    await shotOf(page, 'board-done');
    await idleCheck(page, ok, 'Station Board done');
    ok(errors.length === 0, 'Station Board play: errors ' + errors.join(' | '));
    await ctx.close();
  }
  // Recorded path.
  {
    const { ctx, page } = await open(browser, url, vp, { n: 5, type: 'board', games: ['board'], settings: { playSounds: true }, clipsPatch: { t: 'assets/audio/sounds/t.mp3' } });
    await page.waitForSelector('.flap-tile');
    await unlock(page);
    await tapEl(page, page.locator('.say-hear'));
    await page.waitForFunction(() => window.__events.some((e) => e.type === 'clip' && e.src === 't.mp3'), null, { timeout: 2500 }).catch(() => {});
    ok((await clips(page)).includes('t.mp3'), 'Station Board recorded path: t.mp3 played');
    await page.waitForTimeout(200);
    ok(await page.evaluate(() => document.querySelector('.say-text').textContent === 'Say: This is sat.'), 'Station Board recorded path: the prompt reads "Say: This is sat."');
    await ctx.close();
  }
  // Reduced motion: no flip.
  {
    const { ctx, page, errors } = await open(browser, url, vp, { n: 5, type: 'board', games: ['board'], reduced: true });
    await page.waitForSelector('.flap-tile');
    await page.waitForTimeout(600);
    let flips = 0;
    for (let i = 0; i < 4; i++) {
      await tapEl(page, page.locator('.flap-tile[data-target="1"]'));
      await page.waitForTimeout(500);
      flips += await page.evaluate(() => document.getAnimations().filter((a) => a.effect && /rotateX/.test(JSON.stringify(a.effect.getKeyframes()))).length);
      await page.waitForTimeout(700);
    }
    await page.waitForFunction(() => document.querySelector('.board-game').dataset.state === 'done', null, { timeout: 6000 }).catch(() => {});
    ok(flips === 0, `Station Board reduced: no flip animations (${flips})`);
    ok((await state(page, 'board-game')) === 'done', 'Station Board reduced: done');
    ok(errors.length === 0, 'Station Board reduced: errors ' + errors.join(' | '));
    await ctx.close();
  }
}

// The real data, no patch: the rotation table, the lesson cards and the short count of a shared slot.
export async function rotationChecks({ browser, url, ok, CUR }) {
  const ord = orderOf(CUR);
  const W = 'wagons', G = 'signals', B = 'board';
  const want = [[], [G], [W], [G, W], [B], [G], [W, B], [], [G, B], [W], [B], [G, W], [B], [G, B], [W], [B, G], [W]]; // 17 lessons (phase B)
  const gamesOf = (n) => middleFor(ord, n).filter((t) => TAP_GAMES.includes(t));
  for (let n = 1; n <= 17; n++) ok(gamesOf(n).join() === want[n - 1].join() && CUR.lessons[n - 1].games.join() === want[n - 1].join(), `rotation: lesson ${n} has ${want[n - 1].join('+') || 'no tap game'} in its middle (${gamesOf(n).join('+')})`);
  const vp = VIEWPORTS[0];
  for (const [n, type] of [[1, 'hunt'], [7, 'wagons']]) {
    const { ctx, page, errors } = await open(browser, url, vp, { n, type });
    await page.goto(url + `#/lesson/${n}`);
    await page.waitForSelector('.task-card');
    await page.waitForFunction(() => document.querySelectorAll('.screen').length === 1, null, { timeout: 4000 }).catch(() => {}); // the outgoing screen has left
    const cards = await page.locator('.task-card .card-name').allInnerTexts();
    const names = tasksFor(CUR.lessons[n - 1]).map((t) => t.name);
    ok(JSON.stringify(cards) === JSON.stringify(names) && !cards.includes('Barn Doors') && !cards.includes('Word Cars'), `lesson ${n}: the cards run ${names.join(', ')} (${cards.join(', ')})`);
    if (n === 7) await shotOf(page, 'lesson-7-cards');
    ok(errors.length === 0, `lesson ${n} cards: errors ${errors.join(' | ')}`);
    await ctx.close();
  }
  {
    const { ctx, page } = await open(browser, url, vp, { n: 7, type: 'signals', games: ['signals', 'board'] }); // a shared slot plays the short count
    await page.waitForSelector('.signal');
    await page.waitForTimeout(600);
    for (let r = 1; r <= 3; r++) { await tapEl(page, page.locator('.signal[data-target="1"]')); await page.waitForTimeout(r < 3 ? 1100 : 300); }
    await page.waitForFunction(() => document.querySelector('.signals').dataset.state === 'done', null, { timeout: 6000 }).catch(() => {});
    ok((await state(page, 'signals')) === 'done' && (await page.locator('.star-slot').count()) === 3, 'lesson 7: Green Light runs three rounds (the short count)');
    await ctx.close();
  }
}

// Auto-advance: a finished lesson game moves on by itself after its success moment (AUTO_MS 1.2 s). Parent-led tasks never do.
export async function autoAdvanceChecks({ browser, url, ok }) {
  const vp = VIEWPORTS[0];
  const hashOf = (page) => page.evaluate(() => location.hash);
  const play = async (page) => {
    await page.waitForSelector('.signal');
    await unlock(page);
    await page.waitForTimeout(600);
    for (let r = 1; r <= 5; r++) { await tapEl(page, page.locator('.signal[data-target="1"]')); await page.waitForTimeout(r < 5 ? 1100 : 100); }
    await page.waitForFunction(() => document.querySelector('.signals')?.dataset.state === 'done', null, { timeout: 6000 });
  };
  const live = (page) => page.evaluate(() => { window.__noAutoAdvance = false; });
  // (a) and (e): done, then the next task opens with no tap; Back goes to the lesson overview, and the game can be reopened and played again.
  for (const reduced of [false, true]) {
    const { ctx, page, errors } = await open(browser, url, vp, { n: 2, type: 'signals', games: ['signals'], reduced });
    const tag = `auto-advance${reduced ? ' (reduced motion)' : ''}`;
    await live(page);
    const here = await hashOf(page);
    await play(page);
    await page.waitForFunction((h) => location.hash !== h, here, { timeout: 3000 }).catch(() => {});
    const next = await hashOf(page);
    ok(next !== here && /#\/lesson\/2\/task\/\d+$/.test(next), `${tag}: a finished Green Light opens the next task by itself (${here} to ${next})`);
    await page.waitForSelector('.task-screen:not(.leaving) .task-head h1');
    ok((await page.locator('.screen:not(.leaving) .signals').count()) === 0, `${tag}: the next task is not the game`);
    await page.waitForTimeout(1500);
    ok((await hashOf(page)) === next, `${tag}: it moves on once, not twice`);
    await page.locator('.task-head .icon-btn').first().click();
    await page.waitForFunction(() => location.hash === '#/lesson/2', null, { timeout: 3000 }).catch(() => {});
    ok((await hashOf(page)) === '#/lesson/2', `${tag}: Back from the next task goes to the lesson overview (the router's Back is the parent screen)`);
    await page.evaluate((h) => { location.hash = h; }, here); // reopen the game from there
    await page.waitForSelector('.signal');
    ok((await state(page, 'signals')) === 'playing', `${tag}: the game can be played again`);
    await page.waitForTimeout(2000);
    ok((await hashOf(page)) === here, `${tag}: replaying does not advance until it is finished again`);
    ok(errors.length === 0, `${tag}: errors ` + errors.join(' | '));
    await ctx.close();
  }
  // (c) Again inside the 1.2 s cancels it.
  {
    const { ctx, page } = await open(browser, url, vp, { n: 2, type: 'signals', games: ['signals'] });
    await live(page);
    const here = await hashOf(page);
    await play(page);
    await page.click('.btn.again');
    await page.waitForTimeout(2500);
    ok((await hashOf(page)) === here && (await state(page, 'signals')) === 'playing', 'auto-advance: Again within the success moment cancels it and restarts the game');
    await ctx.close();
  }
  // Back inside the 1.2 s cancels it too (the previous page is shown and no later hop happens).
  {
    const { ctx, page } = await open(browser, url, vp, { n: 2, type: 'signals', games: ['signals'] });
    await live(page);
    await play(page);
    await page.locator('.task-head .icon-btn').first().click();
    await page.waitForTimeout(2500);
    ok((await hashOf(page)) === '#/lesson/2', 'auto-advance: Back within the success moment cancels it, no later hop (' + (await hashOf(page)) + ')');
    await ctx.close();
  }
  // (d) A parent-led task has no finished signal and never moves on by itself.
  {
    const { ctx, page } = await open(browser, url, vp, { n: 2, type: 'newLetter' });
    await live(page);
    const here = await hashOf(page);
    await page.waitForSelector('.task-screen');
    await page.waitForTimeout(4000);
    ok((await hashOf(page)) === here, 'auto-advance: a parent-led task (New Letter) stays until Next is pressed');
    await ctx.close();
  }
  // (b) Every lesson ends with Practicing Words and Ticket Check, so no lesson's last task is a game and the finish-screen route is not reachable by auto-advance alone; it is the same advance() as Next.
}

// Screenshots for looking at: each game at 390x844 and 360x640 (SHOTS=1).
const SHOT_VPS = [{ name: '390x844', width: 390, height: 844, deviceScaleFactor: 2 }, { name: '360x640', width: 360, height: 640, deviceScaleFactor: 2 }];
export async function screenshots({ browser, url }) {
  for (const vp of SHOT_VPS) {
    for (const g of SHOT_GAMES) {
      const { ctx, page } = await open(browser, url, vp, { n: g.n, type: g.type, games: [g.type], settings: { playSounds: false, migrated1912: true } });
      await page.waitForSelector(g.ready);
      await unlock(page);
      await page.waitForTimeout(1500);
      await shotOf(page, `${g.type}-${vp.name}`);
      if (g.after) { await g.after(page); await page.waitForTimeout(g.wait ?? 500); await shotOf(page, `${g.type}-${vp.name}-tap`); }
      await ctx.close();
    }
  }
}
const SHOT_GAMES = [
  { n: 2, type: 'signals', ready: '.signal', after: async (page) => { await tapEl(page, page.locator('.signal[data-target="1"]')); } },
  { n: 1, type: 'wagons', ready: '.parade-wagon', wait: 1000, after: async (page) => { for (let k = 0; k < 3; k++) await poke(page, T1 + ':not([style*="pointer-events"])', 0); } },
  { n: 5, type: 'board', ready: '.flap-tile', after: async (page) => { await tapEl(page, page.locator('.flap-tile[data-target="1"]')); } },
];

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const CUR = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/curriculum.json'), 'utf8'));
  let failures = 0, checks = 0;
  const ok = (c, m) => { checks++; if (!c) { failures++; console.error('FAIL: ' + m); } };
  const { server, url } = await startServer();
  const browser = await launch(await loadPlaywright());
  if (process.env.SHOTS) await screenshots({ browser, url });
  await signalChecks({ browser, url, ok, CUR });
  await wagonChecks({ browser, url, ok, CUR });
  await wagonCoupleChecks({ browser, url, ok });
  await boardChecks({ browser, url, ok });
  await rotationChecks({ browser, url, ok, CUR });
  await autoAdvanceChecks({ browser, url, ok });
  await browser.close(); server.close();
  console.log(`tap-games: ${checks - failures}/${checks} checks passed`);
  process.exit(failures ? 1 : 0);
}
