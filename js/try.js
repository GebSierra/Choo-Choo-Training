// Try-out lessons (try.html): how the app could teach if it followed the method of a classic direct-instruction reading course.
// A page of its own: no sign-in, nothing saved, not linked from the app. The words, stories, pictures and lines are ours;
// only the method (hear it first, repeat until firm, read a story every day, picture last) is borrowed.
import { h } from './dom.js';
import { makeShell } from './screens/shell.js';
import { landscape } from './screens/practice-world.js';
import { build as readWords } from './screens/tasks/sounds.js';
import { createSpeech } from './speech.js';
import { plainVowels } from './scripts.js';
import { pipSvg } from './art/pip.js';
import { kidSvg } from './art/kid.js';

const app = document.getElementById('app');
const settings = { newPractice: true, seenScripts: {}, playSounds: true, rate: 0.95, voiceURI: '', autoSpeak: false, fullInstructions: false };
const store = { settings, setSetting: (k, v) => { settings[k] = v; }, subscribe: () => () => {}, character: () => ({}) };
const lines = (...l) => l.filter(Boolean).map(([label, text]) => `${label}: ${plainVowels(text)}`).join('\n');
const up = (w) => w[0].toUpperCase() + w.slice(1);

// ---- a list worked through with Next. firm: after a miss the list starts again, so it ends with a whole clean run. ----
function listTask({ items, draw, script, parts = null, firm = true, onRestart = null }) {
  let i = 0, missed = false;
  const dots = h('div', { class: 'try-dots', 'aria-hidden': 'true' }), box = h('div', { class: 'try-card' });
  const el = h('div', { class: 'try-task' }, dots, box);
  const show = () => { dots.replaceChildren(...items.map((_, k) => h('i', { class: k === i ? 'on' : k < i ? 'past' : '' }))); box.replaceChildren(...[draw(items[i], i)].flat()); };
  show();
  return {
    el, parts: () => (parts ? parts(items[i]) : []),
    script: () => script(items[i], i),
    onMissed: () => { missed = true; },
    lastStep: () => i === items.length - 1 && !(firm && missed),
    next: () => {
      if (firm && missed) { missed = false; i = 0; if (onRestart) onRestart(); show(); return true; }
      if (i < items.length - 1) { i++; show(); return true; }
      return false;
    },
    again: () => { i = 0; missed = false; show(); },
  };
}
const andAgain = ' Then [Next] starts the list again.';

// ---- the steps ----
const say = { m: 'mmm', a: 'aaa', s: 'sss', i: 'iii', t: 't-', p: 'p-', f: 'fff', o: 'ooo', n: 'nnn', d: 'd-', c: 'k-', h: 'h-', u: 'uuu', g: 'g-', l: 'lll', r: 'rrr' };
const as = { a: 'apple', i: 'igloo', o: 'octopus', u: 'umbrella' };
const cue = (l) => (as[l] ? `(${say[l]} as in ${as[l]})` : `(${say[l]})`);
const sounds = (letters, { model = 0 } = {}) => ({ title: 'Sounds', color: 'violet', make: () => listTask({
  items: [...letters],
  draw: (l) => h('div', { class: 'try-big' }, l),
  parts: (l) => [{ clip: l }],
  script: (l, i) => (i < model
    ? lines(['My turn', `Point. "${say[l]}."`], ['Together', `"With me: ${say[l]}."`], ['Your turn', '"What sound?" Ask it 3 times.'], ['If missed', `"This says ${say[l]}."`], ['Together', `"With me: ${say[l]}."`], ['Your turn', `"What sound?"${andAgain}`])
    : lines(['Ask', `Point. "What sound?" ${cue(l)}`], ['If right', 'Go straight to the next one.'], ['If missed', `"This says ${say[l]}."`], ['Together', `"With me: ${say[l]}."`], ['Your turn', `"What sound?"${andAgain}`])),
}) });

