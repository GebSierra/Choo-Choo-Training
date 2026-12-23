# Working on the app

    python3 -m http.server 8080      # then open http://localhost:8080/
    npm run check                    # the curriculum against the teaching rules (seconds)
    node test/coach.mjs              # every grown-up line: short, exact words, a correction that ends with the child
    node test/coach.mjs --print      # the same lines written out, to proofread
    npm test                         # everything (long: most suites drive a real browser)
    node test/script.mjs             # any one suite on its own

The tests need Playwright with Chromium. They fail on any console error and save screenshots to `_test/`, which git ignores.

| To change | Edit |
| --- | --- |
| What a grown-up says or does | `js/coach.js` |
| Lessons, words, sounds | `tools/gen-lessons.mjs`, then run it; it writes `data/curriculum.json` |
| Stories | `data/books/` |
| "Did you know?" cards | `data/tips.json` |
| An activity's screen | `js/screens/tasks/` |

Before a release, raise the version in `js/version.js`, `package.json` and `CACHE_VERSION` in `sw.js` together. A new file must also be added to the list in `sw.js`, or it will be missing offline.

## Speed

- `index.html` draws the opening picture (`#splash`) before any other file arrives. `js/app.js` removes it when the first screen is ready.
- Home's code comes first. The other screens are loaded with `import()` right after it (`SCREENS` in `js/app.js`).
- After adding or moving a module that Home uses, run `node tools/preload.mjs`. It rewrites the preload list in `index.html`.
- `vendor/three/three.module.min.js` holds only the parts of three.js the app uses. `tools/three-names.mjs` says how to rebuild it.
- `node test/check-content.mjs` fails if either list is out of date.
