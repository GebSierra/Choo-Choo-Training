// The grown-up scripts of every lesson and stop (js/coach.js, docs/DIRECT-INSTRUCTION.md): one format, no loose ends. No browser.
// Run alone with `node test/coach.mjs`; `node test/coach.mjs --print` writes every script out for proofreading.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib.mjs';
import * as C from '../js/coach.js';
import { tasksFor, practiceRounds, checkQuestions } from '../js/lessons.js';
import { order, boardWords, whichRounds, roundsFor } from '../js/games-data.js';
import { soundText, plainVowels } from '../js/scripts.js';
import { startSound, letterUnits } from '../js/order.js';

const CUR = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/curriculum.json'), 'utf8')), S = CUR.sounds;
const all = []; // { id, kind, text, fresh }
const add = (id, kind, text, extra = {}) => all.push({ id, kind, text, ...extra });

for (const L of CUR.lessons) {
  const s = S[L.sound], id = (t) => `lesson ${L.number} ${t}`;
  for (const { type } of tasksFor(L)) {
    if (type === 'newLetter') C.newForms(s).forEach((f, at) => add(id(`${type}${at ? ' ' + (at + 1) : ''}`), type, C.newSoundScript(s, at), { fresh: !['mix'].includes(s.part) && s.pattern !== 'mix' }));
    if (type === 'mouth') add(id(type), type, C.mouthScript(s), { fresh: true });
    if (type === 'review') L.review.forEach((k, i) => add(id(`${type} ${k}`), type, C.reviewScript(S[k], L.number + i)));
    if (type === 'writing') add(id(type), type, C.writeScript(s), { fresh: true });
    if (type === 'sounds') L.sayingSounds.forEach((w) => { const model = C.modelWords(L, s).includes(w); add(id(`${type} ${w.word}`), type, C.wordScript(w, S, { model, lesson: L }), { fresh: model }); });
    if (['hunt', 'wagons', 'signals'].includes(type)) add(id(type), type, C.findScript(type, s));
    if (type === 'board') (L.board || boardWords(order(CUR), L.number, roundsFor(L, 'board'))).forEach((w) => { const { unit } = C.boardUnit(w.word, w.target, L.number); add(id(`${type} ${w.word}`), type, C.findScript(type, S[w.target], { word: w.word, unit, sounds: S }), { names: w.word, board: { ...w, level: L.number } }); });
    if (type === 'practice') practiceRounds(CUR, L).forEach((r) => add(id(`${type} ${r.word}`), type, C.sackScript({ word: r.word, sound: S[r.key], sounds: S }), { names: r.word }));
    if (type === 'check') checkQuestions(CUR, L, C.olderQuestion).forEach(({ q, key }, i) => add(id(`${type} ${i + 1}`), type, C.checkScript(q, S[key], S), { check: q }));
    if (type === 'heart') L.heart.forEach((w) => { const d = CUR.heartWords[w]; add(id(`${type} ${w} teach`), type, C.heartTeach(d), { fresh: true, names: d.word }); add(id(`${type} ${w} find`), type, C.heartFind(d), { names: d.word }); add(id(`${type} ${w} phrase`), type, C.heartPhrase(d), { names: d.phrase }); });
    if (type === 'chains') L.chains.forEach((x) => add(id(`${type} ${x.to}`), type, C.buildScript(x, S), { names: x.to }));
    if (type === 'couple') L.couples.forEach((x) => add(id(`${type} ${x.to}`), type, C.buildScript(x, S), { names: x.to }));
    if (type === 'magic') L.magic.forEach((x) => add(id(`${type} ${x.to}`), type, C.buildScript(x, S), { names: x.to }));
    if (type === 'split') L.splits.forEach((x) => { add(id(`${type} ${x.word}`), type, C.splitScript(x), { names: x.word }); add(id(`${type} ${x.word} glue`), type, C.splitScript(x, 'glue'), { names: x.word }); });
  }
}
for (const k of CUR.checkpoints) {
  if (k.kind === 'contrast') {
    whichRounds(k).forEach((r, i) => { const nm = (c) => (r.kind === 'letter' ? soundText(c.key, S) : c.value); add(`${k.id} which ${i}`, 'which', C.whichScript({ target: nm(r.cards[r.target]), other: nm(r.cards[1 - r.target]) })); });
    add(`${k.id} check`, 'check', C.checkScript(k.quickCheck, S[k.quickCheck.options[0].glyph]));
  }
  if (k.kind === 'reread') k.story.forEach((line) => add(`${k.id} read`, 'reread', C.rereadScript('read')));
}