const ear = (title, text) => [h('div', { class: 'try-pip' }, pipSvg({ pose: 'point' })), h('div', { class: 'try-listen' }, title), h('p', {}, text)];
const saySlowly = (words) => ({ title: 'Say It Slowly', color: 'coral', quiet: true, make: () => listTask({
  items: words,
  draw: () => ear('Ears only', 'No letters yet. Listen, then say it.'),
  script: ([word, slow], i) => (i === 0
    ? lines(['My turn', `"I'll say ${word} slowly. ${slow}."`], ['Together', `"With me: ${slow}."`], ['Your turn', `"Say ${word} slowly."`], ['If missed', `"Don't stop between the sounds. ${slow}."`], ['Together', `"With me: ${slow}."`], ['Your turn', `"Say ${word} slowly."${andAgain}`])
    : lines(['Ask', `"Say ${word} slowly." (${slow})`], ['If right', '"Good, you didn\'t stop."'], ['If missed', `"Listen. ${slow}."`], ['Together', `"With me: ${slow}."`], ['Your turn', `"Say ${word} slowly."${andAgain}`])),
}) });

const sayFast = (words) => ({ title: 'Say It Fast', color: 'sky', quiet: true, make: () => listTask({
  items: words,
  draw: () => { const cars = h('button', { class: 'try-cars', type: 'button', 'aria-label': 'Join the wagons', onclick: () => cars.classList.toggle('joined') }, h('i'), h('i')); return [cars, h('div', { class: 'try-listen' }, 'Ears only'), h('p', {}, 'Say it fast, then tap to join the wagons.')]; },
  script: ([word, slow], i) => (i === 0
    ? lines(['My turn', `"Listen: ${slow}. Say it fast: ${word}."`], ['Together', `"With me: ${slow}. ${word}."`], ['Your turn', `"${up(slow)}. Say it fast."`], ['If missed', `"${up(slow)}. ${word}."`], ['Together', `"With me: ${word}."`], ['Your turn', `"${up(slow)}. Say it fast."${andAgain}`])
    : lines(['Ask', `"${up(slow)}. Say it fast." (${word})`], ['If right', `"Yes, ${word}!"`], ['If missed', `"${up(slow)}. ${word}."`], ['Together', `"With me: ${word}."`], ['Your turn', `"${up(slow)}. Say it fast."${andAgain}`])),
}) });

const rhyme = (list) => ({ title: 'Rhyming', color: 'violet', quiet: true, make: () => listTask({
  items: list,
  draw: ([l]) => [h('div', { class: 'try-rhyme' }, h('span', { class: 'try-big' }, l), h('span', { 'aria-hidden': 'true' })), h('p', {}, 'The first sound is on the card. The rest is in your ears.')],
  script: ([l, end, word], i) => (i === 0
    ? lines(['My turn', `"I'll rhyme with ${end}." Point. "${say[l]}, ${end}. ${up(word)}."`], ['Together', `"With me: ${say[l]}, ${end}. ${up(word)}."`], ['Your turn', `Point. "Rhyme with ${end}."`], ['If missed', `"${say[l]}, ${end}. ${up(word)}."`], ['Together', `"With me: ${word}."`], ['Your turn', `"Rhyme with ${end}."${andAgain}`])
    : lines(['Ask', `Point. "Rhyme with ${end}." (${word})`], ['If right', `"Yes, ${word} rhymes with ${end}!"`], ['If missed', `"${say[l]}, ${end}. ${up(word)}."`], ['Together', `"With me: ${word}."`], ['Your turn', `"Rhyme with ${end}."${andAgain}`])),
}) });

// Sounding out runs the app's own Saying Sounds step (slide a finger under the letters), with a longer list.
const soundOut = (number, sound, words) => ({ title: 'Sound It Out', color: 'coral', make: (ctx) => readWords({ ...ctx, lesson: { number, sound, sayingSounds: words.map((word) => ({ word, showLetters: true })) } }) });

