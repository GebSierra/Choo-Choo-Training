import { h, animate, icon } from '../dom.js';
import { glyphSvg } from '../glyphs.js';
import { accentOf } from '../theme.js';
import { speakButton } from '../components/speak-button.js';
import { tasksFor, lessonByNumber, targetsFor, soundPhrase, introParts, spellings } from '../lessons.js';
import { wordPartsOf } from '../order.js';
import { richText, letterText } from '../letters.js';
import { tipCard, nextTip, loadTips } from '../components/tip-card.js';
import { heartSvg } from './tasks/heart.js';
import { landscape } from './practice-world.js';
import { engineSvg, crateSvg, signalSvg, wagonSvg } from '../art/train2d.js';

// Little illustrations for the task cards, drawn from our own shapes and emoji.
function illustration(task, lesson, curriculum) {
  const s = curriculum.sounds[lesson.sound];
  const wrap = h('div', { class: 'card-art art-' + task.type });
  switch (task.type) {
    case 'review':
      lesson.review.slice(-2).forEach((g, i) => wrap.append(h('span', { class: 'flash', style: { '--r': (i % 2 ? 7 : -7) + 'deg' } }, glyphSvg(g, { color: accentOf(g) }))));
      break;
    case 'newLetter': wrap.append(h('span', { class: 'big-glyph' + (s.alt ? ' pair' : '') }, ...spellings(s).map((ch) => glyphSvg(ch, { color: '#fff' })))); break;
    case 'mouth': wrap.append(h('span', { class: 'play mouth-ic' }, icon('mouth', 44))); break;
    case 'heart': wrap.append(h('span', { class: 'heart-ic' }, heartSvg())); break;
    case 'sounds': wrap.append(h('span', { class: 'wave' }, h('i'), h('i'), h('i'), h('i'), h('i'))); break;
    case 'writing': wrap.append(h('span', { class: 'big-glyph ghost' + (s.alt ? ' pair' : '') }, ...spellings(s).map((ch) => glyphSvg(ch, { color: 'currentColor' }))), h('span', { class: 'pencil' }, '✏️')); break;
    case 'hunt': wrap.append(h('span', { class: 'art-train' }, engineSvg({ still: true }))); break;
    case 'signals': wrap.append(h('span', { class: 'art-sig' }, signalSvg())); break;
    case 'wagons': wrap.append(h('span', { class: 'art-wag' }, wagonSvg())); break;
    case 'board': wrap.append(h('span', { class: 'flap-board mini' }, h('span', { class: 'flap-tile' }), h('span', { class: 'flap-tile' }), h('span', { class: 'flap-tile' }))); break;
    case 'practice': wrap.append(h('span', { class: 'art-crate' }, crateSvg())); break;
    case 'check': wrap.append(h('span', { class: 'qmark' }, '?')); break;
  }
  return wrap;
}

