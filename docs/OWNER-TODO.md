# Owner to-do list

Everything only the owner can do, in one place, so nothing gets lost in the chats. Claude adds to it whenever something
new needs the owner, and ticks items off (or moves them to "Done") once the owner confirms. Newest additions are marked
with the date.

## Set up (accounts and hosting)
- [x] **Turn on accounts (Supabase), about 10 minutes.** (DONE 2026-10-08: project nwlfjqcynfoyjnepiuze; LIVE in 1.9.29.) Full guide: docs/BACKEND.md.
  1. Create a free project at supabase.com.
  2. SQL Editor: paste all of `supabase/schema.sql`, press Run.
  3. Authentication settings: Email provider on, email confirmation on, Site URL `https://app.choochootraining.com`, add it
     to Redirect URLs (keep `https://choochootraining.com/` there too for a few weeks), minimum password length 8.
  4. Project Settings > API: send Claude the Project URL and the "anon public" key (never the "service_role" key).
     Claude puts them in js/config.js and releases; from then on sign-in is required (except developer mode).
- [x] **Google sign-in (optional, 2026-10-08):** (DONE 2026-10-08.) console.cloud.google.com > new project > APIs & Services > OAuth consent
  screen (External; app name, support email, authorized domains choochootraining.com and supabase.co) > Credentials >
  Create credentials > OAuth client ID > Web application: Authorized JavaScript origins `https://app.choochootraining.com`,
  Authorized redirect URI = the "Callback URL" shown in Supabase > Authentication > Sign In / Providers > Google. Copy the
  Client ID + Client secret into that Supabase page, turn Google on, save.
- [ ] **Google brand verification (2026-10-08)** so the Google sign-in screen says "Choo Choo Training" instead of the
  Supabase address: console.cloud.google.com > (Choo Choo Training project) > Google Auth Platform > Branding: app name
  Choo Choo Training, support email, logo, home page https://choochootraining.com, privacy policy
  https://choochootraining.com/privacy.html, authorized domains choochootraining.com and supabase.co; save; then
  Verification Center > submit for verification (Google reviews it, usually a few days).
- [ ] **Apple sign-in — DEFERRED by the owner until the Apple Developer Program (needed for the App Store anyway):** developer.apple.com > Certificates,
  IDs & Profiles: an App ID with "Sign in with Apple"; a Services ID (this is the Client ID) with Sign in with Apple
  configured (domain = your Supabase project domain, return URL = the Supabase Apple "Callback URL"); a Key with Sign in
  with Apple (download the .p8, note the Key ID and your Team ID). In Supabase > Providers > Apple: turn on, enter the
  Services ID and the secret generated from the .p8 (Supabase's docs link a generator). The Apple secret expires after
  6 months: renew it then (Claude will remind you).
- [x] (DONE 2026-10-08 with Resend.) **Your own email sender for Supabase (custom SMTP)** before real families sign up: the built-in sender allows only a
  few emails an hour (sign-up confirmations and password resets).
- [ ] **Check Supabase pricing/limits** on supabase.com (a free project can pause after a stretch without use).

## Move the website to Netlify (owner decision 2026-10-07; LIVE on Netlify 2026-10-07, DNS at Porkbun: ALIAS to apex-loadbalancer.netlify.com, www CNAME to choochootraining.netlify.app)
- [x] 1. netlify.com > Sign up > "Sign up with GitHub" (use the GitHub account that owns Choo-Choo-Training).
- [x] 2. "Add new site" > "Import an existing project" > GitHub > allow access > pick **Choo-Choo-Training**.
- [x] 3. Settings screen: Branch to deploy **main**; Build command **empty**; Publish directory **.** (a single dot).
  (The repo's netlify.toml already says this, so Netlify may fill it in.) Press **Deploy**.
- [x] 4. Wait about a minute, open the address Netlify shows (something.netlify.app) and check the app works.
- [x] 5. Site configuration > Domain management > "Add a domain" > type **choochootraining.com** > Verify > Add domain.
  Netlify will say the domain is registered elsewhere and show the exact records to set. Easiest choice: "Set up Netlify
  DNS" and copy the 4 "name servers" Netlify shows into the place you bought the domain (its "Nameservers" or "DNS"
  page, choose "custom nameservers"). The other choice: keep your registrar's DNS and change the records Netlify lists
  (an A record for the bare domain and a CNAME for www). Use exactly the values Netlify shows.
- [x] 6. Wait (usually under an hour, sometimes up to a day). Netlify then turns on the padlock (HTTPS) by itself;
  check Domain management > HTTPS says it's active.
- [x] 7. Open https://choochootraining.com on your phone and check the app loads (reload once if you see the old one).
- [x] 8. (Done: GitHub Pages unpublished 2026-10-07.) Tell Claude it's done. Claude then turns off GitHub Pages (or you can: GitHub > Choo-Choo-Training > Settings >
  Pages > Unpublish) so only Netlify serves the site. Supabase needs no change (same domain).