const fastWay = (words) => ({ title: 'The Fast Way', color: 'sky', quiet: true, make: () => listTask({
  items: words,
  draw: (w) => h('div', { class: 'try-word' }, w),
  script: (w, i) => lines(['Ask', i === 0 ? `"Look at it. Don't sound it out loud." Wait 3 seconds. "What word?" (${w})` : `Wait 3 seconds. "What word?" (${w})`], ['If right', `"Yes, ${w}."`], ['If missed', '"Sound it out."'], ['Together', `Help only if stuck. "What word?" (${w})`], ['Your turn', `"Now the fast way."${andAgain}`]),
}) });

const storyBox = (story, i, title) => h('div', { class: 'try-story' }, h('h2', {}, title), ...story.map(({ s }, k) => h('p', { class: k === i ? 'on' : k < i ? 'done' : '' }, s)));
function storyTask(story, title, script) {
  let i = 0; const el = h('div', { class: 'try-task' });
  const show = () => { el.replaceChildren(storyBox(story, i, title)); };
  show();
  return { el, parts: () => [], script: () => script(story[i], i), lastStep: () => i === story.length - 1, next: () => { if (i < story.length - 1) { i++; show(); return true; } return false; }, again: () => { i = 0; show(); } };
}
const readOnce = (story, { fast = false } = {}) => ({ title: 'First Reading', color: 'violet', quiet: true, make: () => storyTask(story, 'Read the yellow line', (x, i) => lines(
  ['Ask', fast ? '"Read this line the fast way. If a word is hard, sound it out."' : i === 0 ? '"Finger under the first word. Sound it out. What word?" Do each word.' : '"Next line. Sound out each word, then say it."'],
  ['If right', 'Go on. Keep it moving.'],
  ['If missed', `Point to the word. "${fast ? 'Sound it out.' : 'Slide and hold each sound.'}"`], ['Together', 'Still stuck? Say it slowly, together.'], ['Your turn', '"What word? Now read the line again."'])) });
const readTwice = (story, { fast = false } = {}) => ({ title: 'Second Reading', color: 'coral', quiet: true, make: () => storyTask(story, 'Read, then answer', (x) => lines(
  ['Ask', `"Read this line${fast ? ' the fast way' : ' again'}."`], ['Then', `"${x.q}" (${x.a})`], ['If right', x.next ? `"Yes! ${x.next}"` : '"Yes!"'],
  ['If missed', '"The answer is in the line. Read it again."'], ['Together', 'Point to the words that tell.'], ['Your turn', `"${x.q}"`])) });

// The picture comes after the reading, so it can't be used to guess the words.
const picture = (draw, qs) => ({ title: 'The Picture', color: 'sky', quiet: true, make: (ctx) => {
  let i = -1; const el = h('div', { class: 'try-task' });
  const open = () => { if (i < 0) { i = 0; show(); ctx.refresh(); } };
  const show = () => el.replaceChildren(h('div', { class: 'try-card' }, i < 0 ? h('button', { class: 'try-cover', type: 'button', onclick: open }, 'Tap to see the picture') : h('div', { class: 'try-pic' }, draw())));
  show();
  return { el, parts: () => [], lastStep: () => i === qs.length - 1,
    script: () => (i < 0 ? lines(['Ask', '"You read the story. What do you think you\'ll see?"'], ['Then', 'Let your child tap to look.']) : lines(['Ask', `"${qs[i][0]}" ${qs[i][1]}`])),
    next: () => { if (i < qs.length - 1) { i++; show(); return true; } return false; }, again: () => { i = -1; show(); } };
} });

