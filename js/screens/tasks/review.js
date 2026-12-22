import { reviewScript } from '../../coach.js';
import { h, icon } from '../../dom.js';
import { glyphSvg, drawIn } from '../../glyphs.js';
import { slideTrack } from '../../components/slide-track.js';
import { soundCard } from '../../components/sound-card.js';
import { accentOf } from '../../theme.js';

// Task 1: slide each review letter and say its sound.
export function build({ lesson, curriculum, speech, refresh }) {
  // A card the grown-up had to help with ("Missed?" or "Show the sound") comes back once at the end: the delayed second try of direct instruction.
  const base = lesson.review;
  let keys = [...base], i = 0;
  const holder = h('div', { class: 'review-body' });
  const dots = h('div', { class: 'review-count' });
  const el = h('div', { class: 'review' }, dots, holder);
  const sound = () => curriculum.sounds[keys[i]];
  // A sound with several versions (st and ft) shows them in turn from lesson to lesson.
  const version = () => lesson.number + base.indexOf(keys[i]);
  const glyph = () => { const s = sound(); return s.blend ? s.pairs[version() % s.pairs.length].g : s.glyph; };
  let track = null, revealed = false;

  // Retrieval first: the answer (the sound card and the recording) stays hidden until the grown-up taps "Show the sound" after the
  // child has tried, or presses Again.
  function reveal() {
    if (revealed) return;
    revealed = true;
    const slot = holder.querySelector('.review-help');
    if (slot) slot.replaceWith(soundCard(sound()));
    el.dataset.revealed = '1';
    refresh();
  }
  const drawDots = () => dots.replaceChildren(...(keys.length > 1 ? keys.map((k, j) => h('i', { class: j === i ? 'on' : '' })) : []));
  const comeBack = () => { if (i < base.length && !keys.slice(base.length).includes(keys[i])) keys.push(keys[i]); drawDots(); };
  function show() {
    revealed = false;
    el.dataset.revealed = '0';
    const s = sound();
    if (track) track.cleanup();
    holder.replaceChildren();
    const g = glyphSvg(glyph(), { color: accentOf(s.glyph), label: 'review letter' });
    track = slideTrack({ letter: glyph() });
    holder.append(h('div', { class: 'letter-card' }, g), track, h('button', { class: 'btn small ghost review-help', type: 'button', onclick: () => { comeBack(); reveal(); } }, icon('speaker', 20), s.part || s.pattern ? 'Show it' : 'Show the sound'));
    drawDots();
    drawIn(g, { per: 380 });
    refresh();
  }
  show();
  return {
    el,
    // A word part (World 6: an ending, or the two pieces of a bigger word) is not a sound and has no picture word: the phone says only a question, never the part itself.
    parts: () => (sound().part || sound().pattern ? (revealed ? [] : [{ tts: sound().pattern ? 'What is this pattern?' : 'What is this word part?' }]) : revealed ? [{ clip: sound().glyph }, ...(sound().words[0] ? [{ tts: sound().words[0].word }] : [])] : [{ tts: 'What sound does this letter make?' }]),
    onMissed: () => { comeBack(); reveal(); }, // the card shows the sound, too
    script: () => reviewScript(sound(), version()), // taught before: the child goes first
    again: () => { show(); reveal(); },
    cleanup: () => track.cleanup(),
    next: () => { if (i < keys.length - 1) { i++; show(); return true; } return false; },
  };
}