- Optional: Site configuration > Build & deploy > Branches > add **claude/kind-lovelace-av8kz3** as a branch deploy,
  so Claude's work-in-progress gets its own preview link you can try before it goes live.

## Domain move: app to app.choochootraining.com, website on choochootraining.com (2026-10-07)
- [x] A. (Details: docs/DOMAIN-MOVE.md.) Porkbun CNAME `app` -> choochootraining.netlify.app; Netlify app project: domain alias app.choochootraining.com
  (works, checked in a private window).
- [x] B. (Done in 1.9.24.) (Claude) Release the switch: the old address moves families to app.… with their progress; the app sets a
  `cct_member` cookie so the website can send app users straight to the app.
- [x] C. (Given 2026-10-07; it is part D of docs/DOMAIN-MOVE.md.) (Claude) Give the owner the exact text for the website chat (old-app cleanup /sw.js, redirect members and old
  links with the handoff, "Log in" + "Start reading" buttons, `?site` lets members see the website).
- [x] D. (DONE 2026-10-07: choochootraining.com = website project choochootrainingwebsite, app.choochootraining.com = app project appchoochootraining; checked by Claude.) **Owner — READY NOW (website confirmed done and tested 2026-10-07; Claude checked its tests and code):** create the
  website's own Netlify project (same repo, Base directory `site`); in the APP project remove choochootraining.com and
  www and make app.choochootraining.com the primary domain; add choochootraining.com + www to the WEBSITE project
  (the Porkbun ALIAS to apex-loadbalancer.netlify.com already points at Netlify). Then check both addresses.
- [x] E. (Done by the owner during setup.) When accounts are turned on: Supabase Site URL https://app.choochootraining.com (keep the old address in
  Redirect URLs for a few weeks).

- [ ] F. **Porkbun tidy-up (2 minutes; updated 2026-10-09):** `app` already points to gebsierra.github.io (the app is on
  GitHub Pages now; leave it). Only `www` still points to the old name `choochootraining.netlify.app`: edit it to
  **choochootrainingwebsite.netlify.app**.

- [ ] **Turn on the welcome email (about 5 minutes, 2026-10-08).** Every new parent (Google or email) then gets the
  welcome email (preview: docs/emails/welcome.html).
  1. resend.com > **API Keys** > **Create API key**: name "Welcome email", permission **Sending access**, domain
     **choochootraining.com**. Copy the key (starts with `re_`; shown only once).
  2. Supabase > **SQL Editor** > **New query**: paste this line with your key in place of `re_your_key_here` (keep the
     quote marks), press **Run**, expect "Success":
     `select vault.create_secret('re_your_key_here', 'resend_api_key');`
  3. Open https://github.com/GebSierra/Choo-Choo-Training/blob/claude/kind-lovelace-av8kz3/supabase/welcome-email.sql,
     click the copy icon (top right of the file). Supabase > **SQL Editor** > **New query** > paste > **Run** (confirm
     the "destructive operations" warning if it appears; it is safe).
  4. Test: sign in with a Google account you haven't used with the app, or create an account with a different email.
     The welcome email should arrive within a minute. If not, send Claude a screenshot of the error or of Resend >
     **Emails**.