// ---- the pictures ----
const at = (look, x, y, w) => { const k = kidSvg({ ...look, still: true }); for (const [a, v] of Object.entries({ x, y, width: w, height: w * 1.25 })) k.setAttribute(a, v); return k; };
const scene = (label, ...kids) => h('svg', { viewBox: '0 0 240 160', role: 'img', 'aria-label': label }, h('rect', { width: 240, height: 160, fill: '#D6F1FF' }), ...kids);
const potPicture = () => scene('Sam with a mop. A pot has tipped off a high shelf and made a puddle.',
  h('rect', { width: 240, height: 122, fill: '#FFEFC9' }), h('rect', { y: 122, width: 240, height: 38, fill: '#D9A766' }),
  h('rect', { x: 128, y: 44, width: 98, height: 9, rx: 3, fill: '#8A5A2E' }), h('path', { d: 'M142 53v12M212 53v12', stroke: '#8A5A2E', 'stroke-width': 5 }),
  h('path', { d: 'M146 62 C142 84 152 100 146 126 L172 126 C176 104 164 82 168 60 Z', fill: '#7CC5F2' }), h('ellipse', { cx: 156, cy: 134, rx: 52, ry: 11, fill: '#7CC5F2' }), h('ellipse', { cx: 144, cy: 131, rx: 18, ry: 3, fill: '#CFEBFB' }),
  h('g', { transform: 'rotate(-58 168 40)' }, h('rect', { x: 146, y: 22, width: 46, height: 30, rx: 6, fill: '#E5484D' }), h('rect', { x: 142, y: 18, width: 54, height: 7, rx: 3, fill: '#B8343A' }), h('path', { d: 'M192 30h12', stroke: '#B8343A', 'stroke-width': 5, 'stroke-linecap': 'round' })),
  at({ skin: 3, hair: 'curly', hairColor: 0, outfit: 'green', pose: 'cheer' }, 12, 26, 92),
  h('path', { d: 'M92 66 L118 128', stroke: '#A87A45', 'stroke-width': 5, 'stroke-linecap': 'round' }), h('path', { d: 'M108 122 L128 118 L140 140 Q124 146 108 142 Z', fill: '#F6F1E4', stroke: '#CFC4A8', 'stroke-width': 2 }), h('path', { d: 'M115 124v16M122 122l4 18', stroke: '#CFC4A8', 'stroke-width': 2 }));
const mudPicture = () => scene('A happy, muddy dog, and Dad sitting in the mud with a mop.',
  h('circle', { cx: 206, cy: 26, r: 15, fill: '#FFD166' }), h('path', { d: 'M0 84 Q60 62 120 80 T240 74 V160 H0Z', fill: '#8FD67A' }), h('ellipse', { cx: 122, cy: 136, rx: 112, ry: 20, fill: '#8A5E3B' }), h('ellipse', { cx: 92, cy: 131, rx: 40, ry: 5, fill: '#A87A52' }),
  at({ skin: 1, hair: 'short', hairColor: 1, outfit: 'green', pose: 'cheer' }, 118, 12, 100),
  h('path', { transform: 'translate(-1 -20)', d: 'M169 91 Q161 86 154 94 Q162 98 169 94 Q176 98 184 94 Q177 86 169 91Z', fill: '#4A2F20' }), // Dad's moustache
  h('path', { d: 'M126 128 Q166 112 208 128 L206 142 Q166 150 126 142Z', fill: '#8A5E3B' }), h('g', { fill: '#8A5E3B' }, h('circle', { cx: 150, cy: 104, r: 5 }), h('circle', { cx: 182, cy: 99, r: 4 }), h('circle', { cx: 171, cy: 112, r: 6 })),
  h('path', { d: 'M208 60 L222 126', stroke: '#C99A5B', 'stroke-width': 5, 'stroke-linecap': 'round' }), h('path', { d: 'M212 122l20-4 4 20q-12 5-24 2z', fill: '#F6F1E4', stroke: '#CFC4A8', 'stroke-width': 2 }),
  h('g', {}, h('path', { d: 'M22 102 Q6 88 12 74', fill: 'none', stroke: '#C98A4B', 'stroke-width': 8, 'stroke-linecap': 'round' }), h('rect', { x: 20, y: 92, width: 66, height: 34, rx: 17, fill: '#D99A58' }), h('path', { d: 'M32 118v16M46 120v14M64 120v14M77 118v16', stroke: '#C98A4B', 'stroke-width': 9, 'stroke-linecap': 'round' }),
    h('circle', { cx: 88, cy: 80, r: 23, fill: '#D99A58' }), h('path', { d: 'M70 64 Q58 72 64 94 Q74 90 77 70Z', fill: '#A86A34' }), h('ellipse', { cx: 102, cy: 87, rx: 14, ry: 10, fill: '#F6DDBB' }), h('ellipse', { cx: 111, cy: 81, rx: 5, ry: 4, fill: '#3B2A20' }), h('circle', { cx: 91, cy: 74, r: 3.4, fill: '#2A1E1A' }), h('path', { d: 'M98 92 Q105 98 111 91', fill: 'none', stroke: '#7A3B2E', 'stroke-width': 2.4, 'stroke-linecap': 'round' }), h('path', { d: 'M101 95q4 10 8-1z', fill: '#F07C8A' }),
    h('g', { fill: '#8A5E3B' }, h('circle', { cx: 40, cy: 104, r: 6 }), h('circle', { cx: 56, cy: 113, r: 7 }), h('circle', { cx: 79, cy: 62, r: 4 }))));

