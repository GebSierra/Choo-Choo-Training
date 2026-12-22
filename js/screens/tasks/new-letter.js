import { newSoundScript, newForms } from '../../coach.js';
import { h, animate } from '../../dom.js';
import { glyphSvg, drawIn } from '../../glyphs.js';
import { slideTrack } from '../../components/slide-track.js';
import { soundCard } from '../../components/sound-card.js';
import { letterText } from '../../letters.js';
import { picture } from '../../components/picture.js';
import { accentOf } from '../../theme.js';
import { introParts } from '../../lessons.js';

// Task 2: the new letter, its sound card, the slide track and the example pictures.
export function build({ lesson, sound, speech, store }) {
  const accent = accentOf(sound.glyph);
  // c and k: one sound, two spellings. Both letters sit in the one card, drawn in turn.
  const letters = [sound.glyph, ...(sound.alt || [])];
  const gs = letters.map((ch) => glyphSvg(ch, { color: accent, label: 'new letter' }));
  const draw = () => gs.forEach((x, i) => drawIn(x, { delay: i * 700 }));
  gs.forEach((x, i) => drawIn(x, { delay: 300 + i * 700 })); // started now, not in onShow: the hidden first frame must be there from the start
  const card = h('button', { class: 'letter-card big tappable' + (gs.length > 1 ? ' pair' : ''), type: 'button', 'aria-label': 'Watch the letter being written', onclick: draw }, ...gs);
  const tiles = h('div', { class: 'word-strip' }, sound.words.map((w) => {
    const t = h('button', { class: 'word-tile', type: 'button', 'aria-label': w.word, onclick: () => { speech.say([{ tts: w.word }]); animate(t, [{ transform: 'scale(1)' }, { transform: 'scale(.94)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 260 }); } },
      h('span', { class: 'pic' }, picture(w)), h('span', { class: 'word' }, letterText(w.word, { tint: sound.glyph, level: lesson.number })));
    return t;
  }));
  const track = slideTrack({ letter: sound.glyph });
  const forms = newForms(sound);
  let at = 0;
  const el = h('div', { class: 'new-letter' }, card, soundCard(sound, { lead: true }), track, tiles);
  const mark = () => el.querySelectorAll('.blend-rows li').forEach((li, i) => li.classList.toggle('now', forms.length > 1 && i === at)); // the row the strip is about
  mark();
  return {
    el,
    parts: () => introParts(lesson, store),
    script: () => newSoundScript(sound, at),
    lastStep: () => at === forms.length - 1,
    next: () => { if (at < forms.length - 1) { at++; mark(); return true; } return false; },
    cleanup: () => track.cleanup(),
    again: () => { at = 0; mark(); draw(); speech.say(introParts(lesson, store)); },
  };
}