- [ ] **Test the real sign-up (2026-10-08):** on your phone open app.choochootraining.com: Create account with your email,
  confirm from the email (from hello@choochootraining.com via Resend), sign in; then sign out and try "Continue with Google".
  Tell Claude what happened.

## Content and recordings
- [ ] **Record the letter sounds** in the recording studio: https://app.choochootraining.com/tools/studio.html (47 items;
  stops and resumes where you left off). Until a sound is recorded, the app shows a "Say: mmm" prompt for the grown-up.
- [ ] **Whole-word and heart-word recordings (2026-10-24):** the speaker buttons now play only YOUR recordings (the phone never says sounds or words, and nothing plays on its own). Record each reading word and heart word so a tap on a speaker plays your voice; until a word is recorded, the screen shows "Say: ..." for the grown-up. Claude will add the word list to the recording studio (tools/studio.html) when you are ready to record.
- [ ] Optional: the heart-word clips ("th" buzzing, the "uh" in "the") and the blend models, also in the studio.
- [ ] Consider a hired voice actor for the sounds before selling.

## Reviews waiting for you (in the app: Grownups > tap the version line 7 times for developer mode)
- [ ] The f lesson in the 8-step loop (the template for every lesson): Grownups > Previews.
- [ ] Heart word "the", Stage 1 sound play, placement check, world gateway: Grownups > Previews.
- [ ] Sunny Hills and Digraph Docks scenery: Developer > Look at a world > W3 / W4.
- [ ] World names (worlds 4 to 11 are placeholders: Digraph Docks, Blend Bay, Endings Junction, Silent E Summit, Vowel
  Team Town, Bossy R Bridge, Sliding Slopes, Tricky Peak).
- [ ] Welcome card page 2 title, and the research wording on it (Harvard / NIH / Department of Education vs. the sources
  actually cited).
- [ ] The storybook intro: the new "read it together" wording did not fit; shorten the card or split it over two screens?

- [ ] **New picture tiles for Sunny Hills (2026-10-12):** elephant, bed, jug, jar, watch, web, violin, xylophone, yak have no picture yet (stand-ins or said only for now). Prompts are in docs/IMAGE-PROMPTS.md (marked "new, no current file").

- [ ] **Pictures for Tricky Sounds (2026-10-22):** 16 word pictures (nap, ham, cap, cot, dad, dig, bib, pin, pen, tin, ten, fat, vat, wet, sip, zip); prompts in docs/IMAGE-PROMPTS.md. Until then those pairs show words only.

