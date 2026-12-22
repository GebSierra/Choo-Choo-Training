# Recording the sound clips

Letter sounds play from recorded clips, and only when someone taps a speaker. If a clip is missing, the grown-up's strip still says what to say.

Isolated sounds (mmm, a as in apple, sss) are never made by the phone voice. They play from audio files:

    assets/audio/sounds/m.mp3   a.mp3   s.mp3

For each sound the app tries the `.mp3` first and a `.webm` with the same name second.

To use your own voice instead:

1. On a laptop with Chrome or Edge, open `tools/record.html` (double-click it, or visit `/tools/record.html` on the Pages address).
2. For each sound press Record, say it (hold mmm and sss for about a second; say the short a of "apple"), press Stop, listen, then Download. Never say "muh", "suh" or a letter name.
3. Put the downloaded `m.webm`, `a.webm`, `s.webm` into `assets/audio/sounds/` and delete the matching `.mp3` files so yours are found first.
4. Commit and push. Bump `CACHE_VERSION` in `sw.js` and `APP_VERSION` in `js/version.js` together (the smoke test fails if they differ) so phones pick up the change, and add the `.webm` names to `OPTIONAL_FILES` if you want them available offline.

If a clip is missing, the app skips that part. Only Grownups shows which clips are found or missing (no warning dot on the child's buttons).
