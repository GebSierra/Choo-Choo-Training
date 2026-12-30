import { createStore } from './store.js';
import { createRouter, watchBackButton } from './router.js';
import { isNative } from './platform.js';
import { homeScreen } from './screens/home.js';
import { createSpeech } from './speech.js';
import { sfx } from './sfx.js';
import { music } from './music.js';
import { createAccount } from './account.js';
import { handoffOut, handoffIn } from './handoff.js';
import { initMember } from './member.js';
import { practiceFor } from './visit.js';
import { loadTips } from './components/tip-card.js';

// Home comes first: the other screens' code is not part of the first download. It is fetched as soon as the first screen is up
// (warm, below), so it is there before a finger is.
const SCREENS = {
  lesson: () => import('./screens/lesson.js'),
  task: () => import('./screens/task.js'),
  finish: () => import('./screens/finish.js'),
  checkpoint: () => import('./screens/checkpoint.js'),
  review: () => import('./screens/review.js'),
  grownups: () => import('./screens/grownups.js'),
  signin: () => import('./screens/signin.js'),
};
const from = (load, name) => (...a) => load().then((m) => m[name](...a));

const GOOGLE_ERROR = "Google sign-in didn't finish. Please try again.";

// The opening picture (index.html) goes when the first screen is there.
function hideSplash() {
  const s = document.getElementById('splash');
  if (!s || s.classList.contains('gone')) return;
  s.classList.add('gone');
  setTimeout(() => s.remove(), 260);
}

