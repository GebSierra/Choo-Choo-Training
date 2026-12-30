// Validates data/curriculum.json against the fixed teaching rules (PLAN.md 5.1).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib.mjs';
import { scriptToParts, slowSounds, firstSoundOut } from '../js/scripts.js';
import { GLYPHS } from '../js/glyphs.js';
import { ACCENT } from '../js/theme.js';
import { ORDER, ORDER_SOUNDS, BLENDS, soundOfLetter, spellingsOf, lettersOfSounds, letterUnits, isReadable, isReadableBlends, isReadableEndings, isReadablePatterns, isBlendKey, isEndKey, isPatternKey, PATTERN_KEYS, PAT, patternOf, vowelLength, endingKeyOf, endingSay, wordPartsOf, ENDED, PARTS } from '../js/order.js';
import { sackPool, roundCaps, practiceRounds, heartTaught } from '../js/lessons.js';

export const LETTER_NAMES = ['ay', 'bee', 'cee', 'see', 'dee', 'ee', 'ef', 'gee', 'aitch', 'eye', 'jay', 'kay', 'el', 'em', 'en', 'oh', 'pee', 'cue', 'ar', 'ess', 'tee', 'you', 'vee', 'double', 'ex', 'wye', 'zee'];
// Picture words whose letters are all taught but are not spelt with the plain sounds (a schwa, ar, a long e), so they are only said (sayOnly), never shown as letters.
export const IRREGULAR_PICTURES = ['wagon', 'yarn', 'zebra', 'queen', 'thumb', 'ball']; // thumb (silent b) and ball (the a before ll) are spelt with taught letters but not read that way
// Words where s says z, which a child must not learn as an s word.
export const S_SAYS_Z = ['as', 'is', 'his', 'has', 'was', 'does', 'goes', 'hers', 'ours', 'yours'];
// Letters that look like each other, so they never stand together in a game or a Quick Check (mirror and look-alike pairs).
import { LOOKALIKE, boardWords, middleFor, TAP_GAMES, EXTRA_MIDDLES } from '../js/games-data.js';
import { tasksFor } from '../js/lessons.js';
export const LOOKALIKE_PAIRS = LOOKALIKE;
export const lookAlike = (x, y) => LOOKALIKE_PAIRS.some((p) => (p[0] === x && p[1] === y) || (p[0] === y && p[1] === x));
// Contrast of a colour on white (WCAG), so a glyph in its accent stays visible.
export const contrastOnWhite = (hex) => {
  const ch = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 1.05 / (0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2] + 0.05);
};
const nameRe = new RegExp(`\\b(${LETTER_NAMES.join('|')})\\b`, 'i');
// Text to speech must never get a single letter or a run of one letter ("m", "mmm").
export const isIsolated = (t) => { const z = t.trim().toLowerCase().replace(/[^a-z]/g, ''); return z.length === 1 || (z.length > 1 && /^(.)\1+$/.test(z)); };
// A capital is fine at the start of a sentence, nowhere else.
const strayCaps = (s) => /[A-Z]/.test(s.replace(/(^|[.!?]\s+)[A-Z]/g, '$1'));

// Every string in the curriculum that text to speech may receive.
export function spokenStrings(c) {
  const out = [];
  for (const s of Object.values(c.sounds)) s.words.forEach((w) => out.push(w.word));
  for (const L of c.lessons) {
    for (const part of [...L.intro, ...L.introQuiet, ...L.quickCheck.prompt, ...L.quickCheck.promptQuiet]) if (part.tts !== undefined) out.push(part.tts);
    L.sayingSounds.forEach((w) => out.push(w.word));
  }
  for (const g of Object.values(c.games || {})) out.push(g.say);
  return out;
}

