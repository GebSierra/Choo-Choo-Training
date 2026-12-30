// Which parts of three.js the app uses. vendor/three/three.module.min.js holds only these (made from the npm package three@0.170.0
// with esbuild), so a phone does not download the rest. After using a new THREE.Something, rebuild that file:
//   npm i three@0.170.0 esbuild   (in a folder outside this repo; call it DIR)
//   node tools/three-names.mjs > DIR/entry.js && (cd DIR && npx esbuild entry.js --bundle --minify --format=esm --legal-comments=inline --outfile=OUT)
//   then copy OUT to vendor/three/three.module.min.js
//   node tools/three-names.mjs --check   says whether the file has every name (test/check-content.mjs runs this)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const names = new Set(['BoxGeometry', 'Vector3']); // vendor/three/RoundedBoxGeometry.js
for (const f of [...walk(path.join(ROOT, 'js')), ...walk(path.join(ROOT, 'test'))].filter((x) => /\.m?js$/.test(x))) for (const m of fs.readFileSync(f, 'utf8').matchAll(/\bTHREE\.([A-Z]\w*)/g)) names.add(m[1]);
const list = [...names].sort();
if (process.argv.includes('--check')) {
  const three = await import(path.join(ROOT, 'vendor/three/three.module.min.js'));
  const missing = list.filter((n) => !(n in three));
  if (missing.length) { console.error('vendor/three/three.module.min.js lacks: ' + missing.join(', ') + ' (see tools/three-names.mjs)'); process.exit(1); }
  console.log(`three: OK (${list.length} names)`);
} else console.log(`export { ${list.join(', ')} } from 'three';`);