export async function lessonScreen(ctx, n) {
  const { store, router, curriculum, speech } = ctx;
  const lesson = lessonByNumber(curriculum, n);
  if (!lesson || !store.isUnlocked(lesson.number)) { queueMicrotask(() => router.replace('/home')); return h('div'); }
  // A new lesson that is resting today (the pace limit) goes back Home, which shows the friendly card.
  if (store.isResting(lesson.number)) { ctx.restCard = lesson.number; queueMicrotask(() => router.replace('/home')); return h('div'); }
  const sound = curriculum.sounds[lesson.sound];
  const tasks = tasksFor(lesson);
  const done = store.lesson(lesson.number).tasksDone;
  const nextIndex = tasks.findIndex((t) => !done.includes(t.index));
  const accent = `var(--${sound.glyph})`;

  const header = h('header', { class: 'lo-head' },
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Back', onclick: () => router.back() }, icon('back', 28)),
    h('div', { class: 'lo-title' }, h('h1', {}, `Lesson ${lesson.number}`, store.isRedone(lesson.number) ? h('span', { class: 'lo-star', role: 'img', 'aria-label': 'Finished again' }, '★') : null), h('p', {}, richText(sound.blend ? `Today: two sounds glided together, as in ${sound.pairs.slice(0, 2).map((q) => q.asIn).filter((w, k, l) => l.indexOf(w) === k).join(' and ')}.` : sound.alt ? `Today: ${spellings(sound).join(' and ')} make the same sound, ${soundPhrase(sound)}.` : sound.pattern === 'split' ? `Today: the silent e, as in ${sound.forms[0].asIn}.` : sound.pattern === 'open' ? 'Today: vowels at the end of a word, as in go.' : sound.pattern ? 'Today: short and long vowels together.' : sound.part === 'ending' ? `Today: the word ending ${sound.parts[0].asIn ? '-' + sound.parts[0].asIn.slice(wordPartsOf(sound.parts[0].asIn).parts[0].length) : ''}, as in ${sound.parts[0].asIn}.` : sound.part === 'chunk' ? `Today: bigger words, as in ${sound.parts[0].asIn}.` : sound.part ? 'Today: endings and bigger words together.' : `Today: the sound ${soundPhrase(sound)}.${sound.hold === false && sound.doNotSay ? ` Quick, not “${sound.doNotSay.split(' ')[0]}”.` : ''}`, { every: true }))),
    speakButton({ speech, getParts: () => introParts(lesson, store), label: 'Hear the lesson intro', accent }));

  const cards = tasks.map((t, i) => {
    const isDone = done.includes(t.index);
    const targets = targetsFor(t, lesson);
    const chips = targets.map((c) => c.glyph
      ? h('span', { class: 'chip chip-glyph' }, glyphSvg(c.glyph, { color: accentOf(c.glyph) }))
      : h('span', { class: 'chip' }, letterText(c.text)));
    const card = h('button', { class: `task-card c-${t.color} ${t.dark ? 'dark-ink' : ''} ${isDone ? 'is-done' : ''}`, type: 'button', style: { '--i': i }, onclick: () => router.go(`/lesson/${lesson.number}/task/${t.index}`), 'aria-label': `${t.name}${isDone ? ', done' : ''}` },
      h('span', { class: 'card-num' }, String(i + 1)),
      isDone ? h('span', { class: 'card-tick' }, h('svg', { viewBox: '0 0 24 24', width: 22, height: 22, 'aria-hidden': 'true' }, h('path', { class: 'tick', d: 'M5 12.5l4.5 4.5L19 7.5', fill: 'none', stroke: '#fff', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }))) : null,
      illustration(t, lesson, curriculum),
      h('span', { class: 'card-body' }, h('span', { class: 'card-name' }, t.name), h('span', { class: 'card-label' }, t.label), h('span', { class: 'chips' }, chips)));
    return card;
  });

  const startLabel = nextIndex === -1 ? 'Do it again' : (done.length ? 'Continue lesson' : 'Start lesson');
  const start = h('button', { class: 'btn primary big start-btn', type: 'button', style: { background: `var(--${sound.glyph}-fill)` }, onclick: () => {
    if (nextIndex === -1) store.resetLessonTasks(lesson.number);
    router.go(`/lesson/${lesson.number}/task/${nextIndex === -1 ? 0 : tasks[nextIndex].index}`);
  } }, startLabel, icon('arrowRight', 24));

  // The lesson itself comes first: the steps, then the big Start button.
  // The steps are a row that scrolls sideways: a soft fade on the right edge shows there is more, and goes away at the end.
  const scroller = h('div', { class: 'cards-scroll' }, h('div', { class: 'cards' }, cards));
  const fade = h('span', { class: 'cards-fade', 'aria-hidden': 'true' });
  const wrap = h('div', { class: 'cards-wrap' }, scroller, fade);
  const edge = () => { wrap.classList.toggle('at-end', scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 8 || scroller.scrollWidth <= scroller.clientWidth + 8); };
  scroller.addEventListener('scroll', edge, { passive: true });
  requestAnimationFrame(edge);
  // A lesson with something the grown-up should know first: it is read here, before the activities, so nothing long shows during them.
  const note = sound.parentNote ? h('details', { class: 'lo-note' }, h('summary', {}, 'For you, before you start'), h('p', {}, richText(sound.parentNote))) : null;
  if (note) note.addEventListener('toggle', () => { if (note.open) note.scrollIntoView({ block: 'center' }); });
  // The same sky, hills and wooden signs as the activities (css "practice world"), in the colours of this lesson's world.
  const themed = !!lesson.world && store.settings.newPractice === true;
  const root = h('div', { class: 'lesson-overview' + (themed ? ' practice-world' : ''), dataset: themed ? { world: lesson.world } : {} }, themed ? landscape() : null, header, wrap, note, h('footer', { class: 'lo-foot' }, start));
  // "Did you know?": the first time this lesson is opened from the Home (not when coming back from a task), the tip card shows over
  // the steps and stays until its X is tapped. window.__noTips is the test/developer switch. Never on a task screen: the card
  // lives inside this screen and goes with it.
  if (ctx.lessonTipFor !== n && !window.__noTips) {
    ctx.lessonTipFor = n;
    // In the page, under the steps: it never lies over them.
    const tip = nextTip(store, await Promise.race([loadTips(), new Promise((r) => setTimeout(() => r([]), 400))])); // a slow connection never holds the lesson back
    if (tip) tipCard({ host: root, tip, gotIt: false, className: 'lesson-tip' });
  }
  cards.forEach((c, i) => animate(c, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: 140 + i * 40 }));
  return root;
}
