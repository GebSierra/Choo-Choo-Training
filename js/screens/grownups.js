import { h, icon } from '../dom.js';
import { fullscreenButton } from '../components/fullscreen-button.js';
import { WELCOME } from '../guide.js';
import { COACH_GUIDE, rowPieces } from '../coach.js';
import { characterPicker } from '../components/character-picker.js';
import { soundCard } from '../components/sound-card.js';
import { glyphSvg } from '../glyphs.js';
import { lessonList } from '../components/lesson-list.js';
import { sfx } from '../sfx.js';
import { accentOf } from '../theme.js';
import { APP_VERSION } from '../version.js';
import { richText } from '../letters.js';
import { soundPhrase } from '../lessons.js';
import { starSvg } from '../art.js';
import { NUMBER_WORDS, earnedLevels } from '../levels.js';
import { accountCard } from '../components/account-card.js';
import { kidSvg } from '../art/kid.js';
import { keepsakeButton } from '../components/keepsake.js';
import { worldKeepsake } from '../components/level-banner.js';
import { currentWorld, reachedWorlds, lessonsIn, worldDone } from '../worlds.js';
import { rideAgainCard, rideReady } from '../components/ride-again.js';
import { goToWorld } from '../visit.js';
import { readingProgress } from '../reading-count.js';
import { progressBody } from '../components/progress-card.js';

export const CLIP_CREDIT = "Letter sound clips are derived from Wikipedia's IPA vowel and consonant chart recordings, CC BY-SA 3.0, obtained via github.com/joshstephenson/PhoneticFlashCards, trimmed and loudness-normalized.";

export const WHISTLE_CREDIT = 'The train whistle sound is a toy train whistle from Pixabay (Pixabay licence: free to use in apps, no credit required).';

// The screens the owner can try before they go live (prototype 2): route key and button label.
const PREVIEWS = [['tip', 'Did you know? card'], ['gateway', 'World gateway'], ['proto-f', 'New lesson: f (eight steps)'], ['proto-play', 'Sound play (Stage 1)'], ['proto-placement', 'Placement check'], ['proto-heart', 'Heart word: the']];

// Parent area. Reached only through the hold gate on Home (ctx.gate), and expires after ten minutes.
const folds = {}; // which rows of the menu are open, for this page session only (all start closed)

