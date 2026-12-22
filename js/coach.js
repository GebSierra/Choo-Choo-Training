// Every line a grown-up is asked to say or do, in one place and one format (docs/DIRECT-INSTRUCTION.md).
//
// The lines sit in a small strip under the activity and never cover it, so they are short: two to four, plus the
// correction, which takes their place when the grown-up taps "Missed?". A script is a string of rows, one per line: "Label: text".
//   "words in double quotes"  the grown-up says exactly these words out loud (drawn in bold)
//   [words in brackets]       a button to tap on the screen
//   (words in parentheses)    the answer to listen for
// Everything else is something to do.
//
// Direct instruction gives two shapes, and every screen uses one of them:
//   something NEW       My turn, Together, Your turn
//   something TAUGHT    Ask (and Then): the child tries first, with no help. If right: praise that says what was right
// "If missed" always does the same: tell it, say it together, and give the child another try. It never ends on the grown-up's answer.
import { slowSounds, firstSoundOut, soundText, longText, plainVowels } from './scripts.js';
import { wordPartsOf, endingSay, patternOf, startSound, soundOfLetter, letterUnits } from './order.js';

// How a sound is written: a word part has no dash (ing, iz), because a dash means "short and quick" (t-). -ed keeps it: it says t- or d-.
const spell = (s) => (s.part && /^(ing|iz|id)-$/.test(s.sayItLike) ? s.sayItLike.slice(0, -1) : s.sayItLike);
const KEYWORD = { ng: 'ring', nk: 'pink', ck: 'duck', x: 'fox', q: 'queen' }; // sounds with no key word of their own in the data
const keyword = (s) => s.asIn || KEYWORD[s.glyph] || null;
const like = (s) => (keyword(s) ? ` (as in ${keyword(s)})` : s.hold === false && plain(s) ? ' (quick)' : ''); // a stop sound: quick, never tuh
const right = (what) => ['If right', `"Yes, ${what}!"`];
// A correction is three moves, one to a line: tell it, say it together, the child's turn (the pieces are split at " | ").
const rows = (...list) => list.filter(Boolean).flatMap(([label, text]) => (label === 'If missed' ? text.split(' | ').map((t, i) => [['If missed', 'Together', 'Your turn'][i], t]) : [[label, text]])).map(([label, text]) => `${label}: ${plainVowels(text)}`).join('\n');
const teach = (mine, ours, yours, missed) => rows(['My turn', mine], ['Together', `"With me: ${ours}."`], ['Your turn', yours], ['If missed', missed]);
const NAMES = ['pete', 'sam', 'sis', 'ben'];
const capital = (w) => (NAMES.includes(w) ? up(w) : w);
const up = (w) => w[0].toUpperCase() + w.slice(1);
// The correction: tell, together, ask again.
export const fix = (tell, together, ask) => `"${tell}" | "With me: ${together}." | "${ask}"`;

// Grownups > Help: how to use the strip.
export const COACH_GUIDE = [
  { title: 'The strip under each activity', body: ['Say the "bold words in quotes" out loud. Do whatever is in plain text. Words in parentheses are for you: the answer to listen for, or how to say it.'] },
  { title: 'How the sounds are written', body: ['mmm: hold the sound. t-: short and quick, never "tuh". mmmaaat-: slide the sounds together with no gap. ay, ee, eye, oh, yoo: the vowel says its name, as in cake, me, kite, bone, cube.'] },
  { title: 'Something new: My turn, Together, Your turn', body: ['"My turn" is you. Together is both of you. "Your turn" is your child, alone. Do all three, even if it looks easy, and ask twice. If the card has more than one row, [Next] goes to each row in turn.'] },
  { title: 'Something taught before: Ask', body: ['Ask, then wait 3 seconds. Do not help first. Trying to remember is what makes it stick.'] },
  { title: 'When your child is right', body: ['Say what was right: "Yes, mmm!" That tells your child more than "Good job."'] },
  { title: 'When your child is wrong, or stuck', body: ['Tap [Missed?] and the strip shows what to say. Do it right away and stay cheerful. When your child says it alone, tap [Done] and go on.'] },
  { title: 'When to go on', body: ['Go on when your child answers right away, without your help. If that is not happening yet, tap [Again], or repeat the lesson tomorrow. Repeating a lesson is normal.'] },
  { title: 'Watch My Mouth and tracing', body: ['A finger beside your mouth draws your child\'s eyes to it, and seeing a sound made helps your child make it. In tracing, neat letters can wait: your child can always move on.'] },
];

