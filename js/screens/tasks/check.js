import { checkScript, olderQuestion } from '../../coach.js';
import { h } from '../../dom.js';
import { glyphSvg } from '../../glyphs.js';
import { letterText, richText } from '../../letters.js';
import { accentOf } from '../../theme.js';
import { checkPrompt, checkQuestions } from '../../lessons.js';
import { picture } from '../../components/picture.js';
import { shuffle } from '../../components/game-kit.js';

// Ticket Check: big cards, one question at a time. A lesson asks about today's sound, then two older ones, then gives a word to read; a stop asks one question.
// Nothing tells the child right or wrong: the grown-up judges. A question the child missed ("Missed?") comes back once at the end.
export function build({ lesson, sound, speech, store, curriculum, checkpoint, refresh }) {
  const base = checkpoint ? [{ q: lesson.quickCheck, key: null }] : checkQuestions(curriculum, lesson, olderQuestion);
  const list = [...base];
  let i = 0, cards = [], prompted = null;
  const dots = h('div', { class: 'review-count' });
  const prompt = h('h2', { class: 'check-prompt' });
  const opts = h('div', { class: 'opts' });
  const el = h('div', { class: 'check' }, dots, prompt, opts);
  const cur = () => list[i];
  const drawDots = () => dots.replaceChildren(...(list.length > 1 ? list.map((_, k) => h('i', { class: k === i ? 'on' : '' })) : []));
  // An older question is read by the grown-up from the strip; on the screen it is the same short line in every lesson.
  const promptOf = (q) => (q.prompt ? checkPrompt(q, store) : { text: q.promptText, parts: [{ tts: q.name ? 'What sound?' : q.kind === 'read' ? 'Read this word.' : 'Listen to your grown-up. Then touch the letter.' }] });
  function show() {
    const { q } = cur();
    prompted = promptOf(q);
    prompt.replaceChildren(h('span', {}, richText(prompted.text, { every: true })));
    cards = shuffle(q.options).map((o) => {
      const face = q.kind === 'read' ? h('span', { class: 'opt-read' }, letterText(o.word, { level: lesson.number })) : o.glyph
        ? h('span', { class: 'opt-glyph' }, glyphSvg(o.glyph, { color: accentOf(o.glyph), label: 'letter choice' }))
        : h('span', { class: 'opt-pic' }, picture(o), h('span', { class: 'word' }, letterText(o.word, { level: lesson.number })));
      const b = h('button', { class: 'opt-card', type: 'button', 'aria-pressed': 'false', 'aria-label': o.glyph ? 'letter choice' : o.word, onclick: () => {
        cards.forEach((c) => { c.classList.toggle('picked', c === b); c.setAttribute('aria-pressed', String(c === b)); });
      } }, face);
      return b;
    });
    opts.className = 'opts n' + cards.length;
    opts.replaceChildren(...cards);
    drawDots();
    refresh();
  }
  show();
  return {
    el,
    parts: () => prompted.parts,
    script: () => checkScript(cur().q, cur().key ? curriculum.sounds[cur().key] : sound, curriculum.sounds),
    onMissed: () => { if (!checkpoint && i < base.length && !list.slice(base.length).includes(cur())) { list.push(cur()); drawDots(); } },
    lastStep: () => i === list.length - 1,
    next: () => { if (i < list.length - 1) { i++; show(); return true; } return false; },
    again: () => { cards.forEach((c) => { c.classList.remove('picked'); c.setAttribute('aria-pressed', 'false'); }); speech.say(prompted.parts); },
  };
}