export function grownupsScreen(ctx) {
  const { store, router, curriculum, speech } = ctx;
  if (!ctx.gate || Date.now() - ctx.gate.openedAt > 10 * 60 * 1000) { queueMicrotask(() => router.replace('/home')); return h('div'); }
  ctx.guOpenedAt = ctx.gate.openedAt; // the previews send the grown-up back here, within the same ten minutes
  ctx.gate = null; // one visit per hold: Back then history.back() cannot re-enter

  // ---- lessons and checkpoints, grouped by world then unit, only the current world open (js/components/lesson-list.js) ----
  const lessonsBox = lessonList({ store, curriculum, grouped: true }).el;

  // ---- worlds the child has reached, each one a button that opens it on the Home (a look back and practice, js/visit.js; nothing is recorded) ----
  const reached = reachedWorlds(store, curriculum), curW = currentWorld(store, curriculum);
  const worldsBox = reached.length > 1 ? [
    h('p', { class: 'gu-note' }, 'Open a world your child has reached to look at its stations or practice a lesson again. Nothing is recorded while you look back.'),
    h('div', { class: 'gu-wlist' }, ...reached.map((w) => {
      const ls = lessonsIn(curriculum, w.id), done = ls.filter((l) => store.isDone(l.number)).length, isCur = curW && curW.id === w.id;
      return h('div', { class: 'gu-wrow' + (isCur ? ' is-current' : ''), dataset: { world: w.id }, style: { '--wc': w.color } },
        h('span', { class: 'gu-world-dot', style: { background: w.color }, 'aria-hidden': 'true' }, String(w.n)),
        h('div', { class: 'gu-row-text' }, h('strong', {}, w.name, isCur ? h('span', { class: 'gu-wtag' }, 'Current') : null), h('span', { class: 'gu-sub' }, `${done} of ${ls.length} lessons done`)),
        h('button', { class: 'btn small world-go', type: 'button', dataset: { world: w.id }, 'aria-label': `Go to ${w.name}`, onclick: () => goToWorld(ctx, w.id) }, 'Go to this world'),
        worldDone(store, curriculum, w.id) ? keepsakeButton({ filename: 'world.png', options: () => worldKeepsake(store, curriculum, { after: Math.max(...ls.map((l) => l.number)) }) }) : null);
    }))] : null;

  // ---- reset (its own "Start over" row, the last one) ----
  const resetBox = h('div', { class: 'gu-reset' });
  const paintReset = (confirming) => {
    resetBox.replaceChildren(confirming
      ? h('div', { class: 'gu-confirm', role: 'alertdialog', 'aria-label': 'Confirm reset' },
        h('p', {}, 'Reset all progress? Every lesson goes back to the start.'),
        h('div', { class: 'gu-actions' },
          h('button', { class: 'btn ghost small', type: 'button', onclick: () => paintReset(false) }, 'Cancel'),
          h('button', { class: 'btn small danger', type: 'button', onclick: () => { store.resetAll(); router.go('/home'); } }, 'Reset')))
      : h('button', { class: 'btn ghost small', type: 'button', onclick: () => paintReset(true) }, 'Reset all progress'));
  };
  paintReset(false);

  // ---- the child's figure and name (the character creator) ----
  const picker = characterPicker({ store, mode: 'grownups', onSave: () => { paintHero(); refresh(); } });

  // ---- voice ----
  const select = h('select', { class: 'gu-select', 'aria-label': 'Voice', onchange: () => { store.setSetting('voiceURI', select.value); refresh(); } });
  const paintVoices = () => {
    const vs = speech.voices();
    select.replaceChildren(...(vs.length ? vs.map((v) => h('option', { value: v.voiceURI }, v.name)) : [h('option', { value: '' }, 'Default voice')]));
    if (store.settings.voiceURI && vs.some((v) => v.voiceURI === store.settings.voiceURI)) select.value = store.settings.voiceURI;
  };
  paintVoices();
  const voiceTimer = setTimeout(() => { paintVoices(); refresh(); }, 900);
  const rateOut = h('output', {}, `${Number(store.settings.rate).toFixed(2)}`);
  const rate = h('input', { type: 'range', min: 0.7, max: 1.1, step: 0.05, value: store.settings.rate, 'aria-label': 'Speaking speed', class: 'gu-range', oninput: () => { store.setSetting('rate', Number(rate.value)); rateOut.textContent = Number(rate.value).toFixed(2); refresh(); } });
  const toggle = h('button', { class: 'gu-switch', type: 'button', role: 'switch', 'aria-checked': String(store.settings.autoSpeak), 'aria-label': 'Speak automatically when a task opens', onclick: () => { const v = !store.settings.autoSpeak; store.setSetting('autoSpeak', v); toggle.setAttribute('aria-checked', String(v)); } }, h('i'));
  const fullSwitch = h('button', { class: 'gu-switch', type: 'button', role: 'switch', 'aria-checked': String(!!store.settings.fullInstructions), 'aria-label': 'Always show full instructions', onclick: () => { const v = !store.settings.fullInstructions; store.setSetting('fullInstructions', v); fullSwitch.setAttribute('aria-checked', String(v)); refresh(); } }, h('i'));
  const test = h('button', { class: 'btn small', type: 'button', onclick: () => speech.say([{ tts: 'moon, apple, sun' }]) }, icon('speaker', 20), 'Test voice');

  // ---- sound effects ----
  const sfxOn = () => store.settings.sfx !== false;
  const sfxSwitch = h('button', { class: 'gu-switch', type: 'button', role: 'switch', 'aria-checked': String(sfxOn()), 'aria-label': 'Play sounds', onclick: () => { store.setSetting('sfx', !sfxOn()); sfxSwitch.setAttribute('aria-checked', String(sfxOn())); sfxTest.disabled = !sfxOn(); refresh(); } }, h('i'));
  const sfxOut = h('output', {}, `${Math.round((store.settings.sfxVolume ?? 0.6) * 100)}%`);
  const sfxRange = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: store.settings.sfxVolume ?? 0.6, 'aria-label': 'Sound effects volume', class: 'gu-range', oninput: () => { store.setSetting('sfxVolume', Number(sfxRange.value)); sfxOut.textContent = `${Math.round(Number(sfxRange.value) * 100)}%`; } });
  const sfxTest = h('button', { class: 'btn small', type: 'button', disabled: !sfxOn(), onclick: () => sfx.play('lesson') }, icon('speaker', 20), 'Test sound');

  // ---- the theme song ----
  const musicOn = () => store.settings.music !== false;
  const musicSwitch = h('button', { class: 'gu-switch', type: 'button', role: 'switch', 'aria-checked': String(musicOn()), 'aria-label': 'Music', onclick: () => { store.setSetting('music', !musicOn()); musicSwitch.setAttribute('aria-checked', String(musicOn())); refresh(); } }, h('i'));

  // ---- clips ----
  const clipList = h('div', { class: 'gu-list' });
  const paintClips = (status) => clipList.replaceChildren(...Object.keys(curriculum.sounds).filter((k) => curriculum.sounds[k].clip).map((k) => h('div', { class: 'gu-row slim' },
    h('span', { class: 'gu-glyph' }, glyphSvg(k, { color: accentOf(k), label: 'sound clip' })),
    h('div', { class: 'gu-row-text' }, h('span', { class: 'gu-sub' }, richText(soundPhrase(curriculum.sounds[k])))),
    h('span', { class: 'gu-pill ' + (status && status[k] ? 'ok' : 'no') }, status ? (status[k] ? 'found' : status[k] === false ? 'missing' : 'unknown') : 'checking'))));
  paintClips(null);
  speech.checkClips().then(paintClips).catch(() => paintClips({}));

  // ---- levels: each built level, with Play again once it is earned; the rest are listed as coming later ----
  const earnedIds = new Set(earnedLevels(curriculum, store).map((v) => v.id));
  const levelRows = (curriculum.levels || []).map((v) => {
    const name = `Level ${NUMBER_WORDS[v.n - 1]}`;
    if (v.after === null) return h('div', { class: 'gu-level off', 'data-level': v.id }, h('span', { class: 'gu-glyph' }, starSvg()), h('div', { class: 'gu-row-text' }, h('strong', {}, name), h('span', { class: 'gu-sub' }, 'Coming later')));
    const earned = earnedIds.has(v.id);
    return h('div', { class: 'gu-level' + (earned ? '' : ' off'), 'data-level': v.id },
      h('span', { class: 'gu-glyph' }, starSvg()),
      h('div', { class: 'gu-row-text' }, h('strong', {}, name), h('span', { class: 'gu-sub' }, `Sounds: ${v.needs.join(' ')}`), h('span', { class: 'gu-sub' }, earned ? 'Earned' : `Earned when lesson ${v.after} is done`)),
      earned ? h('button', { class: 'btn small level-replay', type: 'button', 'data-level': v.id, 'aria-label': `Play ${name} again`, onclick: () => { ctx.replayLevel = v.id; router.go('/home'); } }, 'Play again') : null);
  });

  // Every row carries a small round icon (js/dom.js).
  const ICONS = { Progress: 'chart', 'Name and look': 'child', 'New lessons per day': 'clock', 'All lessons': 'lessons', 'Placement check': 'eye', Worlds: 'external', Levels: 'star', 'Ride again': 'redo', Voice: 'speaker', 'Sounds and music': 'speaker', Instructions: 'help', 'Full screen': 'expand', 'How to coach each step': 'adult', 'The thinking behind this app': 'help', 'All the sounds': 'lessons', 'Install the app': 'download', 'Recorded sounds': 'speaker', Developer: 'code', Previews: 'eye', 'Start over': 'redo' };
  const titled = (title) => [h('span', { class: 'gu-ic', 'aria-hidden': 'true' }, icon(ICONS[title] || 'help', 22)), h('span', { class: 'gu-title' }, title)];
  const sec = (title, ...kids) => h('section', { class: 'gu-card' }, h('h2', { class: 'gu-h2' }, ...titled(title)), ...kids);
  // The menu: a heading, then one white card of rows. A row opens in place; its small second line shows the choice in force now, so most visits need no tap.
  const menu = (title, ...rows) => [h('h2', { class: 'gu-group' }, title), h('div', { class: 'gu-menu', dataset: { menu: title } }, ...rows.filter(Boolean))];
  const values = []; // the second lines, painted again after any change
  const refresh = () => values.forEach((paint) => paint());

  // ---- the header card: the child's figure, name and where they are ----
  const hero = h('section', { class: 'gu-hero', 'aria-label': 'Your child' });
  function paintHero() {
    const ch = store.character(), total = curriculum.lessons.length, n = store.currentLesson(total), w = currentWorld(store, curriculum), stars = earnedLevels(curriculum, store).length;
    const summary = [n ? `Lesson ${n} of ${total}` : `All ${total} lessons done`, w && w.name, stars ? `${stars} gold star${stars === 1 ? '' : 's'}` : 'No gold stars yet'].filter(Boolean).join(' · ');
    hero.replaceChildren(h('div', { class: 'gu-hero-fig' }, kidSvg({ ...ch, pose: 'wave', still: true })), h('div', { class: 'gu-hero-text' }, h('strong', {}, ch.name || 'Your child'), h('span', { class: 'gu-hero-sum' }, summary), h('span', { class: 'gu-hero-read' }), h('span', { class: 'gu-hero-chips', 'aria-label': 'Letters learned' })));
    readingProgress(store, curriculum).then((p) => {
      const rd = hero.querySelector('.gu-hero-read'), cp = hero.querySelector('.gu-hero-chips');
      if (!rd) return;
      rd.textContent = `Can read ${p.words} words` + (p.hearts ? `, plus ${p.hearts} heart word${p.hearts === 1 ? '' : 's'}` : ''); rd.dataset.words = String(p.words); rd.dataset.hearts = String(p.hearts);
      cp.replaceChildren(...p.chips.map((c) => h('i', { class: 'gu-chip' }, c)));
    });
  }
  paintHero();

  // ---- pace: how many new lessons a day (settings.perDay) ----
  const PACE = [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [0, 'No limit']];
  const paceBtns = PACE.map(([v, label]) => h('button', { class: 'btn small ghost', type: 'button', dataset: { perday: String(v) }, 'aria-pressed': String(store.settings.perDay === v), onclick: () => { store.setSetting('perDay', v); paceBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.perday === String(v)))); refresh(); } }, label));

  // ---- developer mode: tap the version line 7 times within 3 s (the owner's switch; hidden from everyone else) ----
  let taps = [];
  const toast = (msg) => { const t = h('div', { class: 'gu-toast', role: 'status' }, msg); document.body.append(t); setTimeout(() => t.remove(), 2200); };
  const devSwitch = (key, label) => {
    const b = h('button', { class: 'gu-switch', type: 'button', role: 'switch', 'aria-checked': String(!!store.settings[key]), 'aria-label': label, dataset: { dev: key }, onclick: () => { store.setSetting(key, !store.settings[key]); b.setAttribute('aria-checked', String(!!store.settings[key])); } }, h('i'));
    return b;
  };
  const devBox = h('div', { class: 'gu-devbox' });
  const paintDev = () => {
    // The box joins the page only while developer mode is on, so the page is exactly as before when it is off.
    if (store.settings.dev !== true) { devBox.remove(); return; }
    if (!devBox.isConnected && bodyEl) bodyEl.querySelector('.gu-version').before(devBox);
    devBox.replaceChildren(sec('Developer',
      h('div', { class: 'gu-field inline' }, h('span', {}, 'Open every lesson'), devSwitch('devOpenAll', 'Open every lesson')),
      h('div', { class: 'gu-field inline' }, h('span', {}, 'Ignore daily limit'), devSwitch('devNoLimit', 'Ignore daily limit')),
      h('div', { class: 'gu-field inline' }, h('span', {}, 'New practice look'), devSwitch('newPractice', 'New practice look')),
      h('p', { class: 'gu-note' }, 'Progress is not changed by these. Lessons finished now are still recorded.'),
      h('h3', { class: 'gu-h3' }, 'Look at a world'),
      h('div', { class: 'gu-devworlds' }, ...(curriculum.worlds || []).map((w) => h('button', { class: 'btn small ghost', type: 'button', dataset: { world: w.id }, onclick: () => router.go(`/world/${w.id}`) }, w.id))),
      h('button', { class: 'btn small ghost dev-off', type: 'button', onclick: () => { store.setSetting('dev', false); paintDev(); toast('Developer mode off'); } }, 'Turn off developer mode')),
      previewsFold()); // the prototypes are for the owner: they show only in developer mode
  };
  const versionLine = h('p', { class: 'gu-version', onclick: () => {
    const now = Date.now(); taps = [...taps.filter((t) => now - t < 3000), now];
    if (taps.length >= 7) { taps = []; store.setSetting('dev', store.settings.dev !== true); paintDev(); toast(`Developer mode ${store.settings.dev ? 'on' : 'off'}`); }
  } }, `Choo Choo Training version ${APP_VERSION}`);
  let bodyEl = null;

  const fsBtn = fullscreenButton({ label: true, className: 'btn small fs-row' });
  // One row. value: the choice in force now (a function, so it can be painted again). A row stays as the grown-up left it until the page closes.
  const fold = (title, value, ...kids) => {
    const id = 'gu-fold-' + title.toLowerCase().replace(/\W+/g, '-'), val = h('span', { class: 'gu-val' });
    const paint = () => { val.textContent = value ? value() : ''; val.hidden = !val.textContent; };
    paint(); values.push(paint);
    const body = h('div', { class: 'gu-fold-body', id, hidden: !folds[title] }, ...kids);
    const head = h('button', { class: 'gu-fold', type: 'button', 'aria-expanded': String(!!folds[title]), 'aria-controls': id, onclick: () => {
      folds[title] = !folds[title];
      head.setAttribute('aria-expanded', String(folds[title]));
      body.hidden = !folds[title];
    } }, h('span', { class: 'gu-fold-title' }, titled(title)[0], h('span', { class: 'gu-fold-words' }, titled(title)[1], val)), icon('chevronDown', 24));
    return h('section', { class: 'gu-card' }, h('h3', { class: 'gu-h2' }, head), body);
  };
  const previewsFold = () => fold('Previews', null, h('p', { class: 'gu-note' }, 'Try new screens before they go live.'), h('div', { class: 'gu-previews' }, ...PREVIEWS.map(([key, label]) => h('button', { class: 'btn small preview-btn', type: 'button', dataset: { preview: key }, onclick: () => router.go(key === 'proto-f' ? '/proto/f' : key === 'proto-heart' ? '/proto/heart' : key === 'proto-play' ? '/proto/play' : key === 'proto-placement' ? '/proto/placement' : '/preview/' + key) }, label))));
  // Rows with their own class keep it on the section, for the screens that look for them.
  const named = (cls, el) => { if (el) el.classList.add(cls); return el; };
  const onOff = (v) => (v ? 'on' : 'off');
  const voiceName = () => (select.selectedOptions[0] ? select.selectedOptions[0].textContent : '');
  const starsNow = earnedLevels(curriculum, store).length;
  const root = h('div', { class: 'grownups' },
    h('header', { class: 'gu-head' }, h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Back to the path', onclick: () => router.go('/home') }, icon('back', 28)), h('h1', {}, 'Grownups')),
    h('div', { class: 'gu-body' },
      hero,
      ...menu('Your child',
        fold('Progress', () => 'Worlds, stars and dates', ...progressBody({ curriculum, store })), // the journey board and a short summary for each world
        fold('Name and look', () => store.character().name || 'No name yet', picker)),
      ...menu('Lessons',
        fold('New lessons per day', () => (store.settings.perDay ? `${store.settings.perDay} a day` : 'No limit'), h('div', { class: 'gu-choices', role: 'group', 'aria-label': 'New lessons per day' }, ...paceBtns), h('p', { class: 'gu-note' }, 'Short, daily practice works better than long sessions.')),
        fold('All lessons', () => 'See them, or unlock one early', h('p', { class: 'gu-note' }, 'Each station opens when the one before it is finished. Unlock opens a lesson early.'), lessonsBox),
        h('section', { class: 'gu-card' }, h('h3', { class: 'gu-h2' }, h('button', { class: 'gu-fold gu-place-btn', type: 'button', onclick: () => router.go('/proto/placement') }, h('span', { class: 'gu-fold-title' }, titled('Placement check')[0], h('span', { class: 'gu-fold-words' }, titled('Placement check')[1], h('span', { class: 'gu-val' }, 'Find the right starting lesson'))), icon('chevronDown', 24)))),
        worldsBox && named('gu-worlds', fold('Worlds', () => 'Go back to a finished world', ...worldsBox)),
        fold('Levels', () => `${starsNow} gold star${starsNow === 1 ? '' : 's'}`, h('p', { class: 'gu-note' }, 'Each level adds a special car to the train and a gold star.'), h('div', { class: 'gu-list' }, ...levelRows)),
        fold('Ride again', () => (store.lapActive() ? `Ride ${store.ride} is under way` : rideReady(store, curriculum) ? 'Start again from the first letter' : 'Opens after World 1'), rideAgainCard({ store, curriculum, router, enabled: rideReady(store, curriculum) || store.lapActive(), className: 'in-grownups' }))),
      ...menu('Sound and screen',
        fold('Voice', () => [voiceName(), `speed ${Number(store.settings.rate).toFixed(2)}`].filter(Boolean).join(', '),
          h('label', { class: 'gu-field' }, h('span', {}, 'Voice (US English)'), select), h('label', { class: 'gu-field' }, h('span', {}, 'Speed ', rateOut), rate), test,
          h('div', { class: 'gu-field inline' }, h('span', {}, 'Speak automatically'), toggle),
          h('p', { class: 'gu-note' }, speech.hasSynth ? 'The voice comes from your phone. If a voice sounds robotic, pick another one here.' : 'This browser has no text to speech.')),
        fold('Sounds and music', () => `Sounds ${onOff(sfxOn())}, music ${onOff(musicOn())}`,
          h('div', { class: 'gu-field inline' }, h('span', {}, 'Play sounds'), sfxSwitch), h('label', { class: 'gu-field' }, h('span', {}, 'Volume ', sfxOut), sfxRange), sfxTest,
          h('p', { class: 'gu-note' }, 'Little musical sounds when something is finished: a star, a train at its station, a lesson done. They never say a letter or a word, and there is no sound for a wrong touch.'),
          h('div', { class: 'gu-field inline' }, h('span', {}, 'Music'), musicSwitch),
          h('p', { class: 'gu-note' }, 'The theme song plays once when the railway opens.')),
        fold('Instructions', () => (store.settings.fullInstructions ? 'Full instructions' : 'Short strip under the activity'),
          h('div', { class: 'gu-field inline' }, h('span', {}, 'Always show full instructions'), fullSwitch),
          h('p', { class: 'gu-note' }, 'Off: a small strip under each activity shows what to say, and one tap shows what to say if your child misses. On: both always show, which leaves the activity less room.')),
        fsBtn && fold('Full screen', () => 'Hide the phone bars', fsBtn, h('p', { class: 'gu-note' }, 'It stays on while you move between lessons.'))),
      ...menu('Help',
        fold('How to coach each step', () => 'What the strip means', ...COACH_GUIDE.flatMap((g) => [h('h3', { class: 'gu-h3' }, g.title), ...g.body.map((t) => h('p', { class: 'gu-para' }, rowPieces(t).map((p) => (p.say !== undefined ? h('strong', {}, '“', p.say, '”') : p.tap !== undefined ? h('strong', {}, p.tap) : p.text))))])),
        fold('The thinking behind this app', () => 'Why it teaches this way', ...WELCOME.slice(1).flatMap((pg) => [h('h3', { class: 'gu-h3' }, pg.title), ...pg.body.map((t) => h('p', { class: 'gu-para' }, t))])),
        fold('All the sounds', () => 'How to say each one', ...Object.values(curriculum.sounds).map((s) => soundCard(s))),
        fold('Install the app', () => 'Works offline', h('p', {}, 'Chrome on Android: open the menu, then Add to Home screen, then Install. Edge on Android: open the menu, then Add to phone, then Install. It works offline after the first visit.')),
        fold('Recorded sounds', () => 'Recordings and credits', clipList, h('p', { class: 'gu-note' }, 'Isolated sounds play from recordings, never from the phone voice. A sound with no recording shows a line for you to say instead ("Say: mmm"). To use your own voice, follow the recording steps.'), h('p', { class: 'gu-note' }, 'Recording steps: see docs/RECORDING.md in the repo.'), h('p', { class: 'gu-credit' }, CLIP_CREDIT), h('p', { class: 'gu-credit' }, WHISTLE_CREDIT))),
      ...menu(ctx.account && ctx.account.configured ? 'Account' : 'Reset',
        accountCard(ctx.account, store),
        named('gu-startover', fold('Start over', () => 'Reset every lesson', h('p', { class: 'gu-note' }, "Takes every lesson back to the beginning. Your settings and your child's figure stay."), resetBox))),
      // Developer and Previews join here, in developer mode only (paintDev)
      versionLine));
  bodyEl = root.querySelector('.gu-body');
  paintDev();
  root.cleanup = () => clearTimeout(voiceTimer);
  return root;
}