// ---- naming a sound -----------------------------------------------------------------------------
const plain = (s) => !s.part && !s.pattern && !s.blend;
const many = (s) => !s.part && !s.pattern && (s.blend || s.glyph.length > 1 || s.glyph === 'q'); // two letters on one card
const thing = (s) => (s.part ? 'car' : s.pattern ? 'card' : many(s) ? 'letters' : 'letter');
const says = (s) => (many(s) ? 'say' : 'says');
const answer = (s) => ` (${spell(s)}${keyword(s) ? `, as in ${keyword(s)}` : ''})`;
// The word a blend, an ending or a pattern is shown with.
const example = (s) => capital(s.blend ? s.pairs[0].asIn : ((s.parts || s.forms || []).find((p) => p.asIn) || {}).asIn || (s.part ? 'jumping' : 'cape'));

// ---- New Sound, New Blend, New Ending, New Pattern: the card on the screen shows the rest -----------
// Everything a lesson teaches is shown before it is asked: a second pair (ft), a second sound of -s (dogs) or th (that), a second
// long vowel (kite, me). Each is a form, and Next goes through them.
export const newForms = (s) => (s.blend ? s.pairs : s.part === 'mix' ? ['jumping', 'cats', 'boxes', 'landed'] : s.pattern === 'mix' ? [['cap', 'cape', 'aaay'], ['kit', 'kite', 'iiiy'], ['hop', 'hope', 'oooh'], ['cub', 'cube', 'yooo']] : s.part ? s.parts : s.pattern ? s.forms : s.voiced ? [{ say: s.sayItLike, asIn: s.asIn }, { say: s.voiced, asIn: s.voicedWords[0] }] : [{ say: s.sayItLike, asIn: keyword(s) }]);
export function newSoundScript(s, at = 0) {
  const f = newForms(s)[at];
  if (s.part === 'mix') { const a = wordPartsOf(f).parts[0]; return rows(['Ask', `"What word is inside ${f}?" (${a})`], right(a), ['If missed', fix(`${up(a)}, ${f}.`, `${a}, ${f}`, 'What word is inside?')]); }
  if (s.pattern === 'mix') { const [a, b, v] = f; return rows(['Ask', `"${up(a)}, ${b}. Which one says ${v}?" (${b})`], right(`${b}, ${v}`), ['If missed', fix(`${up(b)} says ${v}.`, `${b}, ${v}`, `Which one says ${v}?`)]); }
  const x = f.say, eg = f.asIn ? ` (as in ${f.asIn})` : '';
  if (plain(s)) return teach(`Point. "${x}."${eg || (s.hold === false ? ' (quick)' : '')}`, x, '"Slide. What sound?"', `Point. "This says ${x}."${eg} | "With me: ${x}." | "Slide. What sound?"`);
  if (s.blend) return teach(`Point. "${x}."${eg}`, x, '"Slide. Say it."', `Slide it slowly. "${x}." | "With me: ${x}." | "Slide. Say it."`);
  if (s.part) {
    const w = f.asIn, [a, b] = wordPartsOf(w).parts;
    return s.part === 'ending'
      ? teach(`"${up(a)}. ${up(w)}." (${x.replace(/^(ing|iz|id)-$/, '$1')})`, w, `"Say ${a}. Add the ending."`, fix(`${up(a)}. ${up(w)}.`, w, `Say ${a}. Add the ending.`))
      : teach(`Clap. "${a}, ${b}. ${w}."`, `${a}, ${b}`, `"Clap ${w}."`, fix(`${a}, ${b}. ${w}.`, `${a}, ${b}, ${w}`, `Clap ${w}.`));
  }
  if (s.pattern === 'open') return teach(`"${up(f.asIn)} ends with ${x}."`, x, `"Last sound in ${f.asIn}?"`, fix(`${up(f.asIn)} ends with ${x}.`, x, `Last sound in ${f.asIn}?`));
  const long = capital(f.long);
  return teach(`"${up(f.short)}. The e is silent. ${f.short.match(/[aeiou]/)[0]} says ${x}. ${up(long)}."`, long, `"Add e to ${f.short}. What word?"`, fix(`The e is silent. ${f.short.match(/[aeiou]/)[0]} says ${x}. ${up(long)}.`, long, `Add e to ${f.short}. What word?`));
}