## Before selling (legal and business)
- [ ] **Stripe: close the loop (2026-10-15).** Do these in order; Claude checks back on this list every session.
  1. stripe.com: finish sign-up (business details, bank account for payouts, identity check). Turn on two-step login.
  2. Start a NEW coding chat with the Stripe prompt (in chat 2026-10-12; it says: branch `claude/stripe-billing` only,
     no secret keys in chat or code, sandbox first, three pricing options first). In that chat, approve the Stripe sign-in
     when Claude asks (it connects to Stripe's server, mcp.stripe.com).
  3. Pick the price (one of the three options that chat gives you): one-time, yearly or monthly, and the free part
     (suggested: World 1 free).
  4. Tax: in Stripe > Tax > Settings set your head office address, pick the product tax code with your accountant, and add
     a registration for each place you must collect tax (at least your home state). Without a registration Stripe
     collects NO tax and shows no error.
  5. Keys (never paste them in chat): create a restricted key and the webhook signing secret in Stripe, and put them in
     Supabase > Edge Functions > Secrets as that chat tells you (names it gives you).
  6. Test in the sandbox with Stripe's test cards (that chat lists them): buy, cancel, failed card, refund. Check the app
     unlocks and locks again.
  7. Tell THIS chat (or Claude in the main branch) "Stripe branch is ready": Claude reviews it, runs all tests, merges and
     releases.
  8. Go live: switch Stripe from sandbox to live keys (same Supabase secret names), and make one real small purchase
     yourself, then refund it.
  9. Before real customers: lawyer review of the privacy policy and terms now that payment is involved (see below), and
     add a refund policy to the website.
- [ ] Lawyer review: privacy policy and COPPA (children's privacy), including what accounts store (grown-up email + the
  app's progress: the child's first name and character, lesson results).
- [ ] Trademark check on the name "Choo Choo Training".
- [ ] IP check on Smooth Ride and the three tap games.
- [ ] Andika font licence check.
- [ ] Replace the Mentava picture tiles (Claude will prepare the prompt list: roadmap item 7).
  - Prompt list ready: docs/IMAGE-PROMPTS.md
- [ ] App store accounts: Apple Developer Program and Google Play Console (store notes in docs/APP-STORE.md).

## Done
- (nothing yet)

## World 5 Blend Bay (live in 1.9.46)
- Approve or edit Story 5 "Pip at the Bay" (data/books/book-5.json, still marked draft). Check page 2 ("warm, soft beach") and page 8 ("his pocket watch").
- Make the 36 World 5 pictures: prompts are in docs/IMAGE-PROMPTS.md under "World 5 additions". A beach backdrop for Story 5 would help too.
- Record the World 5 words (blend words have no recordings yet).

## World 6 Endings Junction (live in 1.9.49)
- Approve or edit Story 6 "Pip at Endings Junction" (data/books/book-6.json, marked draft; the text uses no he or she at all). It reads one word on seven pages: cats, boxes, jumping, landed, picnic, hotdog, sunset.
- Make the 25 World 6 pictures if you want the lessons to show them: prompts are in docs/IMAGE-PROMPTS.md under "World 6 additions". Until then these lessons show no pictures (a picture of the base word would be wrong).
- Record the World 6 words (the grown-up taps the speaker to hear a recording of the word; there are none yet for the 201 new words, the compound and the two-beat words).
- Check the wording of the new cards: "A word ending, not a new sound. Find the base word first, then the ending." and the notation iz- ing- t- d- id- shown to the grown-up.

## World 7 Silent E Summit (live in 1.9.49)
- Approve or edit Story 7 "Pip at Silent E Summit" (data/books/book-7.json, marked draft; the text uses no he, she, his or her at all: the child is {name}, Pip and Sam are never gendered). It reads one word on seven pages: cake, kite, fly, rope, hi, home, hope.
- Make the World 7 pictures if you want the lessons to show them: prompts are in docs/IMAGE-PROMPTS.md under "World 7 additions". Until then a lesson shows only the tiles that already fit (cry, cake, gate, snake, kite, bone, cube, mule) and none for the other words (a wrong picture is never shown).
- Record the World 7 words (the grown-up taps the speaker to hear a recording of the word; there are none yet for the new pattern words, for the 4 new heart words bye, have, give and live, or for the Magic e Car new words). The long-vowel notation (aaay iiiy oooh yooo oooo eeee) is shown to the grown-up and never spoken by the phone, so no sound recording is needed for the patterns.
- Check the wording of the new cards: "A pattern, not a new sound. The silent e makes the vowel say its name." and the notation aaay iiiy oooh yooo oooo eeee shown to the grown-up. Decide whether a run of four or more letters (eeee, oooo) is clear enough next to the short sounds (eee, ooo).
- Decide about the heart words: the curriculum puts bye, have, give and live all in units 6.1 and 6.5; the app teaches no more than two heart words a lesson, so bye is in lesson 51, have in 56, give and live in 57.

## Grown-up lines (1.9.51, 2026-12-22)
- Check the new spelling of long vowels for grown-ups: ay, ee, eye, oh, yoo, oo (it was aaay, eeee, iiiy, oooh, yooo, oooo). It answers the World 7 question above about eeee and oooo. Only what is shown changed; the data is the same.
- Read the new Watch My Mouth and tracing lines. They replace wording you wrote (before and after: docs/DIRECT-INSTRUCTION.md).
- New heart words now start with "My turn" instead of "Your child had a go". A new heart word cannot be sounded out, so a guess first only practices a mistake.