// Width and height of a WebP file from its header (lossy, lossless or extended), or null if it is not a WebP.
export function webpSize(file) {
  const b = fs.readFileSync(file);
  if (b.length < 30 || b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') return null;
  const kind = b.toString('ascii', 12, 16);
  if (kind === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  if (kind === 'VP8L') return { w: 1 + (((b[22] & 0x3f) << 8) | b[21]), h: 1 + (((b[24] & 0xf) << 10) | (b[23] << 2) | ((b[22] & 0xc0) >> 6)) };
  if (kind === 'VP8X') return { w: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), h: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
  return null;
}

export function checkCurriculum(c, root = ROOT) {
  const errors = [];
  const err = (m) => errors.push(m);
  if ((c.lessons || []).map((L) => L.sound).join(' ') !== ORDER) err(`lessons must teach ${ORDER} in order (js/order.js)`);

  // Collect every string with its path.
  const strings = [];
  (function walk(v, p) {
    if (typeof v === 'string') strings.push([p, v]);
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${p}[${i}]`));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, p ? `${p}.${k}` : k);
  })(c, '');

  // No letter names in any string that could be shown or spoken (paths and URLs are not spoken).
  for (const [p, s] of strings) {
    if (/(^|\.)(image|clip)$/.test(p)) continue;
    if (/^heartWords\.[^.]+\.(word|phrase|find\[\d\])$|\.hearts?\[\d+\]$/.test(p)) continue; // a heart word is a word (you), not a letter name (u)
    const m = s.match(nameRe);
    if (m) err(`${p}: contains letter name "${m[0]}" in "${s}"`);
  }

  // A clipped sound (t d g p h b l ...) is short: never written stretched ("ttt") anywhere in the data.
  const clippedLetters = Object.values(c.sounds || {}).filter((x) => x.hold === false).flatMap((x) => [x.glyph, ...(x.alt || [])]).filter((k) => k.length === 1); // single letters; the digraph notations (shhh, thhh) are checked below
  const STRETCHED_DIGRAPH = /shhh|thhh/g; // the grown-up's held digraph (sh) and the buzzing th: not a stretched h-
  for (const [p, s] of strings) {
    if (/(^|\.)(image|clip)$/.test(p)) continue;
    for (const k of clippedLetters) if (new RegExp(`${k}{3,}`, 'i').test(s.replace(STRETCHED_DIGRAPH, ''))) err(`${p}: "${s}" stretches the clipped sound ${k}-`);
  }
  // The parent's words for the sound: "aaa as in apple", "iii as in igloo" (stretched, as on the round card), never a bare letter.
  // World 4: how the grown-up writes a digraph (docs/CURRICULUM.md): sh is held (shhh); ch, th (quiet), ck, wh, ng, nk are clipped (ch-, th-, k-, w-, ng-, nk-); ff is held (fff)
  const DIGRAPH_TEXT = { sh: 'shhh', ch: 'ch-', th: 'th-', ck: 'k-', ff: 'fff', wh: 'w-', ng: 'ng-', nk: 'nk-' };
  for (const [k, sd] of Object.entries(c.sounds || {})) {
    const heldText = sd.blend || sd.part || sd.pattern ? sd.sayItLike : DIGRAPH_TEXT[k] || k.repeat(3); // World 5: a blend is written as the glide (ssst-, bl-); every letter keeps its own sound. World 6: a word part is written as its own notation (sss, iz-, ing-, nap-kin)
    if (sd.asIn && !new RegExp(`\\b${heldText} as in ${sd.asIn}`).test(`${sd.sayItLike} as in ${sd.asIn}`)) err(`sounds.${k}: sayItLike and asIn must read "${heldText} as in ${sd.asIn}"`);
    if ('aioue'.includes(k) && sd.asIn && !new RegExp(`\\b${k.repeat(3)} as in ${sd.asIn}`).test(sd.howTo)) err(`sounds.${k}.howTo must say "${k.repeat(3)} as in ${sd.asIn}", never a bare letter`);
    const sayLetter = sd.alt && sd.alt.length ? sd.alt[0] : k; // c and k: the parent writes the sound as k-
    const clippedText = DIGRAPH_TEXT[k] || (k === 'x' ? 'ks-' : k === 'q' ? 'kw-' : `${sayLetter}-`); // x is two sounds (ks-) and qu says kw-
    if (sd.hold === false && !sd.blend && !sd.part && !sd.pattern && sd.sayItLike !== clippedText) err(`sounds.${k}: a clipped sound is written "${clippedText}"`);
    if (sd.hold === true && !sd.blend && !/^(.)\1\1$/.test(sd.sayItLike) && !sd.asIn && sd.sayItLike !== DIGRAPH_TEXT[k]) err(`sounds.${k}: a held sound is written as a run like "fff"`);
    for (const w of [...(sd.words || []), ...(sd.startWords || [])]) if (S_SAYS_Z.includes(w.word)) err(`sounds.${k}: "${w.word}" is a word where s says z`);
  }

  // Every picture tile exists and stays small enough to precache (under 70 KB).
  for (const [p, s] of strings) {
    if (!/(^|\.)image$/.test(p)) continue;
    const f = path.join(root, s);
    if (!fs.existsSync(f)) err(`${p}: picture missing on disk: ${s}`);
    else {
      if (fs.statSync(f).size > 70 * 1024) err(`${p}: picture is over 70 KB: ${s}`);
      if (!s.endsWith('.webp')) err(`${p}: picture must be a .webp: ${s}`);
      else { const d = webpSize(f); if (!d || d.w < 64 || d.h < 64 || d.w > 512 || d.h > 512) err(`${p}: picture size ${d ? d.w + 'x' + d.h : 'unreadable'} is outside 64 to 512 px: ${s}`); }
    }
  }

  // No tts part is a single letter or a run of one repeated letter.
  const checkParts = (parts, p) => {
    (parts || []).forEach((part, i) => {
      if (part.tts !== undefined) {
        if (isIsolated(part.tts)) err(`${p}[${i}]: tts "${part.tts}" is an isolated sound and must be a clip`);
      } else if (part.clip !== undefined) {
        if (!c.sounds[part.clip]) err(`${p}[${i}]: unknown clip "${part.clip}"`);
      } else err(`${p}[${i}]: part needs tts or clip`);
    });
  };

  // Quiet variants are spoken when the grown up says the sound: text only, never a clip.
  const checkQuiet = (parts, p) => {
    if (!Array.isArray(parts) || !parts.length) return err(`${p} missing`);
    checkParts(parts, p);
    parts.forEach((part, i) => { if (part.tts === undefined) err(`${p}[${i}]: a quiet variant may only contain tts parts`); });
  };

  // Owner 2026-10-08: no outside YouTube links anywhere (the Alphabet song and the Sound Story playlist are gone).
  for (const [p, v] of strings) if (/youtu\.?be|https?:\/\//i.test(v)) err(`${p}: no outside links are allowed in the curriculum ("${v.slice(0, 60)}")`);
  for (const k of ['playlistUrl', 'alphabetSongUrl']) if (k in c) err(`${k} must be gone (no outside YouTube links)`);
  const sounds = c.sounds || {};
  for (const [k, s] of Object.entries(sounds)) {
    // A recorded clip is optional (the grown up says the sounds); a sound without one has clip: null.
    if (s.clip !== null && !/\.(mp3|webm)$/.test(s.clip || '')) err(`sounds.${k}.clip must be .mp3 (a .webm next to it is tried second) or null`);
    if (typeof s.hold !== 'boolean') err(`sounds.${k}.hold must be true or false`);
    if (!GLYPHS[s.glyph]) err(`sounds.${k}: no glyph of ours for this taught letter`);
    if (s.alt !== undefined && (!Array.isArray(s.alt) || !s.alt.length || s.alt.join() !== spellingsOf(k).slice(1).join() || !s.alt.every((x) => GLYPHS[x] && /^[a-z]{1,2}$/.test(x)))) err(`sounds.${k}.alt must list the other spellings of order.js SPELLINGS, each with a glyph of ours`);
    if (spellingsOf(k).length > 1 && s.alt === undefined) err(`sounds.${k}.alt missing (it has ${spellingsOf(k).length} spellings in order.js)`);
    if (s.glyph !== (s.blend ? spellingsOf(k)[0] : k)) err(`sounds.${k}.glyph must equal its key (a blend lesson: its first pair)`);
    if (s.blend && (!Array.isArray(s.pairs) || s.pairs.map((x) => x.g).join() !== spellingsOf(k).join() || s.pairs.some((x) => !x.say || !x.asIn))) err(`sounds.${k}.pairs must list the pairs of order.js SPELLINGS, each with say and asIn`);
    if (s.glyph !== s.glyph.toLowerCase()) err(`sounds.${k}.glyph not lowercase`);
    if (s.sayItLike !== s.sayItLike.toLowerCase()) err(`sounds.${k}.sayItLike not lowercase`);
    for (const f of ['asIn', 'doNotSay']) if (s[f] && strayCaps(s[f])) err(`sounds.${k}.${f} has a capital letter`);
    if (strayCaps(s.howTo || '')) err(`sounds.${k}.howTo has a capital letter outside a sentence start`);
    if (!Array.isArray(s.words) || (!s.words.length && !s.noPictures)) err(`sounds.${k}.words missing (only a sound flagged noPictures may have none: no picture tile with that spelling exists yet)`);
    (s.words || []).forEach((w, i) => {
      if (w.word !== w.word.toLowerCase()) err(`sounds.${k}.words[${i}].word not lowercase`);
      if (w.word === 'as') err(`sounds.${k}.words[${i}] is "as"`);
      if (isIsolated(w.word)) err(`sounds.${k}.words[${i}] "${w.word}" is an isolated sound and is spoken by tts`);
      if (w.image && !fs.existsSync(path.join(root, w.image))) err(`sounds.${k}.words[${i}].image missing on disk: ${w.image}`);
    });
  }

  // Letter Hunt: one spoken line, and, and distractor letters per taught sound.
  for (const kind of ['hunt']) {
    const g = (c.games || {})[kind];
    const p = `games.${kind}`;
    if (!g) { err(`${p} missing`); continue; }
    if (typeof g.say !== 'string' || !g.say || isIsolated(g.say)) err(`${p}.say must be a sentence of words`);
    else if (strayCaps(g.say)) err(`${p}.say has a capital outside a sentence start`);
    for (const k of Object.keys(sounds)) {
      const d = (g.distractors || {})[k];
      if (!Array.isArray(d) || d.length < 3) { err(`${p}.distractors.${k} needs at least three letters`); continue; }
      if (d.length < 6) err(`${p}.distractors.${k} needs at least six letters (Letter Hunt re-deals with six distractors even in a short landscape)`);
      d.forEach((x) => { if (lookAlike(x, k)) err(`${p}.distractors.${k} "${x}" looks like the target`); });
      if (new Set(d).size !== d.length) err(`${p}.distractors.${k} repeats a letter`);
      d.forEach((x) => { if (!/^[a-z]$/.test(x)) err(`${p}.distractors.${k} "${x}" must be one lowercase letter`); });
      if (d.includes(k)) err(`${p}.distractors.${k} contains its own target`);
    }
  }

  // The lesson frame (js/lessons.js tasksFor, docs/LESSON-REBUILD.md): the middle holds 2 to 4 owner-approved activities, always
  // Saying Sounds (blending and reading words) and Track Tracing; `games` lists the tap games in it; Board needs its words;
  // Word Cars (sayingWords) is gone; no two neighbouring lessons share a middle.
  {
    const ord = (c.lessons || []).map((x) => x.sound);
    const APPROVED = ['sounds', 'writing', 'hunt', 'signals', 'wagons', 'board', 'chains', 'couple', 'split', 'magic']; // chains: Add a Car, World 5; couple: Couple a Car and split: Clap, Split, Glue, World 6; magic: Magic e Car, World 7
    for (const L of c.lessons || []) {
      const m = L.middle, g = L.games;
      if (!Array.isArray(m) || m.length < 2 || m.length > (EXTRA_MIDDLES[L.number] ? 5 : 4) || !m.every((k) => APPROVED.includes(k)) || new Set(m).size !== m.length) err(`lesson ${L.number}.middle must hold 2 to 4 different activities (5 for a lesson in EXTRA_MIDDLES) from ${APPROVED.join(', ')}`);
      else {
        if (!m.includes('sounds') || (!m.includes('writing') && !(L.part === 'chunk' || L.part === 'mix' || L.pattern === 'mix'))) err(`lesson ${L.number}.middle needs Saying Sounds (blending, reading words) and Track Tracing (writing; the bigger-word lessons 48 to 50 split and glue instead, and the mixed pattern review 57 reads and couples)`);
        if (m.includes('couple') && !(L.couples || []).length) err(`lesson ${L.number} lists couple but has nothing to couple`);
        if (m.includes('split') && !(L.splits || []).length) err(`lesson ${L.number} lists split but has nothing to split`);
        if (m.join() !== middleFor(ord, L.number).join()) err(`lesson ${L.number}.middle is ${m.join()} but js/games-data.js MIDDLES says ${middleFor(ord, L.number).join()}`);
        if (!Array.isArray(g) || g.join() !== m.filter((k) => TAP_GAMES.includes(k)).join()) err(`lesson ${L.number}.games must be the tap games of its middle (${m.filter((k) => TAP_GAMES.includes(k)).join()})`);
        if (m.includes('signals') && L.number < 2) err(`lesson ${L.number}: Green Light needs a second sound`);
        if (m.includes('board') && !L.board) err(`lesson ${L.number} lists board but has no board words`);
      }
      if ('sayingWords' in L) err(`lesson ${L.number}.sayingWords must be gone (Word Cars was removed from the lessons)`);
      const prev = c.lessons[L.number - 2];
      if (prev && Array.isArray(prev.middle) && Array.isArray(m) && prev.middle.join() === m.join()) err(`lessons ${prev.number} and ${L.number} have the same middle (${m.join()})`);
      const tasks = tasksFor(L).map((t) => t.type);
      if (tasks.at(-1) !== 'check') err(`lesson ${L.number} must end with Ticket Check`);
      if (tasks.at(-2) !== 'practice') err(`lesson ${L.number} must end with the closing review, then Ticket Check`);
      if (tasks[0] !== (L.number === 1 ? 'newLetter' : 'review')) err(`lesson ${L.number} must open with ${L.number === 1 ? 'New Sound' : 'Letter Review'} (got ${tasks[0]})`);
      if (tasks[tasks.indexOf('newLetter') + 1] !== 'mouth') err(`lesson ${L.number}: Watch My Mouth must follow New Sound`);
      if (tasks.some((t) => ['words', 'story'].includes(t))) err(`lesson ${L.number} still has Word Cars or the Sound Story`);
      if (L.number > 1 && !(L.review || []).length) err(`lesson ${L.number} has nothing to review`);
    }
    for (const [k, s] of Object.entries(c.sounds || {})) {
      // Watch My Mouth: "How to make this sound", one to three short sentences, voice on or off.
      const m = s.mouth, sentences = m && typeof m.text === 'string' ? m.text.split(/(?<=[.!?])\s+/).filter(Boolean) : [];
      if (!m || (typeof m.voice !== 'boolean' && !(s.part && m.voice === null)) || sentences.length < 1 || sentences.length > 4 || m.text.length > 120) err(`sounds.${k}.mouth needs voice (true or false; null only for a word part whose voice depends on the word) and 1 to 4 short sentences (at most 120 characters)`);
      else if (m.voice !== null && !new RegExp(`Voice ${m.voice ? 'on' : 'off'}\\.$`).test(m.text)) err(`sounds.${k}.mouth.text must end with "Voice ${m.voice ? 'on' : 'off'}."`);
    }
    for (const [k, s] of Object.entries(c.sounds || {})) if (s.clip !== null && s.clip !== `assets/audio/sounds/${k}.mp3`) err(`sounds.${k}.clip must be assets/audio/sounds/${k}.mp3 or null`);
    if ((c.games || {}).barn) err('games.barn must be gone (Barn Doors was removed in 1.9.3)');
  }
  // Station Board words: 3 or 4 per lesson, taught letters only, each target once in its word, no word twice.
  for (const L of c.lessons || []) {
    if (!L.board) continue;
    const taught = c.lessons.slice(0, L.number).map((x) => x.sound), seenW = new Set();
    if (!Array.isArray(L.board) || L.board.length < 3 || L.board.length > 4) err(`lesson ${L.number}.board needs 3 or 4 entries`);
    for (const b of L.board) {
      const where = `lesson ${L.number}.board ${b.word}`;
      if (typeof b.word !== 'string' || b.word.length < 2 || b.word.length > 4) err(`${where}: a word of 2 to 4 letters`);
      else if (!isReadable(b.word, lettersOfSounds(taught))) err(`${where}: a letter is not taught by lesson ${L.number}`);
      else if (S_SAYS_Z.includes(b.word)) err(`${where}: s says z`);
      if (!taught.includes(b.target) || letterUnits(b.word, L.number).filter((ch) => soundOfLetter(ch) === b.target).length !== 1) err(`${where}: target ${b.target} must be taught and appear exactly once`);
      if (seenW.has(b.word)) err(`lesson ${L.number}.board repeats ${b.word}`);
      seenW.add(b.word);
    }
  }
  // The tap games (Green Light, Wagon Parade, Station Board): one spoken line each, no distractors needed.
  for (const kind of ['signals', 'wagons', 'board']) {
    const g = (c.games || {})[kind];
    if (!g) { if (kind === 'signals') err('games.signals missing'); continue; }
    if (typeof g.say !== 'string' || !g.say || isIsolated(g.say)) err(`games.${kind}.say must be a sentence of words`);
    else if (strayCaps(g.say)) err(`games.${kind}.say has a capital outside a sentence start`);
  }

  // Sound sack: each sound's start words, the shared pool of words that start with none of the taught sounds, and the checkpoints.
  const sackSay = ((c.games || {}).sack || {}).say;
  if (typeof sackSay !== 'string' || !sackSay || isIsolated(sackSay)) err('games.sack.say must be a sentence of words');
  else if (strayCaps(sackSay)) err('games.sack.say has a capital outside a sentence start');
  const wordOk = (w, p, letters) => {
    if (!w || typeof w.word !== 'string' || !/^[a-z]{2,}$/.test(w.word)) return err(`${p}.word must be a lowercase word`);
    if (!w.emoji && !w.image) err(`${p} needs a picture`);
    if (w.image && !fs.existsSync(path.join(root, w.image))) err(`${p}.image missing on disk: ${w.image}`);
    if (letters && !letters.includes(w.word[0])) err(`${p} "${w.word}" must begin with ${letters.join(' or ')}`);
  };
  for (const [k, s] of Object.entries(sounds)) (s.startWords || []).forEach((w, i) => { wordOk(w, `sounds.${k}.startWords[${i}]`); if (!s.pattern && !spellingsOf(k).some((sp) => w.word.startsWith(sp))) err(`sounds.${k}.startWords[${i}] "${w.word}" does not begin with ${spellingsOf(k).join(' or ')}`); });
  // Practicing Words: every sound has a non-empty list of its own start words, and every lesson gets three different rounds.
  for (const [k, s] of Object.entries(sounds)) {
    if (s.endOnly || s.noPictures) { if ((s.practice || []).length || (s.startWords || []).length) err(`sounds.${k} is heard at the end of words: no practice or start words`); continue; }
    if (s.blend || s.pattern) { (s.practice || []).forEach((w) => { if (!(s.startWords || []).some((x) => x.word === w)) err(`sounds.${k}.practice "${w}" is not one of its startWords`); }); continue; } // World 5: only the pictures that start with the lesson's first pair (snail, snake). World 7: a pattern lesson practices the pictures of its tiles (cake, kite)
    if (!Array.isArray(s.practice) || !s.practice.length) { err(`sounds.${k}.practice must be a non-empty list`); continue; }
    s.practice.forEach((w) => { if (!(s.startWords || []).some((x) => x.word === w)) err(`sounds.${k}.practice "${w}" is not one of its startWords`); if (!spellingsOf(k).some((sp) => w.startsWith(sp))) err(`sounds.${k}.practice "${w}" does not begin with ${k}`); });
  }
  for (const L of c.lessons || []) {
    const r = practiceRounds(c, L);
    if (r.length !== 3 || new Set(r.map((x) => x.word)).size !== 3) err(`lesson ${L.number}: Practicing Words needs three different rounds (${r.map((x) => x.word).join(', ')})`);
  }
  const pool = c.gameDistractors || [];
  if (pool.length < 6) err('gameDistractors needs at least six words');
  pool.forEach((w, i) => {
    wordOk(w, `gameDistractors[${i}]`);
    for (const a of w.avoid || []) if (!sounds[a]) err(`gameDistractors[${i}].avoid "${a}" is not a sound`);
  });
  if (new Set(pool.map((w) => w.word)).size !== pool.length) err('gameDistractors repeats a word');
  // Pictures that read as something else are not used anywhere: a paint can (red), a knife in the jam picture, a broom (mop), a duck (goose), a paint bucket (yellow).
  const everyWord = [...Object.values(sounds).flatMap((s) => [...s.words, ...(s.startWords || [])]), ...pool, ...(c.lessons || []).flatMap((L) => [...L.sayingSounds, ...(L.quickCheck ? L.quickCheck.options : [])])].map((w) => w.word);
  for (const bad of ['red', 'jam', 'mop', 'goose', 'yellow']) if (everyWord.includes(bad)) err(`"${bad}" has a misleading picture and must not be used`);
  // Look-alikes: n-words never show in an m round, egg never in an a round.
  for (const w of pool) {
    if (w.word[0] === 'n' && !(w.avoid || []).includes('m')) err(`gameDistractors "${w.word}" looks like an m word and must avoid "m"`);
    if (w.word === 'egg' && !(w.avoid || []).includes('a')) err('gameDistractors "egg" must avoid "a"');
  }
  // A book stop: data/books/<book>.json. Every word the child reads uses only letters taught by then (or a listed sight word).
  const bookChecks = (k, p) => {
    let book;
    try { book = JSON.parse(fs.readFileSync(path.join(root, 'data/books', `${k.book}.json`), 'utf8')); } catch (e) { return err(`${p}: data/books/${k.book}.json unreadable (${e.message})`); }
    if (book.id !== k.book) err(`${p}: book id "${book.id}" must be "${k.book}"`);
    if (!k.title) err(`${p}.title missing`);
    if (!Array.isArray(k.needs) || !k.needs.length) return err(`${p}.needs missing`);
    const first = (c.lessons || []).findIndex((_, n) => k.needs.every((s) => (c.lessons || []).slice(0, n + 1).some((L) => L.sound === s)));
    if (k.after !== first + 1) err(`${p}.after is ${k.after} but every needed sound is taught by lesson ${first + 1}`);
    if (JSON.stringify(book.needs) !== JSON.stringify(k.needs)) err(`${p}: the book's needs differ from the stop's`);
    const sight = [...(book.sight || []).map((w) => w.toLowerCase()), ...heartTaught(c, k.after).map((w) => w.toLowerCase())]; // a taught heart word is readable
    const readable = (text, where) => {
      for (const tok of text.split(' ').map((t) => t.replace(/[^\p{L}]/gu, '').toLowerCase()).filter(Boolean)) {
        if (!sight.includes(tok) && !isReadable(tok, lettersOfSounds(k.needs))) err(`${p} ${where}: "${tok}" uses a letter that is not taught yet and is not a sight word`);
      }
    };
    const pages = book.pages || [];
    pages.forEach((pg, n) => {
      const w = `page ${n + 1}`;
      const kind = pg.kind || 'page';
      if (!['page', 'drag', 'review'].includes(kind)) err(`${p} ${w}: kind "${kind}" must be page, drag or review`);
      for (const f of ['child', 'slider']) if (pg[f] !== undefined) { if (/\{name\}/.test(pg[f])) err(`${p} ${w}.${f} must not contain {name}`); readable(pg[f], `${w}.${f}`); }
      if (pg.slider !== undefined && !String(pg.child || '').split(' ').includes(pg.slider)) err(`${p} ${w}: slider "${pg.slider}" is not in child`);
      for (const word of pg.words || []) { if (/\{name\}/.test(word)) err(`${p} ${w}.words must not contain {name}`); readable(word, `${w}.words`); }
      if (pg.sound !== undefined) {
        const m = /^([a-z])\1{2,}$/.exec(pg.sound);
        if (!m) err(`${p} ${w}.sound "${pg.sound}" must be one letter repeated three or more times`);
        else if (!k.needs.includes(m[1]) || !(sounds[m[1]] && sounds[m[1]].hold === true)) err(`${p} ${w}.sound "${pg.sound}" must be a held sound the book needs`);
      }
      if (pg.tap && !['toot', 'wave', 'giggle', 'bounce', 'walk'].includes(pg.tap.anim)) err(`${p} ${w}.tap.anim "${pg.tap.anim}" is not one of the five`);
      if (pg.tap && !['train', 'friend', 'emoji', 'pip'].includes(pg.tap.on)) err(`${p} ${w}.tap.on "${pg.tap.on}" is not train, friend, emoji or pip`);
      if (kind === 'review' && !(pg.words || []).length) err(`${p} ${w}: a review page needs words`);
    });
    if (!pages.length || (pages[pages.length - 1].kind || 'page') !== 'review') err(`${p}: the last page must be a review`);
  };

  // Read It Again (kind "reread"): 2 to 4 short sentences, every word spelt with sounds taught by `after` or one of the heart words Story 1 uses.
  const rereadChecks = (k, p) => {
    if (!k.title) err(`${p}.title missing`);
    if (!Number.isInteger(k.after) || k.after < 1 || k.after > (c.lessons || []).length) err(`${p}.after must be a lesson number`);
    if (!Array.isArray(k.story) || k.story.length < 2 || k.story.length > 4) return err(`${p}.story must have 2 to 4 sentences`);
    const taught = lettersOfSounds((c.lessons || []).slice(0, k.after).map((L) => L.sound));
    const heartBy = heartTaught(c, k.after).map((w) => w.toLowerCase());
    const sight = [...(k.sight || []).map((w) => String(w).toLowerCase()), ...heartBy];
    for (const w of (k.sight || []).map((x) => String(x).toLowerCase())) if (!heartBy.includes(w)) err(`${p}.sight "${w}" is not a heart word taught by lesson ${k.after}`);
    k.story.forEach((sentence, i) => {
      if (typeof sentence !== 'string' || !/^[A-Z][A-Za-z !,]*[.!?]$/.test(sentence)) err(`${p}.story[${i}] must be one plain sentence (letters, spaces, a final . ! or ?)`);
      const words = String(sentence).toLowerCase().replace(/[.!?,]/g, '').split(/\s+/).filter(Boolean);
      if (words.length > 6) err(`${p}.story[${i}] is longer than 6 words`);
      for (const w of words) if (!sight.includes(w) && !isReadable(w, taught)) err(`${p}.story[${i}] "${w}" is not readable by lesson ${k.after}`);
    });
    for (const f of ['words', 'rounds', 'offHoldMs', 'onHoldMs', 'gapMs', 'minRunMs', 'endMs']) if (f in k) err(`${p}.${f} belongs to the old Smooth Ride`);
    if (c.games && c.games.ride) err('games.ride is the old Smooth Ride text');
  };

  // Review Stop (kind "review"): a short run of lesson games on letters already taught, Ticket Check last, nothing past `after`.
  const reviewChecks = (k, p) => {
    if (!k.title) err(`${p}.title missing`);
    if (!Number.isInteger(k.after) || k.after < 1 || k.after > (c.lessons || []).length) err(`${p}.after must be a lesson number`);
    if (!Array.isArray(k.plan) || k.plan.length < 3 || k.plan.length > 5) return err(`${p}.plan must list 3 to 5 activities`);
    k.plan.forEach((a, i) => {
      const q = `${p}.plan[${i}]`;
      if (!['hunt', 'signals', 'wagons', 'board', 'check', 'read', 'chains', 'couple', 'split', 'magic'].includes(a.task)) err(`${q}.task "${a.task}" is not one of the fun games, the first-word step or Ticket Check`);
      if (a.task === 'read') { if (k.id !== 'v1' || !Array.isArray(a.words) || a.words.join() !== 'ma,mama') err(`${q}: the reading step is only in the first stop and reads ma, then mama`); else for (const w of a.words) if (!isReadable(w, lettersOfSounds(ORDER_SOUNDS.slice(0, k.after)))) err(`${q}: "${w}" is not readable by lesson ${k.after}`); }
      const L = (c.lessons || []).find((x) => x.number === a.lesson);
      if (!L || a.lesson > k.after) return err(`${q}.lesson ${a.lesson} is not taught by lesson ${k.after}`);
      if (a.task === 'signals' && a.lesson < 2) err(`${q}: Green Light needs two sounds`);
      if (a.task === 'board' && !(L.board && L.board.length)) err(`${q}: lesson ${a.lesson} has no Station Board words`);
      if (a.task === 'check' && !L.quickCheck) err(`${q}: lesson ${a.lesson} has no Ticket Check`);
      if (a.task === 'couple' && !(L.couples || []).length) err(`${q}: lesson ${a.lesson} has nothing to couple`);
      if (a.task === 'split' && !(L.splits || []).length) err(`${q}: lesson ${a.lesson} has nothing to split`);
      if (a.task === 'magic' && !(L.magic || []).length) err(`${q}: lesson ${a.lesson} has no magic e words`);
    });
    // the grown-up's end message: N sounds, W words counted from data/words-decodable.json, examples from it that use only taught letters
    const wj = JSON.parse(fs.readFileSync(path.join(root, 'data/words-decodable.json'), 'utf8')), list = [...wj.words, ...(wj.blendWords || []), ...(wj.endingWords || []), ...(wj.patternWords || [])]; // World 5: blendWords count once every blend they use is taught; World 6: endingWords once their word part is taught too
    const taughtK = lettersOfSounds(ORDER_SOUNDS.slice(0, k.after)), fresh = list.filter((w) => ((wj.patternWords || []).includes(w) ? isReadablePatterns(w, taughtK) : (wj.endingWords || []).includes(w) ? isReadableEndings(w, taughtK) : (wj.blendWords || []).includes(w) ? isReadableBlends(w, taughtK) : isReadable(w, taughtK)));
    const soundCount = ORDER_SOUNDS.slice(0, k.after).filter((x) => !isBlendKey(x) && !isEndKey(x) && !isPatternKey(x)).length; // a blend is not a sound, an ending is not a sound, and a long-vowel pattern is not a sound
    const endCount = new Set(ORDER_SOUNDS.slice(0, k.after).filter((x) => x in ENDED).map((x) => ENDED[x].suffix)).size;
    const patCount = ORDER_SOUNDS.slice(0, k.after).filter((x) => PATTERN_KEYS.includes(x)).length;
    if ((k.summary && k.summary.patterns || 0) !== patCount) err(`${p}.summary.patterns must be ${patCount} (the long-vowel patterns taught: open vowels and the silent-e patterns)`);
    if ((k.summary && k.summary.endings || 0) !== endCount) err(`${p}.summary.endings must be ${endCount} (the word endings taught: -s -es -ing -ed)`);
    if (!k.summary || k.summary.sounds !== soundCount || k.summary.words !== fresh.length) err(`${p}.summary must say ${soundCount} sounds and ${fresh.length} words (a fresh count of data/words-decodable.json)`);
    else if (!Array.isArray(k.summary.examples) || k.summary.examples.length < Math.min(fresh.length, 4) || k.summary.examples.length > 8 || !k.summary.examples.every((w) => fresh.includes(w.toLowerCase()))) err(`${p}.summary.examples must be 4 to 8 (all, when fewer exist) words of the list that use only taught letters`);
    if (k.plan[k.plan.length - 1].task !== 'check') err(`${p}: Ticket Check must come last`);
    if (k.plan.slice(0, -1).some((a) => a.task === 'check')) err(`${p}: Ticket Check only comes last`);
    const recent = k.plan.filter((a) => a.lesson > k.after - 3).length;
    if (!k.mix && recent < Math.ceil(k.plan.length / 2)) err(`${p}: at least half the activities must be about the three newest sounds (${recent} of ${k.plan.length})`);
  };

  // Tricky Sounds (kind "contrast", ids x1 to x8): two sounds set side by side. Every word is spelt with letters taught by `after`, every word sits in the tunnel its sound
  // belongs to, each minimal pair has one word for each tunnel, a picture only when both words have one, and the plan is Two Tunnels, Which One?, Green Light, Ticket Check.
  const contrastChecks = (k, p) => {
    if (k.title !== 'Tricky Sounds') err(`${p}.title must be "Tricky Sounds"`);
    if (!Number.isInteger(k.after) || k.after < 1 || k.after > (c.lessons || []).length) return err(`${p}.after must be a lesson number`);
    const keys = ORDER_SOUNDS.slice(0, k.after), taughtK = lettersOfSounds(keys);
    const says = k.mode === 'says'; // World 6: the tunnels hold whole words sorted by what their ending says; there is no pair of sounds
    if (!says && (!Array.isArray(k.pair) || k.pair.length !== 2 || !k.pair.every((x) => keys.includes(x)))) err(`${p}.pair must be two sounds taught by lesson ${k.after}`);
    if (says && (!Array.isArray(k.pair) || k.pair.length)) err(`${p}.pair must be empty in mode says`);
    if (!Array.isArray(k.sides) || k.sides.length !== 2) return err(`${p}.sides must be the two tunnels`);
    const BL = Object.values(BLENDS).flat(), pairLike = (l) => BL.includes(l), readableK = k.after >= 51 ? isReadablePatterns : k.after >= 43 ? isReadableEndings : k.after >= 34 ? isReadableBlends : isReadable; // World 5: a blend pair is two letters, found in the written word; mode 'ends' sorts by how the word ends
    const inSide = (side, w) => {
      if (says) return Array.isArray(side.says) && side.says.includes(endingSay(w) || (k.after >= 51 ? vowelLength(w) : null));
      if (k.mode === 'ends') return side.letters.some((l) => w.endsWith(l)) && !k.sides.some((o) => o !== side && o.letters.some((l) => l.length > 1 && w.endsWith(l)));
      const U = letterUnits(w, k.after), has = (l) => (pairLike(l) ? w.startsWith(l) : U.includes(l));
      return (k.mode === 'vowel' ? w.includes(side.letters[0]) : side.letters.some(has)) && !k.sides.some((o) => o !== side && o.letters.some((l) => (k.mode === 'vowel' ? w.includes(l) : has(l) && (pairLike(l) || U[0] === l))));
    }; // units: th is one letter, not t then h
    k.sides.forEach((side, i) => {
      if (!says && (!side.letters.length || !side.letters.every((l) => taughtK.has(l)))) err(`${p}.sides[${i}].letters must be taught letters`);
      if (says && (side.letters.length || !side.says || !side.says.length)) err(`${p}.sides[${i}] needs no letters and a list of what its ending says`);
      if (!side.sign && !side.signText) err(`${p}.sides[${i}] needs a sign`);
      if ((side.words || []).length < 4) err(`${p}.sides[${i}] needs at least 4 words`);
      for (const w of side.words || []) { if (!readableK(w, taughtK)) err(`${p}.sides[${i}] "${w}" uses a letter or blend not taught by lesson ${k.after}`); if (!inSide(side, w)) err(`${p}.sides[${i}] "${w}" is not a word of this tunnel`); }
    });
    if (!Array.isArray(k.pairs) || !k.pairs.length) err(`${p}.pairs missing`);
    (k.pairs || []).forEach((pr, i) => {
      for (const [n, w] of [['a', pr.a], ['b', pr.b]]) if (!readableK(w, taughtK)) err(`${p}.pairs[${i}].${n} "${w}" uses a letter not taught by lesson ${k.after}`);
      if (pr.a === pr.b) err(`${p}.pairs[${i}] needs two different words`);
      if (says && k.after >= 51 ? !(PAT.has(pr.b) && pr.b === pr.a + 'e' && !PAT.has(pr.a)) : says && !(wordPartsOf(pr.b) && wordPartsOf(pr.b).parts[0] === pr.a)) err(`${p}.pairs[${i}] must be ${k.after >= 51 ? 'a short word and the same word with a silent e' : 'a base word and the same word with its ending'}`);
      if (pr.images) { if (!pr.images[pr.a] || !pr.images[pr.b]) err(`${p}.pairs[${i}].images must have a picture for both words or none`); }
    });
    if (!k.line || !/mix up|miss/.test(k.line) || !k.end || k.line.length > 170) err(`${p}.line and .end are the grown-up's lines`);
    if (says && (!k.tunnelLine || !k.quickCheck || !k.quickCheck.gist || k.quickCheck.gist.length > 28)) err(`${p} (mode says) needs a tunnelLine and a Ticket Check with a gist of at most 28 characters`);
    const qc = k.quickCheck;
    if (!qc || qc.kind !== 'letter' || !qc.options.every((o) => keys.some((s) => lettersOfSounds([s]).has(o.glyph))) || qc.options.filter((o) => o.correct).length !== 1) err(`${p}.quickCheck must be a letter question on taught letters`);
    if (JSON.stringify((k.plan || []).map((a) => a.task)) !== JSON.stringify(says ? ['tunnels', 'which', 'check'] : ['tunnels', 'which', 'signals', 'check'])) err(`${p}.plan must be Two Tunnels, Which One?, ${says ? '' : 'Green Light, '}Ticket Check`);
    const sg = (k.plan || []).find((a) => a.task === 'signals');
    if (sg && JSON.stringify(sg.pair) !== JSON.stringify(k.pair)) err(`${p}: Green Light must use the stop's own two sounds`);
  };

  // Levels: milestones that earn a special car and a gold star (js/levels.js). `after` is the first lesson by which every needed sound is taught.
  {
    const CARS = ['caboose', 'coach', 'flatbed', 'tanker', 'dome', 'boxcar', 'gondola'];
    const lv = c.levels;
    if (!Array.isArray(lv) || !lv.length) err('levels missing');
    else {
      const taughtOrder = (c.lessons || []).map((L) => L.sound);
      const seenIds = new Set(), seenCars = new Set();
      let built = 0;
      lv.forEach((v, i) => {
        const p = `levels[${i}]`;
        if (!v.id || seenIds.has(v.id)) err(`${p}.id must be unique`);
        seenIds.add(v.id);
        if (v.n !== i + 1) err(`${p}.n must be ${i + 1}`);
        if (!CARS.includes(v.car) || seenCars.has(v.car)) err(`${p}.car "${v.car}" must be one of ${CARS.join(' ')}, used once`);
        seenCars.add(v.car);
        if (!Array.isArray(v.needs) || !v.needs.length) return err(`${p}.needs missing`);
        if (i && !lv[i - 1].needs.every((k) => v.needs.includes(k))) err(`${p}.needs must hold the needs of level ${i}`);
        const at = v.needs.map((k) => taughtOrder.indexOf(k) + 1);
        const want = at.includes(0) ? null : Math.max(...at);
        if (v.after !== want) err(`${p}.after is ${v.after}, expected ${want}`);
        if (v.after !== null) {
          const prev = built ? lv[built - 1].after : 0;
          if (v.after - prev < 4 || v.after - prev > 15) err(`${p} is ${v.after - prev} sounds after the one before; built levels must be 4 to 15 apart`);
          built++;
        }
      });
    }
  }

  // Units and worlds (js/worlds.js): every lesson sits in a known unit and world, a checkpoint in the world of its lesson.
  {
    const us = c.units, ws = c.worlds;
    if (!Array.isArray(us) || !us.length) err('units missing');
    else if (!Array.isArray(ws) || !ws.length) err('worlds missing');
    else {
      const uids = new Set();
      us.forEach((u, i) => {
        if (!/^\d+\.\d+$/.test(u.id || '') || uids.has(u.id)) err(`units[${i}].id "${u.id}" must be unique and look like 2.1`);
        uids.add(u.id);
        if (u.stage !== Number(String(u.id).split('.')[0])) err(`units[${i}].stage must match its id`);
        if (!Array.isArray(u.sounds)) err(`units[${i}].sounds must be a list`);
      });
      const wids = new Set(), inWorld = new Map();
      ws.forEach((w, i) => {
        const p = `worlds[${i}]`;
        if (w.n !== i + 1) err(`${p}.n must be ${i + 1} (worlds run 1 to ${ws.length} with no gaps)`);
        if (w.id !== 'W' + w.n || wids.has(w.id)) err(`${p}.id must be W${w.n}, unique`);
        wids.add(w.id);
        if (!w.name || !/^#[0-9A-Fa-f]{6}$/.test(w.color || '')) err(`${p} needs a name and a #rrggbb colour`);
        if (!Array.isArray(w.units) || !w.units.length) return err(`${p}.units missing`);
        for (const id of w.units) { if (inWorld.has(id)) err(`${p}: unit ${id} is already in world ${inWorld.get(id)}`); inWorld.set(id, w.id); }
      });
      if (ws.length !== 11) err(`there must be 11 worlds, found ${ws.length}`);
      for (const u of us) if (!inWorld.has(u.id)) err(`unit ${u.id} is in no world`);
      const lessonSounds = new Set();
      (c.lessons || []).forEach((L) => {
        const u = us.find((x) => x.id === L.unit);
        if (!u) return err(`lesson ${L.number} has an unknown unit "${L.unit}"`);
        if (!u.sounds.includes(L.sound)) err(`lesson ${L.number}: sound ${L.sound} is not in unit ${L.unit}`);
        if (!wids.has(L.world)) err(`lesson ${L.number} has an unknown world "${L.world}"`);
        else if (inWorld.get(L.unit) !== L.world) err(`lesson ${L.number}: unit ${L.unit} is in world ${inWorld.get(L.unit)}, not ${L.world}`);
        lessonSounds.add(L.sound);
      });
      for (const k of c.checkpoints || []) {
        const l = (c.lessons || []).find((x) => x.number === k.after);
        if (!wids.has(k.world)) err(`checkpoint ${k.id} has an unknown world "${k.world}"`);
        else if (l && l.world !== k.world) err(`checkpoint ${k.id} is in world ${k.world} but follows lesson ${k.after} of world ${l.world}`);
      }
    }
  }

  const ids = new Set();
  (c.checkpoints || []).forEach((k, i) => {
    const p = `checkpoints[${i}]`;
    if (!k.id || ids.has(k.id)) err(`${p}.id must be unique`);
    if (!/^[\w-]+$/.test(k.id || '')) err(`${p}.id "${k.id}" must match the route pattern [\\w-]+`);
    ids.add(k.id);
    if (k.kind === 'book') return bookChecks(k, p);
    if (k.kind === 'reread') return rereadChecks(k, p);
    if (k.kind === 'review') return reviewChecks(k, p);
    if (k.kind === 'contrast') return contrastChecks(k, p);
    if (k.kind === 'ride') return err(`${p}: kind ride is gone (Smooth Ride became Read It Again)`);
    if (k.kind) return;
    if (!k.title) err(`${p}.title missing`);
    if (!Number.isInteger(k.after) || k.after < 1 || k.after > (c.lessons || []).length) err(`${p}.after must be a lesson number`);
    if (!Number.isInteger(k.rounds) || k.rounds < 1) err(`${p}.rounds must be a positive integer`);
    if (!Array.isArray(k.sounds) || !k.sounds.length) return err(`${p}.sounds missing`);
    const taughtBy = new Set((c.lessons || []).slice(0, k.after).map((L) => L.sound));
    for (const s of k.sounds) {
      if (!sounds[s]) err(`${p}.sounds "${s}" is not a sound`);
      else if (!taughtBy.has(s)) err(`${p}.sounds "${s}" is not taught by lesson ${k.after}`);
    }
    // After lesson k.after every taught sound is in the checkpoint (a checkpoint reviews them all), and no round repeats a start word.
    if (k.sounds.length !== taughtBy.size) err(`${p}.sounds must list every sound taught by lesson ${k.after}`);
    for (const f of k.favour || []) if (!k.sounds.includes(f)) err(`${p}.favour "${f}" is not one of its sounds`);
    const caps = roundCaps(c, k);
    const room = Object.values(caps).reduce((x, y) => x + y, 0);
    if (room < k.rounds) err(`${p}: ${k.rounds} rounds but only ${room} start words in all`);
    for (const s of k.sounds) if (sounds[s] && !(sounds[s].startWords || []).length) err(`${p}: sound "${s}" has no startWords`);
    // The wrong cards: words that begin with none of the checkpoint's sounds; at least 12, and at least two for every sound's round.
    const wrong = sackPool(c, k);
    if (wrong.length < 12) err(`${p}: only ${wrong.length} wrong cards for the sack, needs at least 12`);
    for (const s of k.sounds) if (wrong.filter((w) => !(w.avoid || []).includes(s)).length < 2) err(`${p}: fewer than two wrong cards for sound "${s}"`);
    for (const w of wrong) { if (k.sounds.includes(w.word[0])) err(`${p}: wrong card "${w.word}" begins with a taught sound`); if (k.sounds.includes('s') && w.word.startsWith('sh')) err(`${p}: wrong card "${w.word}" is an sh word`); if ((k.sounds.includes('t') || k.sounds.includes('s')) && w.word.startsWith('th')) err(`${p}: wrong card "${w.word}" is a th word`); }
  });

  const taught = new Set();
  const clipped = Object.values(sounds).filter((x) => x.hold === false).map((x) => x.glyph).filter((k) => k.length === 1);
  const taughtLetters = (L) => (c.lessons || []).slice(0, L.number).map((x) => x.sound);
  let css = '';
  try { css = fs.readFileSync(path.join(root, 'css/app.css'), 'utf8'); } catch { /* no stylesheet next to a test copy */ }
  (c.lessons || []).forEach((L, i) => {
    const lp = `lessons[${i}]`;
    if (L.number !== i + 1) err(`${lp}.number should be ${i + 1}`);
    if (!sounds[L.sound]) err(`${lp}.sound "${L.sound}" not in sounds`);
    const allowed = new Set([...taught, L.sound]); // every sound key taught so far, this lesson's included
    const allowedLetters = lettersOfSounds([...taught, L.sound]); // and every letter they are written with (c brings k)
    for (const r of L.review || []) if (!taught.has(r)) err(`${lp}.review "${r}" was not taught earlier`);
    for (const f of ['review', 'intro', 'sayingSounds']) if (!Array.isArray(L[f])) err(`${lp}.${f} missing`);
    checkParts(L.intro, `${lp}.intro`);
    checkQuiet(L.introQuiet, `${lp}.introQuiet`);
    const INTRO_PAT_QUIET = { open: 'Today we learn a new pattern: vowels at the end of a word. Your grown-up will say it.', split: 'Today we learn a new pattern: the silent e. Your grown-up will say it.', mix: 'Today we practice all the patterns. Your grown-up will help.' };
    const INTRO_QUIET = { ending: 'Today we learn a new word ending. Your grown-up will say it.', chunk: 'Today we learn about bigger words. Your grown-up will help.', mix: 'Today we practice endings and bigger words. Your grown-up will help.' };
    if (JSON.stringify(L.introQuiet) !== JSON.stringify([{ tts: L.pattern ? INTRO_PAT_QUIET[L.pattern] : L.part ? INTRO_QUIET[L.part] : L.blend ? 'Today we learn a new blend. Your grown-up will say it.' : 'Today we learn a new letter. Your grown-up will say its sound.' }])) err(`${lp}.introQuiet must be the agreed sentence`);
    (L.sayingSounds || []).forEach((w, j) => {
      const p = `${lp}.sayingSounds[${j}]`;
      if (w.word !== w.word.toLowerCase()) err(`${p}.word not lowercase`);
      if (w.word === 'as' || S_SAYS_Z.includes(w.word)) err(`${p} "${w.word}" is a word where s says z`);
      if (isIsolated(w.word)) err(`${p} "${w.word}" is an isolated sound and is spoken by tts`);
      if (!w.showLetters && !w.emoji && !w.image) err(`${p} needs a picture when it does not show letters`);
      if (w.showLetters && !(L.pattern ? isReadablePatterns : L.part ? isReadableEndings : isReadable)(w.word, allowedLetters)) err(`${p} "${w.word}" uses an untaught letter, digraph or word part`);
      // From lesson 7 on a picture word is shown as letters to slide under only when every letter is taught; otherwise it is only said (sayOnly).
      if (!w.showLetters && L.number >= 7) { const readable = isReadable(w.word, allowedLetters); if (!readable && w.sayOnly !== true) err(`${p} "${w.word}" has untaught letters and must be sayOnly`); if (readable && w.sayOnly && !IRREGULAR_PICTURES.includes(w.word)) err(`${p} "${w.word}" is decodable and must not be sayOnly`); }
    });
    if (L.number >= 4) {
      const letterWords = (L.sayingSounds || []).filter((w) => w.showLetters), pictureWords = (L.sayingSounds || []).filter((w) => !w.showLetters);
      if (L.blend || L.part || L.pattern ? letterWords.length < 3 || letterWords.length > 7 : letterWords.length !== 3) err(`${lp}.sayingSounds needs three words that show letters (a blend, word-part or pattern lesson: three to seven)`);
      if (L.pattern === 'mix' ? !letterWords.some((w) => PAT.has(w.word)) : L.pattern ? !letterWords.some((w) => (patternOf(w.word) || {}).key === L.sound) : L.part === 'ending' ? !letterWords.some((w) => endingKeyOf(w.word) === L.sound) : L.part === 'chunk' ? !letterWords.every((w) => (wordPartsOf(w.word) || {}).key === L.sound) : L.part === 'mix' ? !letterWords.some((w) => PARTS.has(w.word)) : !letterWords.some((w) => spellingsOf(L.sound).some((x) => w.word.includes(x)))) err(`${lp}.sayingSounds: at least one letter word must use "${L.sound}" (a chunk lesson: every word)`);
      if (spellingsOf(L.sound).length > 1) for (const x of spellingsOf(L.sound)) if (![...letterWords, ...pictureWords, ...(sounds[L.sound] ? sounds[L.sound].words : [])].some((w) => w.word.includes(x))) err(`${lp}: no word with the spelling "${x}" of ${L.sound}`);
      if (pictureWords.length < 1 && !(sounds[L.sound] && (sounds[L.sound].noPictures || L.sound === 'mix' || L.pattern === 'mix'))) err(`${lp}.sayingSounds needs a picture word from the sound's tiles`);
      if (pictureWords.length && sounds[L.sound] && sounds[L.sound].noPictures) err(`${lp}.sayingSounds: a sound with noPictures has no picture word`);
      for (const w of pictureWords) if (!(sounds[L.sound] ? sounds[L.sound].words : []).some((x) => x.word === w.word && x.image === w.image)) err(`${lp}.sayingSounds picture word "${w.word}" is not one of the sound's tiles`);
      if (!L.blend && !L.part && !L.pattern) for (const w of sounds[L.sound] ? sounds[L.sound].words : []) if ('aeiou'.includes(L.sound) || (sounds[L.sound] && sounds[L.sound].endOnly) ? !spellingsOf(L.sound).some((x) => w.word.includes(x)) : !spellingsOf(L.sound).some((x) => w.word.startsWith(x)) && !(sounds[L.sound] && sounds[L.sound].voiced && w.word.includes(L.sound))) err(`sounds.${L.sound}.words "${w.word}" must ${'aeiou'.includes(L.sound) || (sounds[L.sound] && sounds[L.sound].endOnly) ? 'contain' : 'begin with'} the sound`);
      for (const w of L.sayingSounds || []) { // held sounds may be stretched, clipped ones never
        const lines = [slowSounds(w.word, sounds), firstSoundOut(w.word, sounds)];
        for (const t of lines) for (const k of clipped) if (t.replace(/shhh|thhh/g, '').includes(k.repeat(3))) err(`${lp}.sayingSounds "${w.word}": the parent script would stretch the clipped sound ${k}- ("${t}")`);
      }
      if (!ACCENT[L.sound]) err(`theme.js has no accent for "${L.sound}"`);
      else if (contrastOnWhite(ACCENT[L.sound]) < 3) err(`accent ${ACCENT[L.sound]} of "${L.sound}" is only ${contrastOnWhite(ACCENT[L.sound]).toFixed(2)}:1 on white (needs 3:1)`);
      if (css && !new RegExp(`--${L.sound}:\\s*${(ACCENT[L.sound] || '').toLowerCase()}\\b`, 'i').test(css)) err(`css/app.css --${L.sound} does not match the accent in theme.js`);
      if (L.quickCheck && L.quickCheck.kind !== (L.number % 2 === 0 || L.number >= 23 ? 'letter' : 'picture')) err(`${lp}.quickCheck.kind should be ${L.number % 2 === 0 ? 'letter' : 'picture'} (even lessons letter, odd lessons picture; lessons 23 and 25 have no untaught first letter left for wrong pictures, so they ask for the letter)`);
      if (L.quickCheck && L.quickCheck.options.length < 3) err(`${lp}.quickCheck needs three options`);
    }
    const q = L.quickCheck;
    if (q) {
      checkParts(q.prompt, `${lp}.quickCheck.prompt`);
      checkQuiet(q.promptQuiet, `${lp}.quickCheck.promptQuiet`);
      const wantQuiet = q.kind === 'letter' ? (L.pattern ? 'Listen to your grown-up. Then touch the card.' : L.part ? 'Listen to your grown-up. Then touch the car.' : L.blend ? 'Listen to your grown-up. Then touch the letters.' : 'Listen to your grown-up. Then touch the letter.') : 'Listen. Touch the one that starts the same.';
      if (JSON.stringify(q.promptQuiet) !== JSON.stringify([{ tts: wantQuiet }]) || q.promptTextQuiet !== wantQuiet) err(`${lp}.quickCheck.promptQuiet and promptTextQuiet must be "${wantQuiet}"`);
      if (q.promptText !== q.promptText.toLowerCase().replace(/^./, (x) => x.toUpperCase()) && /[A-Z]/.test(q.promptText.slice(1))) err(`${lp}.quickCheck.promptText has stray capitals`);
      (q.options || []).forEach((o, j) => {
        for (const f of ['glyph', 'word']) if (o[f] && o[f] !== o[f].toLowerCase()) err(`${lp}.quickCheck.options[${j}].${f} not lowercase`);
        if (o.word === 'as' || S_SAYS_Z.includes(o.word)) err(`${lp}.quickCheck.options[${j}] is a word where s says z`);
        if (o.glyph && !o.correct && lookAlike(o.glyph, L.sound)) err(`${lp}.quickCheck.options[${j}] "${o.glyph}" looks like the target "${L.sound}"`);
        if (q.kind === 'picture' && !o.correct && o.word && taughtLetters(L).includes(soundOfLetter(o.word[0]))) err(`${lp}.quickCheck.options[${j}] "${o.word}" begins with a letter taught by lesson ${L.number}`);
        if (o.word && isIsolated(o.word)) err(`${lp}.quickCheck.options[${j}] "${o.word}" is an isolated sound`);
        if (o.glyph && !sounds[o.glyph] && !((L.blend || L.part || L.pattern) && GLYPHS[o.glyph] && allowedLetters.has(o.glyph))) err(`${lp}.quickCheck.options[${j}].glyph "${o.glyph}" unknown`);
        else if (o.glyph && !allowed.has(o.glyph) && !((L.blend || L.part || L.pattern) && allowedLetters.has(o.glyph))) err(`${lp}.quickCheck.options[${j}].glyph "${o.glyph}" has not been taught by lesson ${L.number}`);
        if (q.kind === 'picture') {
          if (!o.image && !o.emoji) err(`${lp}.quickCheck.options[${j}] needs a picture`);
          if (o.word && (soundOfLetter(o.word[0]) === L.sound) !== !!o.correct) err(`${lp}.quickCheck.options[${j}] "${o.word}": only the right answer may start with ${L.sound}`);
        }
      });
      if (!Array.isArray(q.options) || !q.options.length) err(`${lp}.quickCheck.options missing`);
      if ((q.options || []).filter((o) => o.correct).length !== 1) err(`${lp}.quickCheck needs exactly one correct option`);
    }
    taught.add(L.sound);
  });
  return errors;
}

// The proof: every word the child reads, anywhere, uses only sounds taught by then, or is a heart word taught by then (curriculum.heartWords).
export function childReadProof(c, root = ROOT) {
  const errors = [];
  const items = [];
  const clean = (t) => String(t).split(/\s+/).map((w) => w.replace(/[^\p{L}]/gu, '').toLowerCase()).filter(Boolean);
  for (const L of c.lessons || []) {
    for (const b of L.board || []) items.push({ where: `lesson ${L.number} board`, word: b.word, after: L.number });
    for (const w of L.sayingSounds || []) if (w.showLetters) items.push({ where: `lesson ${L.number} sayingSounds`, word: w.word, after: L.number });
    for (const o of (L.quickCheck && L.quickCheck.options) || []) if (o.glyph && !isEndKey(o.glyph) && !isPatternKey(o.glyph)) items.push({ where: `lesson ${L.number} quickCheck`, word: o.glyph, after: L.number });
  }
  for (const k of c.checkpoints || []) {
    if (k.kind === 'book') {
      let book;
      try { book = JSON.parse(fs.readFileSync(path.join(root, 'data/books', `${k.book}.json`), 'utf8')); } catch (e) { errors.push(`proof: data/books/${k.book}.json unreadable (${e.message})`); continue; }
      for (const w of book.sight || []) if (!heartTaught(c, k.after).some((x) => x.toLowerCase() === String(w).toLowerCase())) errors.push(`proof: ${k.id} sight word "${w}" is not a heart word taught by lesson ${k.after}`);
      (book.pages || []).forEach((pg, n) => {
        for (const f of ['child', 'slider']) if (pg[f] !== undefined) for (const w of clean(pg[f])) items.push({ where: `${k.id} page ${n + 1}.${f}`, word: w, after: k.after });
        for (const text of pg.words || []) for (const w of clean(text)) items.push({ where: `${k.id} page ${n + 1}.words`, word: w, after: k.after });
        for (const f of ['read', 'after']) if (typeof pg[f] === 'string' && /\{name\}/.test(pg[f]) && /\b(he|she|him|his|her|hers)\b/i.test(pg[f])) errors.push(`proof: ${k.id} page ${n + 1}.${f}: use the name, not he or she`);
      });
    } else if (k.kind === 'contrast') {
      for (const side of k.sides) for (const w of side.words) items.push({ where: `${k.id} tunnel word`, word: w, after: k.after });
      for (const pr of k.pairs) for (const w of [pr.a, pr.b]) items.push({ where: `${k.id} pair word`, word: w, after: k.after });
    } else if (k.kind === 'reread') {
      for (const w of (k.sight || [])) if (!heartTaught(c, k.after).some((x) => x.toLowerCase() === String(w).toLowerCase())) errors.push(`proof: ${k.id} sight word "${w}" is not a heart word taught by lesson ${k.after}`);
      k.story.forEach((sentence, n) => { for (const w of clean(sentence)) items.push({ where: `${k.id} story ${n + 1}`, word: w, after: k.after }); });
    }
  }
  for (const { where, word, after } of items) {
    const w = word.toLowerCase();
    const taught = (c.lessons || []).slice(0, after).map((L) => L.sound);
    if (!heartTaught(c, after).some((x) => x.toLowerCase() === w) && !isReadable(w, lettersOfSounds(taught))) errors.push(`proof: ${where} "${w}" is not readable by lesson ${after}`);
    if (w.length > 1 && /q(?!u)/.test(w)) errors.push(`proof: ${where} "${w}": q is always followed by u (qu is one unit that says kw)`);
  }
  return { errors, count: items.length };
}

// Heart words (docs/CURRICULUM.md section 12): each lesson names at most 2; every word has parts that spell it (at least one a heart part), a grown-up line, a phrase
// that uses it and two wrong cards for the find-it round; the phrase and the cards use only decodable words or heart words taught by that lesson.
export function checkHeartWords(c) {
  const errors = [], hw = c.heartWords || {}, seen = new Set();
  const readable = (w, n) => heartTaught(c, n).some((x) => x.toLowerCase() === w) || isReadable(w, lettersOfSounds(c.lessons.slice(0, n).map((L) => L.sound)));
  for (const L of c.lessons || []) {
    const list = L.heart || [];
    if (list.length > 2) errors.push(`heart: lesson ${L.number} teaches ${list.length} heart words (2 at most)`);
    for (const w of list) {
      const p = `heart ${w} (lesson ${L.number})`, d = hw[w];
      if (seen.has(w)) errors.push(`${p}: taught twice`);
      seen.add(w);
      if (!d) { errors.push(`${p}: no heartWords entry`); continue; }
      if (d.word !== w || d.parts.map((q) => q.t).join('').toLowerCase() !== w.toLowerCase()) errors.push(`${p}: the parts do not spell the word`);
      if (!d.parts.some((q) => q.heart) || !d.parts.every((q) => q.t)) errors.push(`${p}: needs a heart part`);
      if (typeof d.tricky !== 'string' || d.tricky.length < 12) errors.push(`${p}.tricky missing`);
      const words = String(d.phrase || '').split(' ');
      if (words.length < 2 || words.length > 4) errors.push(`${p}.phrase must be 2 to 4 words`);
      if (!words.some((x) => x.toLowerCase() === w.toLowerCase())) errors.push(`${p}.phrase does not use the word`);
      for (const x of words) if (!readable(x.toLowerCase(), L.number)) errors.push(`${p}.phrase "${x}" is not decodable or a heart word taught by lesson ${L.number}`);
      if (!Array.isArray(d.find) || d.find.length !== 2) { errors.push(`${p}.find needs two wrong cards`); continue; }
      for (const x of d.find) {
        if (x.toLowerCase() === w.toLowerCase()) errors.push(`${p}.find repeats the word`);
        else if (!readable(x.toLowerCase(), L.number)) errors.push(`${p}.find "${x}" is not decodable or a heart word taught by lesson ${L.number}`);
      }
    }
  }
  for (const w of Object.keys(hw)) if (!seen.has(w)) errors.push(`heart ${w}: in heartWords but no lesson teaches it`);
  return errors;
}

// data/tips.json: the 20 "Did you know?" tips of docs/CURRICULUM.md section 13 as [{ id, text }]. No privacy or recording warnings.
export function checkTips(tips) {
  const errors = [];
  if (!Array.isArray(tips) || tips.length !== 20) return ['tips.json must be a list of 20 tips'];
  tips.forEach((t, i) => {
    if (t.id !== i + 1) errors.push(`tips[${i}].id must be ${i + 1}`);
    if (typeof t.text !== 'string' || t.text.length < 20) errors.push(`tips[${i}].text missing`);
    else if (/^did you know/i.test(t.text) || /\*\*/.test(t.text)) errors.push(`tips[${i}].text must not repeat the heading or hold markdown`);
    else if (/privacy|record(ing|ed)? (of )?your|microphone|tracking/i.test(t.text)) errors.push(`tips[${i}] must not hold a privacy or recording warning`);
  });
  return errors;
}

// Reading a script aloud with sounds off drops a quotation that holds a sound whole: no "Touch it.'" fragments.
export function checkQuietScripts() {
  const errors = [];
  const quiet = (t) => scriptToParts(t, ['m', 'a', 's'], { quiet: true }).map((p) => p.tts || '').join(' ');
  if (quiet("Say: 'Find the letter that says mmm. Touch it.' Then say mmm together.") !== '') errors.push('quiet read-aloud: a quotation with a sound must be dropped whole');
  if (quiet("Say: 'Start at the dot. Follow the arrow.' Move your finger with theirs.") !== "Say: 'Start at the dot. Follow the arrow.' Move your finger with theirs.") errors.push('quiet read-aloud: a quotation without a sound must be kept whole');
  if (quiet("Say: 'Let's watch the mmm story.' Then press and hold. Come back.") !== 'Then press and hold. Come back.') errors.push('quiet read-aloud: only the framing sentences remain, no stray quote');
  return errors;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const file = process.argv[2] || path.join(ROOT, 'data/curriculum.json');
  const c = JSON.parse(fs.readFileSync(file, 'utf8'));
  const proof = childReadProof(c);
  const errors = [...checkCurriculum(c), ...proof.errors, ...checkHeartWords(c), ...checkQuietScripts(), ...checkTips(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/tips.json'), 'utf8')))];
  // The board words are a test too: these are the exact lists the plan promises.
  const show = (n) => { const b = boardWords(ORDER_SOUNDS, n, 4); return b && b.map((x) => `${x.word}(${x.target})`).join(' '); };
  const want = { 1: null, 2: null, 3: null, 4: null, 5: 'sat(t) sit(i) it(t) mist(s)', 7: 'fat(f) pat(p) fit(f) it(t)', 9: 'man(n) on(o) an(n) fan(f)', 11: 'cat(c) sad(d) kid(c) in(n)', 13: 'sun(u) hum(h) sum(u) cut(c)', 17: 'tub(b) rub(r) cub(b) club(l)' };
  for (const [n, w] of Object.entries(want)) if (show(Number(n)) !== w) errors.push(`boardWords lesson ${n}: got ${show(Number(n))}, expected ${w}`);
  if (errors.length) { console.error(errors.map((e) => 'FAIL: ' + e).join('\n')); console.error(`check-content: ${errors.length} problem(s)`); process.exit(1); }
  console.log(`check-content: OK (${Object.keys(c.sounds).length} sounds, ${c.lessons.length} lessons, all rules pass, ${proof.count} child-read words proven readable)`);
}

// Spelling: the app uses American English; "practise" must not come back in any app text (owner 2026-10-15).
{
  const fs2 = await import('node:fs'), path2 = await import('node:path');
  const walk = (d) => fs2.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path2.join(d, e.name)) : [path2.join(d, e.name)]));
  const bad = [...walk('js'), ...walk('data')].filter((f) => /\.(js|json)$/.test(f) && /practis(e|ed|ing)\b/i.test(fs2.readFileSync(f, 'utf8')));
  if (bad.length) { console.log(`FAIL: "practise" (British spelling) found in ${bad.join(', ')}; use "practice"`); process.exitCode = 1; }
}

// The preload list in index.html and the trimmed three.js file must match what the code imports.
{
  const { spawnSync } = await import('node:child_process');
  for (const t of ['tools/preload.mjs', 'tools/three-names.mjs']) { const r = spawnSync(process.execPath, [t, '--check'], { encoding: 'utf8' }); if (r.status !== 0) { console.log('FAIL: ' + (r.stderr || r.stdout).trim()); process.exitCode = 1; } }
}