// ---- Watch My Mouth ---------------------------------------------------------------------------------
// A vowel is easy to misread (iii is not "eye"), so its key word goes along; so it does for x and qu.
const vowelKey = (s) => (/^(aaa|eee|iii|ooo|uuu|ks-|kw-)$/.test(s.sayItLike) ? ` (as in ${keyword(s)})` : '');
export function mouthScript(s) {
  const x = plain(s) ? s.sayItLike : s.blend ? s.pairs[0].say : example(s), ask = plain(s) ? 'What sound?' : `Say ${x}.`; // the letter is on the screen, so the question has something to point to
  return teach(`"Watch me. ${x}."${vowelKey(s)}`, x, `${plain(s) ? 'Point to the letter. ' : ''}"${ask}"`, `Point to your lips. "${x}."${vowelKey(s)} | "With me: ${x}." | "${ask}"`);
}

// ---- Letter Review: taught before, so the child goes first --------------------------------------------
// at: which version of a sound with several (ssst- or ffft-, cats or dogs, me, go or hi), so each one comes back in turn.
export function reviewScript(s, at = 0) {
  const forms = newForms(s), f = forms[at % forms.length];
  const show = (what, ask, ans, retry) => rows(['Ask', `${ask} (${ans})`], right(what), ['If missed', fix(`${what}.`, what, retry)]);
  if (s.pattern === 'open') return show(`${f.asIn} ends with ${f.say}`, `"Last sound in ${f.asIn}?"`, f.say, `Last sound in ${f.asIn}?`);
  if (s.pattern && s.pattern !== 'mix') return show(f.say, `Point. "What does it say in ${capital(f.asIn)}?"`, f.say, 'What does it say?');
  if (s.part === 'chunk') { const w = f.asIn, p = wordPartsOf(w).parts.join(', '); return show(p, `"Clap ${w}."`, p, `Clap ${w}.`); }
  if (s.part && s.part !== 'mix') { const w = f.asIn, a = wordPartsOf(w).parts[0]; return show(w, `Point. "Say ${a}. Add the ending."`, w, `Say ${a}. Add the ending.`); }
  if (s.blend) return show(f.say, '"Slide. Say it."', `${f.say}, as in ${f.asIn}`, 'Slide. Say it.');
  // th has two sounds, and either one is right here.
  if (s.voiced) return rows(['Ask', `"Slide. What sound?" (${s.sayItLike} in ${s.asIn}, or ${s.voiced} in ${s.voicedWords[0]})`], ['If right', '"Yes, you got it!"'], ['If missed', `Point. "${s.sayItLike}."${like(s)} | "With me: ${s.sayItLike}." | "What sound?"`]);
  return rows(['Ask', `"Slide. What sound?"${answer(s)}`], right(s.sayItLike), ['If missed', `Point. "${s.sayItLike}."${like(s)} | "With me: ${s.sayItLike}." | "What sound?"`]);
}