// ---- the three lessons ----
const POT = [
  { s: 'The pot is at the top.', q: 'Where is the pot?', a: 'at the top' },
  { s: 'Tip, tip, tip!', q: 'What did the pot do?', a: 'it tipped', next: 'What do you think will happen?' },
  { s: 'Mop it, Sam!', q: 'What must Sam do?', a: 'mop it' },
];
const MUD = [
  { s: 'The dog is hot.', q: 'How does the dog feel?', a: 'hot' },
  { s: 'It ran to the mud.', q: 'Where did the dog go?', a: 'to the mud' },
  { s: 'It sat in the mud.', q: 'Why did it sit in the mud?', a: 'it was hot' },
  { s: 'Dad got a mop.', q: 'What did Dad get?', a: 'a mop', next: 'What do you think will happen?' },
  { s: 'The dog hit the mop.', q: 'What did the dog hit?', a: 'the mop' },
  { s: 'Dad sat in the mud!', q: 'Who sat in the mud now?', a: 'Dad' },
];
const LESSONS = {
  ears: { name: 'Ears first', world: 'W1', when: 'Would be lesson 1', about: 'Two sounds, then blending and rhyming by ear. The child reads no words yet.', steps: [
    sounds('ms', { model: 2 }),
    sayFast([['raincoat', 'rain, coat'], ['cupcake', 'cup, cake'], ['football', 'foot, ball'], ['fan', 'fffaaannn'], ['sun', 'sssuuunnn'], ['sam', 'sssaaammm']].map(([w, s]) => [w === 'sam' ? 'Sam' : w, s])),
    saySlowly([['am', 'aaammm'], ['sun', 'sssuuunnn'], ['us', 'uuusss'], ['Sam', 'sssaaammm']]),
    rhyme([['m', 'at', 'mat'], ['s', 'at', 'sat'], ['m', 'op', 'mop'], ['s', 'un', 'sun']]),
    { ...sounds('msmssm'), title: 'Sounds Again' },
  ] },
  story: { name: 'The first story', world: 'W1', when: 'Would come around lesson 8', about: 'Seven words to sound out, then a tiny story read twice. The picture comes last.', steps: [
    sounds('otpmisa'),
    rhyme([['t', 'op', 'top'], ['m', 'op', 'mop'], ['p', 'op', 'pop']]),
    soundOut(8, 'o', ['mop', 'top', 'pot', 'tip', 'it', 'Sam', 'at']),
    readOnce(POT), readTwice(POT),
    picture(potPicture, [['What is Sam holding?', '(a mop)'], ['Why does he need it?', '(the pot tipped)'], ['Did you ever spill something? What did you do?', 'Any answer is right.']]),
  ] },
  fast: { name: 'The fast way', world: 'W2', when: 'Would come around lesson 16', about: 'Eight words sounded out, then read at a glance. A longer story with questions.', steps: [
    sounds('rudghn'),
    soundOut(16, 'r', ['mud', 'ran', 'dog', 'hot', 'got', 'mop', 'hit', 'sat']),
    fastWay(['dog', 'ran', 'mud', 'hot', 'sat', 'got', 'hit', 'mop']),
    readOnce(MUD, { fast: true }), readTwice(MUD, { fast: true }),
    picture(mudPicture, [['Who is in the mud?', '(the dog and Dad)'], ['Is the dog happy? How can you tell?', 'Any good reason.'], ['What would you do now?', 'Any answer is right.']]),
  ] },
};