// Ticket Check goes round: once 15 sounds are taught, an older one is never asked again within five lessons, and every sound of lessons 1 to 30 comes up.
const asked = CUR.lessons.map((L) => checkQuestions(CUR, L, C.olderQuestion).slice(1).filter((x) => x.q.kind !== 'read').map((x) => x.key));
const repeats = asked.flatMap((ks, i) => ks.filter((k) => i >= 15 && asked.slice(i - 4, i).flat().includes(k)).map((k) => `lesson ${i + 1} asks ${k} again too soon`));
let bad = 0;
if (repeats.length) { bad++; console.log('FAIL ' + repeats.join('; ')); }
{ const never = Object.keys(S).filter((k) => !S[k].blend && !S[k].part && !S[k].pattern && !asked.flat().includes(k) && CUR.lessons.findIndex((L) => L.sound === k) < 30); if (never.length) { bad++; console.log('FAIL never asked again: ' + never); } }
const fail = (x, why) => { bad++; if (bad <= 40) console.log(`FAIL ${x.id}: ${why}\n${x.text}\n`); };
const LINE = 80, MAIN = 150, MISSED = 80; // characters: what fits the strip on a 360 px phone (test/script.mjs measures it on screen)
for (const x of all) {
  const rows = C.scriptRows(x.text), cut = rows.findIndex((r) => r.label === 'If missed'), missed = cut < 0 ? [] : rows.slice(cut), main = cut < 0 ? rows : rows.slice(0, cut);
  if (/aaay|iiiy|oooh|yooo|oooo|eeee/.test(x.text)) fail(x, 'the older long-vowel spelling: show ay, eye, oh, yoo, oo, ee');
  if (/eee|ooo/.test(x.text)) fail(x, 'short e and short o are shown as ehh and ahh');
  if (/undefined|null|NaN|\[object/.test(x.text)) fail(x, 'a value is missing');
  if (rows.some((r) => !r.label)) fail(x, 'a line with no label');
  if (((x.text.match(/"/g) || []).length) % 2) fail(x, 'an open quotation');
  if (/\b(I|We|You) do:|phoneme|grapheme|segment\b/i.test(x.text)) fail(x, 'teaching jargon');
  // Short enough to stand beside the activity.
  if (main.length > 4) fail(x, 'more than four lines');
  for (const r of main) if (r.text.length > LINE) fail(x, `a line is too long (${r.text.length})`);
  if (main.reduce((n, r) => n + r.label.length + r.text.length, 0) > MAIN) fail(x, 'too much text for the strip');
  for (const r of missed) if (r.text.length > MISSED) fail(x, `the correction is too long (${r.text.length})`);
  // Exact words to say.
  if (!/"[^"]+"/.test(main.map((r) => r.text).join(' '))) fail(x, 'no exact words to say');
  // New: my turn, together, your turn. Taught before: the child is asked first, and nothing models the answer.
  const order = main.map((r) => r.label).join();
  if (x.fresh ? order !== 'My turn,Together,Your turn' : !/^Ask(,Then)?(,If right)?$/.test(order)) fail(x, x.fresh ? 'something new goes My turn, Together, Your turn' : 'something taught before starts by asking the child');
  // One correction, always the same three moves: tell it, say it together, the child's turn.
  if (missed.map((r) => r.label).join() !== 'If missed,Together,Your turn') fail(x, 'a correction goes If missed, Together, Your turn');
  else if (!/With me|Trace with me/.test(missed[1].text) || !/^"[^"]+"( "[^"]+")?$/.test(missed[2].text)) fail(x, 'the correction must be said together and end with words that give the child another try');
  // Sounding out a word has one correction everywhere: the whole job shown, done together, then done by the child.
  if (/"Sound it out\."/.test(main.map((r) => r.text).join(' ')) && !(missed[2].text === '"Sound it out." "Say it fast."' && missed[1].text === `"With me: ${missed[0].text.slice(1)}`)) fail(x, 'the correction of a word must model and practice slow, then fast');
  // True: a word said to start with a sound does start with it, and a Station Board word holds the sound it is asked about.
  for (const [, w, snd] of x.text.matchAll(/([A-Za-z]+) starts with ([a-z]+-?)[.!]/g)) {
    const word = w.toLowerCase(), starts = [startSound(word), word.slice(0, 2)].filter((k) => S[k]).map((k) => S[k].sayItLike).concat(Object.values(S).filter((q) => q.blend).flatMap((q) => q.pairs).filter((p) => word.startsWith(p.g)).map((p) => p.say)).map(plainVowels);
    if (word !== 'it' && !starts.includes(snd)) fail(x, `"${w}" does not start with ${snd}`);
  }
  // "Which letters are at the end of lamp?": the answer is in the word.
  const end = x.text.match(/at the end of (\w+)/); if (end && !end[1].endsWith(x.check.options[0].glyph)) fail(x, `the answer is not at the end of ${end[1]}`);
  if (end && !x.text.includes(`Yes, ${x.check.options[0].glyph[0]}`)) fail(x, 'the praise names another sound');
  if (x.board) { const heard = letterUnits(x.board.word, x.board.level).map((u) => plainVowels(soundText(u, S, x.board.word))), asked = x.text.match(/ says? ([a-z]+-?)\?/)[1]; if (!heard.includes(asked)) fail(x, `"${x.board.word}" has no ${asked}`); if (/letter says/.test(x.text) && !letterUnits(x.board.word, x.board.level).some((u) => u.length === 1 && plainVowels(soundText(u, S, x.board.word)) === asked)) fail(x, 'two letters make this sound: ask about letters'); }
  // One right card, and no other card that says the same sound.
  if (x.check && x.check.options[0].glyph && !x.check.ask) { const keys = x.check.options.map((o) => Object.values(S).find((q) => q.glyph === o.glyph)); if (new Set(keys.map((k) => k.sayItLike)).size !== keys.length) fail(x, `Ticket Check cards do not all say different sounds (${x.check.options.map((o) => o.glyph)})`); }
  if (x.names && !x.text.toLowerCase().includes(x.names.toLowerCase())) fail(x, `the script must name what is on the screen (${x.names})`);
}
if (process.argv.includes('--print')) for (const x of all) console.log(`## ${x.id}\n${x.text}\n`);
if (bad) { console.log(`coach: ${bad} problems in ${all.length} scripts`); process.exit(1); }
console.log(`coach: OK (${all.length} grown-up scripts: short, exact words, child first on review, every correction ends with the child)`);