// ---- Saying Sounds: "Sound it out" (slow and joined), then "Say it fast" -----------------------------------
// model: the grown-up shows it first. Blending is the hardest step, so it is shown more than once (modelWords); every other word the child tries first.
// Shown first: the first sound in lesson 1, two words in each of lessons 2 to 6 (joining sounds, then a quick first sound), and one word when a new blend or a silent e comes in.
export function modelWords(lesson, sound) {
  const read = lesson.sayingSounds.filter((w) => w.showLetters);
  if (lesson.number === 1) return lesson.sayingSounds.slice(0, 1);
  if (lesson.number <= 6) return read.slice(0, 2);
  return (sound.blend || sound.pattern) && sound.pattern !== 'mix' ? read.slice(0, 1) : [];
}
export function wordScript(w, sounds, { model = false, lesson = {} } = {}) {
  const word = w.word, fast = capital(word), slow = w.showLetters ? slowSounds(word, sounds) : firstSoundOut(word, sounds);
  const part = w.showLetters && lesson.part ? wordPartsOf(word) : null, pat = w.showLetters && lesson.pattern ? patternOf(word) : null;
  if (part) {
    const ending = part.key.startsWith('end-'), hear = ending ? endingSay(word) : null; // -s and -ed do not always say the same thing (cats, dogs; jumped, filled), so the praise gives this word's sound
    return rows(['Ask', `"Read the first part." (${part.parts[0]})`], ['Then', `"Read it all." (${fast})`], right(/^(sss|zzz|t-|d-)$/.test(hear || '') ? `${fast} ends with ${hear}` : fast), ['If missed', fix(ending ? `${up(part.parts[0])}. ${up(fast)}.` : `${up(part.parts.join(', '))}. ${up(fast)}.`, fast, 'Read it all.')]);
  }
  if (!w.showLetters) { // a picture word: its letters are not all taught, so the child listens for the first sound
    // In a long-vowel lesson the child listens for the vowel (cube: yoo; cry: eye). Otherwise for the first sound, one sound also in a blend (snail: sss).
    // A sound that comes last (fox, ring, duck) is listened for where it is.
    const today = sounds[lesson.sound], last = !!today && ['x', 'ng', 'nk', 'ck'].includes(lesson.sound) && word.endsWith(today.glyph);
    const pattern = lesson.pattern ? patternOf(word) : null, x = pattern ? longText(word, pattern) : last ? today.sayItLike : sounds[startSound(word)].sayItLike, where = last ? 'Last' : !pattern ? 'First' : pattern.e != null ? 'Middle' : 'Last', ask = `${up(word)}. ${where} sound?`;
    return model ? teach(`"${up(word)}. First sound: ${x}."`, x, `"${ask}"`, fix(`${up(word)}. ${x}.`, x, ask)) : rows(['Ask', `"${ask}" (${x})`], right(x), ['If missed', fix(`${up(word)}. ${x}.`, x, ask)]);
  }
  // The correction shows the whole job, slow and joined, then fast. Then together, then the child does the whole job. One form for every word.
  const missed = `"${slow}. ${fast}." | "With me: ${slow}. ${fast}." | "Sound it out." "Say it fast."`;
  // The spelling of a vowel sound is easy to misread (a or o, e or i), so its key word is always beside it.
  const vowel = pat ? longText(word, pat) : ['a', 'e', 'i', 'o', 'u'].filter((v) => word.includes(v)).map((v) => sounds[v]).find(Boolean);
  const keyed = !vowel ? '' : pat ? `, ${vowel}: ${{ aaay: 'cake', eeee: 'me', iiiy: 'kite', oooh: 'bone', yooo: 'cube', oooo: 'tube' }[vowel]}` : vowel.asIn ? `, ${vowel.sayItLike}: ${vowel.asIn}` : '';
  if (model) return teach(`"${slow}. ${fast}."`, `${slow}. ${fast}`, '"Sound it out." "Say it fast."', missed);
  return rows(['Ask', `"Sound it out." (${slow}${slow.length + keyed.length > 22 ? '' : keyed})`], ['Then', `"Say it fast." (${fast})`], right(fast), ['If missed', missed]);
}
export const firstWordScript = (word, sounds) => rows(['Ask', `"Sound it out." (${slowSounds(word, sounds)})`], ['Then', `"Say it fast." (${word}) Tap [Read it!]`], ['If missed', `"${slowSounds(word, sounds)}. ${word}." | "With me: ${slowSounds(word, sounds)}. ${word}." | "Sound it out." "Say it fast."`]);

// ---- Track Tracing --------------------------------------------------------------------------------------
export const writeScript = (s) => rows(['My turn', 'Tap [Show me]. "Watch."'], ['Together', '"Trace with me."'], ['Your turn', plain(s) && s.alt && s.alt.length && s.glyph.length === 1 ? '"You trace both."' : '"You trace. Start at 1."'], ['If missed', 'Put their finger on dot 1. "Start here." | "Trace with me." | "Now you."']);

// ---- The find-it games ------------------------------------------------------------------------------------
export function findScript(game, s, { word = null, unit = null, sounds = null } = {}) {
  // Station Board asks about the letters in its word: ll in "sell" says l-, and th in "this" is the buzzing thhh.
  const two = unit ? unit.length > 1 || unit === 'q' : many(s), x = unit && sounds ? soundText(unit, sounds, word) : spell(s), has = 'says';
  const ask = { board: `This is ${word}. Which ${two ? 'letters say' : 'letter says'} ${x}?`, wagons: `Tap every wagon that ${has} ${x}.`, signals: `Which light ${has} ${x}?`, hunt: `Find the ${thing(s)} that ${says(s)} ${x}.` }[game];
  return rows(['Ask', `"${ask}"${game === 'board' ? vowelKey(s) : like(s)}`], right(x), ['If missed', `Point. ${fix(`${two && (game === 'hunt' || game === 'board') ? 'These say' : 'This says'} ${x}.`, x, `Find ${x}.`)}`]);
}
// The letters of a Station Board word that make the round's sound, and the key of the sound they really say (ll belongs to the lesson ff, but says l-).
export function boardUnit(word, target, level) {
  const unit = letterUnits(word, level).find((u) => soundOfLetter(u) === target);
  return { unit, key: unit && unit.length === 2 && unit[0] === unit[1] ? soundOfLetter(unit[0]) : target };
}

