import { h, animate, icon, reduced } from '../dom.js';
import { speakButton } from '../components/speak-button.js';
import { scriptToParts } from '../scripts.js';
import { richText } from '../letters.js';
import { scriptRows, rowPieces, spokenRows } from '../coach.js';
import { landscape, trainBar } from './practice-world.js';

// The task shell shared by lesson tasks and checkpoints: header with back arrow and progress dots, the activity
// stage with its speaker, the parent script card and Again / Next.
//
// Two steps, because a task builds itself before the shell can show it (its own refresh() runs while it is built):
//   const shell = makeShell({ ctx, title, color, steps, pos, from, isLast, soundKeys, backLabel, stepNoun, tip, tipKey });
// The grown-up's lines sit in a strip under the stage, always in view and never over the activity (owner, 2026-12-22: no pop-up that
// hides the letter or picture). Two to four short lines (js/coach.js); "Missed?" swaps in the correction, "Done" returns.
// tip: one short grown-up reminder (js/guide.js), shown in the strip once, before the lines, until "OK" is tapped (tipKey in seenScripts).
// skipUntilDone: the last button reads "Skip" until the game says it is done (setDone(true)), then "Finish".
// noScript: no grown-up script bar (the book gives that height to the page and has its own intro). noAgain: no Again button.
// world: a world id ('W1'...): with the developer switch settings.newPractice on, the screen gets the world-themed look (practice-world.js, css "practice world"); without it, or without a world, nothing changes.
// setDone(true) also pulses the button once, so a parent sees that the game is finished.
//   const current = build({ ...env, refresh: shell.refresh, setProgress: shell.setPos });
//   return shell.mount(current, advance);
// Runs fn with speech.say muted, so a task's again() restarts quietly (owner 2026-10-24: nothing plays unless a speaker is tapped).
function silentlyWith(speech, fn) { const say = speech.say; speech.say = () => Promise.resolve(); try { return fn(); } finally { speech.say = say; } }
// lastStep(): for a task with steps of its own (next()), whether it is on the last one.
// onMissed(): called when the grown-up taps "Missed?", so a task can bring the item back later.
// current is {el, parts(), script(), again(), next?(), onShow?(), cleanup?(), flush?, lockScroll?}.
// lockScroll: the activity never scrolls and ignores pan gestures (tasks where a finger slides across the screen).
export function makeShell({ ctx, title, color, steps, pos, from, isLast, soundKeys, backLabel = 'Back', stepNoun = 'Step', skipUntilDone = false, tip = null, tipKey = '', noScript = false, noAgain = false, autoAdvance = false, world = null, kicker = '' }) {
  const { router, speech, store } = ctx;
  const silently = (fn) => silentlyWith(speech, fn);
  const themed = !!world && store.settings.newPractice === true;
  let current = null, doneHook = () => {};
  const scriptText = h('div', { class: 'script-text' });
  // One line of the strip: its label, the words to say in bold, the buttons to tap as small keys (js/coach.js).
  const pieces = (text) => rowPieces(text).map((p) => (p.say !== undefined ? h('strong', { class: 'coach-say' }, '“', richText(p.say), '”') : p.tap !== undefined ? h('span', { class: 'coach-tap' }, p.tap) : p.text.split(/(\([^)]{1,18}\))/).map((t) => (t[0] === '(' ? h('span', { class: 'coach-hold' }, richText(t)) : richText(t))))); // a short answer never breaks over two lines
  const drawRow = ({ label, text }) => h('p', { class: 'coach-row' + (label ? '' : ' free'), dataset: { label } }, label ? h('span', { class: 'coach-label' }, label) : null, label ? ' ' : null, h('span', { class: 'coach-text' }, pieces(text)), ' ');
  const tipUnseen = () => { const m = store.settings.seenScripts; return !!tip && !(m && typeof m === 'object' && !Array.isArray(m) && m[tipKey]); };
  let view = tipUnseen() ? 'tip' : 'main', shown = null, stripBtn = null, nextLabel = null;
  const refresh = () => {
    const text = current ? current.script() : '', list = scriptRows(text), cut = list.findIndex((r) => r.label === 'If missed'), missed = cut < 0 ? [] : list.slice(cut); // the correction: every row from "If missed" on
    if (view === 'missed' && text !== shown) view = 'main'; // the round moved on
    shown = text;
    const main = cut < 0 ? list : list.slice(0, cut), full = !!store.settings.fullInstructions;
    const old = !full && current && current.gist && !list.some((r) => r.label) ? [h('p', { class: 'coach-row free' }, h('strong', { class: 'coach-say' }, richText(current.gist())))] : []; // a prototype: its one-line gist first, then its older text, which scrolls inside the strip
    scriptText.dataset.view = full ? 'all' : view;
    if (full) scriptText.replaceChildren(...list.map(drawRow));
    else if (view === 'tip') scriptText.replaceChildren(h('p', { class: 'coach-row grown-tip', dataset: { label: 'Tip' } }, h('span', { class: 'coach-label' }, 'Tip'), ' ', richText(tip)));
    else scriptText.replaceChildren(...old, ...(view === 'missed' ? missed : main).map(drawRow));
    scriptText.scrollTop = 0;
    scriptText.classList.remove('tight');
    if (!full && scriptText.clientHeight && scriptText.scrollHeight > scriptText.clientHeight + 1) scriptText.classList.add('tight');
    if (nextLabel && current && current.lastStep) nextLabel.textContent = isLast && current.lastStep() ? 'Finish' : 'Next'; // a task with steps of its own finishes only on the last one
    if (stripBtn) {
      stripBtn.hidden = view === 'main' && !missed.length;
      stripBtn.textContent = view === 'tip' ? 'OK' : view === 'missed' ? 'Done' : 'Missed?';
      stripBtn.setAttribute('aria-label', view === 'tip' ? 'OK, show what to say' : view === 'missed' ? 'Done, back to what to say' : 'Your child missed it: show what to say');
      stripBtn.classList.toggle('is-missed', view === 'main');
    }
  };
  function turnStrip() {
    if (view === 'tip') { const m = store.settings.seenScripts; store.setSetting('seenScripts', { ...(m && typeof m === 'object' && !Array.isArray(m) ? m : {}), [tipKey]: true }); view = 'main'; } else { view = view === 'missed' ? 'main' : 'missed'; if (view === 'missed' && current.onMissed) current.onMissed(); }
    refresh();
  }

  // Progress dots: the previous step's dot starts wide and the new one widens.
  const dots = themed ? [] : Array.from({ length: steps }, (_, i) => h('i', { class: 'dot' + (i < pos ? ' past' : '') }));
  const pill = themed ? null : h('i', { class: 'dot-pill', style: { '--at': from >= 0 && from !== pos ? from : pos } });
  const train = themed ? trainBar({ steps, pos, from, stepNoun }) : null;
  const bar = themed ? train.bar : h('div', { class: 'dots', role: 'progressbar', 'aria-valuemin': 1, 'aria-valuemax': steps, 'aria-valuenow': pos + 1, 'aria-label': `${stepNoun} ${pos + 1} of ${steps}` }, h('span', { class: 'dots-track' }, dots, pill));
  const setPos = (i) => {
    if (themed) { train.setPos(i); return; }
    pill.style.setProperty('--at', Math.min(i, steps - 1));
    dots.forEach((d, k) => d.classList.toggle('past', k < i));
    bar.setAttribute('aria-valuenow', String(Math.min(i, steps - 1) + 1));
    bar.setAttribute('aria-label', `${stepNoun} ${Math.min(i, steps - 1) + 1} of ${steps}`);
  };
  requestAnimationFrame(() => requestAnimationFrame(() => setPos(pos)));

  return {
    refresh, setPos, setDone: (done) => doneHook(done),
    mount(cur, advance) {
      current = cur;
      // Auto-advance (lesson games): a moment after the game says it is done, go on as Next would. Runs once, and only if nothing cancelled it.
      const AUTO_MS = 1200;
      let autoTimer = 0, autoWait = null, advanced = false;
      const cancelAuto = () => { clearTimeout(autoTimer); autoTimer = 0; if (autoWait) { document.removeEventListener('visibilitychange', autoWait); autoWait = null; } };
      const goNext = () => { if (advanced) return; advanced = true; cancelAuto(); advance(); };
      const full = !!store.settings.fullInstructions;
      const onDark = color === 'violet' || color === 'coral', light = color === 'violet'; // the speaker is violet with a white icon, white with a violet icon only on a violet stage
      const speaker = speakButton({ speech, getParts: () => current.parts(), label: 'Hear this again' });
      if (light) speaker.classList.add('light');
      // A word the child must blend or read never reaches text to speech: a task lists them in targetWords() and any chunk naming one is dropped.
      const noTargets = (parts) => { const ws = current.targetWords ? current.targetWords().filter(Boolean).map((w) => String(w).toLowerCase()) : []; return ws.length ? parts.filter((p) => p.tts === undefined || !ws.some((w) => new RegExp(`\\b${w}\\b`, 'i').test(p.tts))) : parts; };
      const scriptParts = () => noTargets(current.scriptParts ? current.scriptParts() : spokenRows(current.script()).flatMap((row) => scriptToParts(row, soundKeys, { quiet: !store.settings.playSounds }))); // scriptParts(): a task that must control exactly what the phone says
      const mkScriptSpeaker = () => { const b = speakButton({ speech, getParts: scriptParts, label: 'Hear the parent script' }); b.classList.add('small'); return b; };
      const speakers = [];

      const head = h('header', { class: 'task-head' },
        h('button', { class: 'icon-btn light', type: 'button', 'aria-label': backLabel, onclick: () => { cancelAuto(); router.back(); } }, icon('back', 28)),
        h('h1', {}, title, ...(kicker ? [h('small', { class: 'task-kicker' }, kicker)] : [])),
        h('span', { class: 'head-spacer' }),
        bar);
      const stage = h('main', { class: `task-stage c-${color}${onDark ? ' on-dark' : ''}` }, h('div', { class: 'task-activity' + (current.flush ? ' flush' : '') + (current.lockScroll ? ' lock' : '') }, current.el), speaker);

      // ---- the grown-up's strip, or the full card (Grownups: "Always show full instructions"), which also lists the correction ----
      let wrap = null;
      if (noScript) wrap = null;
      else if (full) {
        speakers.push(mkScriptSpeaker());
        wrap = h('div', { class: 'script-wrap always' }, h('section', { class: 'script-card full', 'aria-label': 'What to say' },
          h('span', { class: 'script-ic' }, icon('adult', 22)),
          h('div', { class: 'script-body' }, h('span', { class: 'script-tag' }, 'Say this'), scriptText, tip ? h('p', { class: 'grown-tip' }, h('strong', {}, 'Tip: '), tip) : null),
          speakers[0]));
      } else {
        stripBtn = h('button', { class: 'strip-btn', type: 'button', onclick: () => { cancelAuto(); turnStrip(); } });
        wrap = h('section', { class: 'script-wrap script-strip', 'aria-label': 'What to say' }, scriptText, stripBtn);
      }

      const again = h('button', { class: 'btn again', type: 'button', onclick: () => { cancelAuto(); silently(() => current.again()); refresh(); } }, icon('redo', 22), 'Again'); // owner 2026-10-24: Again restarts the activity without playing anything; sound only from a speaker button
      const nextText = h('span', {}, skipUntilDone ? 'Skip' : isLast ? 'Finish' : 'Next');
      nextLabel = nextText;
      const next = h('button', { class: 'btn next', type: 'button', disabled: true, onclick: () => { if (current.next && current.next()) { dimNext(); refresh(); return; } goNext(); } }, nextText, icon('arrowRight', 22));
      doneHook = (done) => {
        cancelAuto();
        if (done && autoAdvance && !advanced) {
          const fire = () => {
            autoTimer = 0;
            if (document.hidden) { autoWait = () => { if (!document.hidden) { cancelAuto(); fire(); } }; document.addEventListener('visibilitychange', autoWait); return; }
            if (window.__noAutoAdvance) return; // tests that sit on a finished game switch this on
            if (view === 'missed') return; // the grown-up is correcting: leave Next to them
            goNext();
          };
          autoTimer = setTimeout(fire, AUTO_MS);
        }
        if (skipUntilDone) nextText.textContent = done ? 'Finish' : 'Skip';
        if (done && !reduced()) next.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.04)', offset: 0.5 }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-in-out' });
      };
      const foot = h('footer', { class: 'task-foot' + (noScript ? ' no-script' : '') }, ...(wrap ? [wrap] : []), h('div', { class: 'task-buttons' + (noAgain ? ' solo' : '') }, ...(noAgain ? [] : [again]), next));
      refresh();

      const root = h('div', { class: 'task-screen' + (full ? ' full-script' : '') + (themed ? ' practice-world' : ''), dataset: { ...(themed ? { world } : {}), ...(wrap && !full && scriptRows(current.script())[0].label ? { voice: 'one' } : {}) } }, ...(themed ? landscape() : []), head, stage, foot);
      // Speak the child's line on entry once the screen has settled.
      // Next stays dimmed for a second so a quick double tap cannot skip the task.
      let nextTimer = 0;
      const dimNext = () => { next.disabled = true; clearTimeout(nextTimer); nextTimer = setTimeout(() => { next.disabled = false; }, 1000); }; // again after each review letter
      dimNext();
      const timer = setTimeout(() => { if (current.onShow) current.onShow(); speech.autoSay(current.parts()); }, 420);
      requestAnimationFrame(() => refresh()); // measured once more now that the strip has its size
      root.cleanup = () => { cancelAuto(); clearTimeout(timer); clearTimeout(nextTimer); speaker.cleanup(); speakers.forEach((s) => s.cleanup()); if (current.cleanup) current.cleanup(); };
      // Opacity only: the tap targets must not move while a finger may be heading for them.
      animate(stage, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 60 });
      animate(foot, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 120 });
      return root;
    },
  };
}
