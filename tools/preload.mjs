// Writes the <link rel="modulepreload"> list in index.html: every module the app needs for its first screen, found by following
// the static imports from js/app.js and js/screens/home3d.js. With the list the phone asks for all files at once; without it, it
// finds them one level at a time, each level a full round trip.
//   node tools/preload.mjs          writes the list
//   node tools/preload.mjs --check  only reports whether it is up to date (test/check-content.mjs runs this)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const seen = new Set();
const visit = (f) => {
  if (seen.has(f)) return;
  seen.add(f);
  if (f.startsWith('vendor/')) { for (const m of fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/from\s*['"](\.[^'"]+)['"]/g)) visit(path.posix.join(path.posix.dirname(f), m[1])); return; }
  for (const m of fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/^\s*(?:import|export)\s[^;]*?from\s*['"](\.[^'"]+)['"]|^\s*import\s*['"](\.[^'"]+)['"]/gm)) visit(path.posix.join(path.posix.dirname(f), m[1] || m[2]));
};
visit('js/app.js');
visit('js/screens/home3d.js');
const block = '<!-- preload:start (written by tools/preload.mjs) -->\n' + [...seen].sort((a, b) => (b.startsWith('vendor/') - a.startsWith('vendor/')) || a.localeCompare(b)).map((f) => `<link rel="modulepreload" href="${f}">`).join('\n') + '\n<!-- preload:end -->';
const file = path.join(ROOT, 'index.html'), html = fs.readFileSync(file, 'utf8');
const next = html.replace(/<!-- preload:start[\s\S]*?preload:end -->/, () => block);
if (process.argv.includes('--check')) {
  if (next !== html) { console.error('index.html: the preload list is out of date (run node tools/preload.mjs)'); process.exit(1); }
  console.log(`preload: OK (${seen.size} modules)`);
} else { fs.writeFileSync(file, next); console.log(`preload: ${seen.size} modules`); }