// ---- Practicing Words and the Sound Sack --------------------------------------------------------------------
export function sackScript({ word = null, sound, sounds }) {
  if (word) {
    // A long-vowel word is asked for by its vowel (cake: aaay); every other word by its first sound (snail: sss).
    const pat = sound.pattern ? patternOf(word) : null, x = pat ? longText(word, pat) : sound.blend ? sounds[startSound(word)].sayItLike : sound.sayItLike, verb = pat || sound.pattern ? 'has' : 'starts with';
    return rows(['Ask', `"Which one ${verb} ${x}?" (${word})`], ['Then', 'Drag it to the wagon.'], right(`${word} ${verb} ${x}`), ['If missed', `Point. ${fix(`${up(word)} ${verb} ${x}.`, `${word}, ${x}`, `Which one ${verb} ${x}?`)}`]);
  }
  const x = sound.sayItLike;
  return rows(['Ask', `"Which one starts with ${x}?"${like(sound)}`], right(`it starts with ${x}`), ['If missed', `Point. ${fix(`It starts with ${x}.`, x, 'Which one?')}`]);
}

// ---- Ticket Check: the test. No help before the answer. The question is the one on the screen. ---------------------
// A question about a sound taught earlier (js/lessons.js checkQuestions): one lucky guess cannot pass a lesson.
export const olderQuestion = (s) => ({ kind: 'letter', promptText: `Which ${many(s) ? 'letters say' : 'letter says'} ${s.sayItLike}${s.asIn || s.glyph === 'ck' ? ` as in ${keyword(s)}` : ''}?` });
export function checkScript(q, s, sounds) {
  if (q.name) return rows(['Ask', `"What sound?" (${s.sayItLike})`], ['Then', 'Wait. No help.'], right(s.sayItLike), ['If missed', `Point. ${fix(`${s.sayItLike}.`, s.sayItLike, 'What sound?')}`]);
  if (q.kind === 'read') { const [w] = q.options, one = wordScript({ word: w.word, showLetters: true }, sounds, { lesson: q.lesson }); return one.replace(/^Ask: .*$/m, `Ask: "Read this word." (${capital(w.word)})`).replace(/^Then: .*$/m, 'Then: Wait. No help.'); }
  const good = q.options.find((o) => o.correct), pic = q.kind === 'picture';
  const pair = s.blend && (s.pairs.find((p) => p.g === good.glyph) || { say: good.glyph + '-' }); // the pair on the right card, not the lesson's first one
  const x = pair ? (/^[mn][a-z]$/.test(good.glyph) && pair.say.length < 4 ? good.glyph[0].repeat(3) + good.glyph[1] + '-' : pair.say) : spell(s);
  const eg = q.ask && !s.blend ? (q.ask.match(/(?:makes|like) (\w+)/) || [])[1] : null; // a word part or a pattern is asked for with an example word
  const tell = pic ? `${up(good.word)} starts with ${x}.` : eg ? q.promptText.replace(/^Which (\w+) /, 'This $1 ').replace('?', '.') : `${many(s) ? 'These say' : 'This says'} ${x}.`;
  return rows(['Ask', `"${q.promptText}"`], ['Then', 'Wait. No help.'], right(pic ? `${good.word} starts with ${x}` : /ends like/.test(q.promptText) ? `it ends like ${eg}` : eg || x), ['If missed', `Point. ${fix(tell, eg || x, 'Which one?')}`]);
}

// ---- Heart words ------------------------------------------------------------------------------------------------
const SAY = { a: 'say uh', the: 'say thuh', I: 'say eye', live: 'live here' }; // words a grown-up could read two ways
// The odd part is named first, where it is one part with one short sound (the: uh; is: zzz). The heart on the screen marks it.
const PART_SAYS = { is: 'zzz', the: 'uh', to: 'oo', he: 'ee', me: 'ee', be: 'ee', go: 'oh', no: 'oh', so: 'oh', we: 'ee', she: 'ee', want: 'ahh', my: 'eye', you: 'oo', of: 'vvv', said: 'ehh', do: 'oo', they: 'ay', what: 'uh', where: 'air' };
const heartSay = (d) => (PART_SAYS[d.word] ? `"The heart part says ${PART_SAYS[d.word]}. ${up(d.word)}."` : `Point. "${d.word}."`) + (SAY[d.word] ? ` (${SAY[d.word]})` : '');
export const heartTeach = (d) => teach(heartSay(d), d.word, '"What word?" Tap [Got it].', `${heartSay(d)} | "With me: ${d.word}." | "What word?"`);
export const heartFind = (d) => rows(['Ask', `"Find the word ${d.word}."`], right(d.word), ['If missed', `Point. ${fix(`${d.word}.`, d.word, 'Which one?')}`]);
export const heartPhrase = (d) => rows(['Ask', `"Read this." (${d.phrase})`], ['If right', '"Yes!" Tap [Got it].'], ['If missed', `"${d.phrase}." | "With me: ${d.phrase}." | "Read this."`]);