async function boot() {
  if (handoffOut()) return; // an old address: the page is being sent to the app address with the progress
  const root = document.getElementById('app');
  const lessons = fetch('data/curriculum.json'); // asked for now, so it arrives while the account is being renewed
  lessons.catch(() => {}); // a failure is handled below, where it is awaited
  const store = createStore();
  handoffIn(store); // arriving from an old address: take its progress (before sign-in and sync)
  const account = createAccount({ store });
  initMember({ store, account }); // the shared cct_member cookie for the marketing website (js/member.js)
  // Accounts (off until js/config.js is filled in): renew the session and pull, then ask for sign-in if nobody is in.
  if (account.configured) {
    // Returns to the app address: a reset link (#access_token&type=recovery), a Google return (?code= with PKCE, or tokens in the
    // hash as the older fallback), or an error in the query or hash. The app host only; the handoff above never sees these.
    const query = new URLSearchParams(location.search);
    const hash = new URLSearchParams(location.hash.replace(/^#\/?/, '').replace(/^.*?(?=access_token|error)/, ''));
    const resetToken = hash.get('type') === 'recovery' ? hash.get('access_token') : null;
    const oauthTokens = !resetToken && hash.get('access_token') && hash.get('refresh_token') ? Object.fromEntries(hash) : null;
    const code = query.get('code');
    const hashErr = hash.get('error_code') || hash.get('error'), queryErr = query.get('error') || query.get('error_code');
    const expiredLink = hashErr && /otp_expired|expired|invalid/i.test((hash.get('error_code') || '') + ' ' + (hash.get('error_description') || ''));
    const linkError = expiredLink ? 'That link has expired. Please ask for a new one.' : '';
    let oauthError = !expiredLink && (hashErr || queryErr) ? GOOGLE_ERROR : '';
    if (resetToken || oauthTokens || hashErr || code || queryErr) {
      for (const k of ['code', 'error', 'error_code', 'error_description']) query.delete(k);
      const qs = query.toString();
      history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
    }
    if (code || oauthTokens) {
      try { await Promise.race([code ? account.completeOAuthCode(code) : account.completeOAuthTokens(oauthTokens), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 12000))]); } catch (e) { oauthError = e && e.code === 'offline' ? e.message : GOOGLE_ERROR; }
    }
    await Promise.race([account.start(), new Promise((r) => setTimeout(r, 2500))]);
    if (resetToken || linkError || oauthError || account.required()) { const { signinScreen } = await SCREENS.signin(); await new Promise((done) => { hideSplash(); root.append(signinScreen({ account, store, onDone: done, mode: resetToken ? 'reset' : 'signin', resetToken, notice: linkError, error: oauthError })); }); }
  }
  let curriculum;
  try {
    const res = await lessons;
    if (!res.ok) throw new Error(res.status);
    curriculum = await res.json();
  } catch (e) {
    const card = document.createElement('div');
    card.className = 'retry-card';
    const msg = document.createElement('p');
    msg.textContent = 'The lessons did not load. Check the connection and try again.';
    const btn = document.createElement('button');
    btn.className = 'btn'; btn.type = 'button'; btn.textContent = 'Try again';
    btn.addEventListener('click', () => location.reload());
    card.append(msg, btn);
    root.replaceChildren(card);
    hideSplash();
    return;
  }
  const speech = createSpeech({ store, curriculum });
  store.touch();
  sfx.init({ store, speech });
  music.init({ store, speech, sfx });
  const ctx = { store, curriculum, speech, router: null, account };
  account.on((t) => { if (t === 'adopted' && ctx.router && /^#?\/?(home)?$/.test(location.hash)) ctx.router.go('/home'); }); // the cloud copy arrived late: show it
  // Browsers only allow speech after a completed tap, so the first pointerup (or click) unlocks it for this page session.
  for (const type of ['pointerup', 'click']) addEventListener(type, () => { speech.unlock(); sfx.unlock(); music.unlock(); }, { capture: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) speech.cancel(); });
  const hashPath = () => location.hash.replace(/^#/, '') || '/home';
  const routes = [
    { re: /^\/home$/, screen: homeScreen },
    { re: /^\/lesson\/(\d+)$/, screen: from(SCREENS.lesson, 'lessonScreen') },
    { re: /^\/lesson\/(\d+)\/task\/(\d+)$/, screen: from(SCREENS.task, 'taskScreen') },
    { re: /^\/lesson\/(\d+)\/finish$/, screen: from(SCREENS.finish, 'finishScreen') },
    { re: /^\/checkpoint\/([\w-]+)$/, screen: from(SCREENS.checkpoint, 'checkpointScreen') },
    { re: /^\/checkpoint\/([\w-]+)\/task\/(\d+)$/, screen: from(SCREENS.review, 'reviewTaskScreen') },
    { re: /^\/checkpoint\/([\w-]+)\/finish$/, screen: from(SCREENS.finish, 'checkpointFinishScreen') },
    { re: /^\/grownups$/, screen: from(SCREENS.grownups, 'grownupsScreen') },
    // Easter egg (docs/NEXT.md item 8): Fishing with Pip, opened by three quick taps on a river on the 3D Home. Loaded with import() on the
    // third tap; its file is not precached (it is cached on first use) and nothing else links here.
    { re: /^\/fishing$/, screen: (...a) => import('./screens/fishing.js').then((m) => m.fishingScreen(...a)) },
    // A read-only look at one world (W1 .. W11), linked from Grownups. Loaded on demand; its files are precached.
    { re: /^\/world\/(W\d+)$/, screen: (...a) => import('./screens/region.js').then((m) => m.regionScreen(...a)) },
    // Prototype 2 previews (Grownups > Previews). Loaded on demand; nothing in the child's flow leads here.
    { re: /^\/preview\/tip$/, screen: (...a) => import('./screens/previews.js').then((m) => m.tipPreview(...a)) },
    { re: /^\/preview\/board$/, screen: (...a) => import('./screens/previews.js').then((m) => m.boardPreview(...a)) },
    { re: /^\/preview\/gateway$/, screen: (...a) => import('./screens/previews.js').then((m) => m.gatewayPreview(...a)) },
    // Prototype 4: one lesson in the new eight-step loop (Grownups > Previews). Loaded on demand; its files are precached.
    { re: /^\/proto\/f$/, screen: (...a) => import('./screens/proto-lesson.js').then((m) => m.protoIntro(...a)) },
    { re: /^\/proto\/f\/task\/(\d+)$/, screen: (...a) => import('./screens/proto-lesson.js').then((m) => m.protoTask(...a)) },
    // Prototype 6: Stage 1 sound play and the placement check (Grownups > Previews).
    { re: /^\/proto\/play$/, screen: (...a) => import('./screens/proto-play.js').then((m) => m.playIntro(...a)) },
    { re: /^\/proto\/play\/(\d+)\/task\/(\d+)$/, screen: (...a) => import('./screens/proto-play.js').then((m) => m.playTask(...a)) },
    { re: /^\/proto\/placement$/, screen: (...a) => import('./screens/proto-placement.js').then((m) => m.placementScreen(...a)) },
    // Prototype 5: a heart-word step for "the" (Grownups > Previews). Loaded on demand; its files are precached.
    { re: /^\/proto\/heart$/, screen: (...a) => import('./screens/proto-heart.js').then((m) => m.protoHeart(...a)) },
    { re: /^\/proto\/heart\/done$/, screen: (...a) => import('./screens/proto-heart.js').then((m) => m.protoHeartDone(...a)) },
    // Debug routes for development and the smoke test. Loaded on demand and not precached by sw.js.
    { re: /^\/lab$/, screen: (...a) => import('./screens/lab.js').then((m) => m.labScreen(...a)) },
    { re: /^\/glyphs$/, screen: (...a) => import('./screens/glyphs-debug.js').then((m) => m.glyphsDebug(...a)) },
  ];
  // A replay in a visited world (js/visit.js): the store ignores progress writes while such a lesson or stop is open.
  for (const r of routes) { const screen = r.screen; r.screen = (c, ...a) => { store.setPractice(practiceFor(c, hashPath())); return screen(c, ...a); }; }
  ctx.router = createRouter(root, routes, ctx);
  await ctx.router.start();
  hideSplash();
  setTimeout(() => { for (const k of ['lesson', 'task', 'finish', 'checkpoint', 'review', 'grownups']) SCREENS[k]().catch(() => {}); }, 250);
  setTimeout(loadTips, 1200); // the lesson page's tip, ready before it is asked for
  watchBackButton(ctx.router);
  if (!isNative && 'serviceWorker' in navigator) {
    // A new service worker takes over: reload, but only when the parent next returns to Home, never mid-task.
    const hadController = !!navigator.serviceWorker.controller;
    let updated = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) updated = true; });
    addEventListener('hashchange', () => { if (updated && location.hash === '#/home') location.reload(); });
    // The offline copy is several MB, so it is fetched once the first screen is up and has had a moment, not in competition with it.
    setTimeout(() => navigator.serviceWorker.register('sw.js').catch(() => {}), 3000);
  }
}
boot().catch((e) => { console.error(e); if (window.__splashFailed) window.__splashFailed(); });