// ---- moving about: #ears/2 is the third step of the first lesson ----
let curriculum, speech, mounted = null, from = -1;
const go = (hash) => { location.hash = hash; };
function show() {
  if (mounted && mounted.cleanup) mounted.cleanup();
  const [id, n] = location.hash.replace('#', '').split('/'), lesson = LESSONS[id];
  mounted = !lesson ? home() : n === 'end' ? end(id, lesson) : step(id, lesson, Math.min(Math.max(Number(n) || 0, 0), lesson.steps.length - 1));
  app.replaceChildren(mounted); scrollTo(0, 0);
  if (!lesson) from = -1;
}
function home() {
  return h('main', { class: 'try-home practice-world', dataset: { world: 'W1' } }, ...landscape(), h('div', { class: 'try-in' },
    h('h1', {}, 'Try the new lessons'),
    h('p', { class: 'try-note' }, 'Three test lessons. Nothing here is saved, and your child\'s place in the app does not change. The strip at the bottom tells you what to say.'),
    ...Object.entries(LESSONS).map(([id, l]) => h('button', { class: 'try-pick', type: 'button', onclick: () => go(`${id}/0`) }, h('em', {}, l.when), h('b', {}, l.name), h('span', {}, l.about)))));
}
function step(id, lesson, i) {
  const s = lesson.steps[i], ctx = { store, speech, curriculum, router: { back: () => go(''), go: () => go('') } };
  const shell = makeShell({ ctx, title: s.title, color: s.color, steps: lesson.steps.length, pos: i, from, isLast: i === lesson.steps.length - 1, soundKeys: Object.keys(curriculum.sounds), backLabel: 'Back to the test lessons', world: lesson.world });
  from = i;
  const root = shell.mount(s.make({ ...ctx, refresh: shell.refresh }), () => go(i < lesson.steps.length - 1 ? `${id}/${i + 1}` : `${id}/end`));
  if (s.quiet) root.classList.add('no-speaker');
  return root;
}
function end(id, lesson) {
  const ids = Object.keys(LESSONS), next = ids[ids.indexOf(id) + 1];
  return h('main', { class: 'try-home practice-world', dataset: { world: lesson.world } }, ...landscape(), h('div', { class: 'try-in try-end' },
    h('div', { class: 'try-card' }, h('div', { class: 'try-pip' }, pipSvg({ pose: 'cheer' })), h('h1', {}, 'You did it!'), h('p', {}, `That was "${lesson.name}".`)),
    next ? h('button', { class: 'btn big', type: 'button', onclick: () => go(`${next}/0`) }, `Next: ${LESSONS[next].name}`) : null,
    h('button', { class: 'btn', type: 'button', onclick: () => go('') }, 'All test lessons')));
}

fetch('data/curriculum.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((c) => {
  curriculum = c; speech = createSpeech({ store, curriculum });
  addEventListener('hashchange', show); show();
}).catch(() => { app.replaceChildren(h('main', { class: 'try-home' }, h('p', {}, 'The lessons did not load. Check your connection, then reload the page.'))); });