// ---- Word building: Add a Car, Couple a Car, Magic e Car, Clap Split Glue -------------------------------------------
// Read the word that is there, then spell the new one. The grown-up names the new word, so it is not asked for as reading.
export const buildScript = ({ from, to: made }, sounds = null) => { const to = capital(made); return rows(['Ask', `"Read this." (${from})`], ['Then', `"Tap a car to make ${to}." "Read it."`], right(to), ['If missed', sounds && !wordPartsOf(made) ? `"${slowSounds(made, sounds)}. ${to}." | "With me: ${slowSounds(made, sounds)}. ${to}." | "Read it."` : `Point. ${fix(`${up(from)}. ${up(to)}.`, to, 'Read it.')}`]); };
export const splitScript = ({ word, parts: [a, b] }, step = 'split') => (step === 'glue'
  ? rows(['Ask', `"Read each part." (${a}, ${b})`], ['Then', '"Glue it. Read it."'], right(word), ['If missed', fix(`${a}, ${b}. ${word}.`, word, 'Read it.')])
  : rows(['Ask', `"Clap ${word}." (${a}, ${b})`], ['Then', '"Tap where it splits."'], right(`${a}, ${b}`), ['If missed', `Point. ${fix(`${a}, ${b}.`, `${a}, ${b}`, 'Tap where it splits.')}`]));

// ---- Tricky Sounds: Two Tunnels and Which One? -------------------------------------------------------------------------
// kind: the car carries a 'letter' or a word.  say: that letter or word, said slowly.
export const tunnelScript = ({ kind, value, say }) => rows(['Ask', kind === 'letter' ? `"What sound?" (${say})` : `"Read this word." (${value})`], ['Then', '"Which tunnel?"'], ['If missed', `Point. ${fix(`${say}.`, kind === 'letter' ? say : value, 'Which tunnel?')}`]);
export const whichScript = ({ target, other }) => rows(['Ask', `"Touch ${target}."`], right(target), ['If missed', `Point to each. ${fix(`This is ${target}. This is ${other}.`, target, `Touch ${target}.`)}`]);

// ---- Read It Again --------------------------------------------------------------------------------------------------------
export const rereadScript = (phase) => (phase === 'listen' ? rows(['My turn', 'Read it slowly. Point to each word.'], ['Then', 'Tap [Your child reads]'])
  : phase === 'done' ? rows(['Then', 'Tap [Again] to read it once more, or [Finish]'])
    : rows(['Ask', '"Read this."'], ['Then', 'After each line, tap [Read it!]'], ['If right', '"Yes, you read it!"'], ['If missed', 'Point to the word. Say it. | "With me." Say it again together. | "Now you. Read it all."']));

// ---- reading a script -------------------------------------------------------------------------------------------------------
const LABEL = /^(My turn|Together|Your turn|Ask|Then|If right|If missed): /;
// [{ label, text }]; a line with no label (a prototype's older script) has label ''.
export const scriptRows = (text) => text.split('\n').map((line) => { const m = line.match(LABEL); return m ? { label: m[1], text: line.slice(m[0].length) } : { label: '', text: line }; });
// A row in pieces: { say } words to speak, { tap } a button on the screen, { text } the rest.
export const rowPieces = (text) => text.split(/("[^"]*"|\[[^\]]*\])/).filter(Boolean).map((p) => (p[0] === '"' ? { say: p.slice(1, -1) } : p[0] === '[' ? { tap: p.slice(1, -1) } : { text: p }));
// What the phone may read to the grown-up (the full card only): one string per row, with no labels and no answers.
export const spokenRows = (text) => scriptRows(text).map((r) => r.text.replace(/\s*\([^)]*\)/g, '').replace(/[[\]]/g, '')).filter(Boolean);
