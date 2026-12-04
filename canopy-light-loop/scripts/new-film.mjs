// canopy-light-loop · new-film.mjs — start a film project.
//   node <skill>/scripts/new-film.mjs my-film --title "Title"        → my-film/{index.html, film.js (skeleton), BRIEF.md (form), lib/}
//   node <skill>/scripts/new-film.mjs my-film --from pine-dusk       → copy a bundled film to study it (then replace everything)
//   node <skill>/scripts/new-film.mjs my-film --refresh              → re-copy the engine into my-film/lib/ (keeps your files)
// lib/ holds the engine (canopy.js, grow.js, paint.js, flier.js, principles.js, fonts/) and three.js (MIT): the project
// runs on its own, without the skill folder.
import { mkdirSync, copyFileSync, writeFileSync, readFileSync, existsSync, readdirSync, cpSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILL = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const dir = args.find((a, i) => !a.startsWith('--') && !['--title', '--from'].includes(args[i - 1]));
if (!dir) { console.error('usage: new-film.mjs <dir> [--title "…"] [--from <example>|starter] [--refresh]'); process.exit(1); }
const out = resolve(dir), lib = join(out, 'lib');
mkdirSync(lib, { recursive: true });
for (const f of ['canopy.js', 'grow.js', 'paint.js', 'flier.js', 'principles.js']) copyFileSync(join(SKILL, 'lib', f), join(lib, f));
cpSync(join(SKILL, 'lib/fonts'), join(lib, 'fonts'), { recursive: true });
copyFileSync(join(SKILL, 'vendor/three.module.min.js'), join(lib, 'three.module.min.js'));
copyFileSync(join(SKILL, 'vendor/LICENSE'), join(lib, 'three.LICENSE'));
if (args.includes('--refresh')) { console.log(`refreshed ${lib}`); process.exit(0); }
if (existsSync(join(out, 'film.js'))) { console.error(`${out}/film.js exists — use --refresh to update lib/ only`); process.exit(1); }
const title = opt('title', 'Untitled'), from = opt('from');
const page = t => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${t}</title>
<script type="importmap">{ "imports": { "three": "./lib/three.module.min.js", "cl/": "./lib/" } }</script>
</head><body>
<script type="module" src="./film.js"></script>
</body></html>
`;
if (from) {
  const src = from === 'starter' ? join(SKILL, 'starter') : join(SKILL, 'examples', from);
  if (!existsSync(src)) { console.error(`no film ${from}: ${readdirSync(join(SKILL, 'examples')).join(', ')}, starter`); process.exit(1); }
  for (const f of ['film.js', 'BRIEF.md']) if (existsSync(join(src, f))) copyFileSync(join(src, f), join(out, f));
  writeFileSync(join(out, 'index.html'), page(title));
  console.log(`${out}: copied ${from} — study it, then design your own wood, light and bird (a bundled film is not a template)`);
} else {
  writeFileSync(join(out, 'film.js'), readFileSync(join(SKILL, 'templates/film.js'), 'utf8').replaceAll('__TITLE__', title));
  writeFileSync(join(out, 'BRIEF.md'), readFileSync(join(SKILL, 'templates/BRIEF.md'), 'utf8').replaceAll('__TITLE__', title));
  writeFileSync(join(out, 'index.html'), page(title));
  console.log(`${out}: index.html, film.js (skeleton), BRIEF.md (form), lib/ — write the brief first`);
}
console.log(`view: (cd ${dir} && python3 -m http.server) → http://localhost:8000/   check: node ${join(SKILL, 'scripts/check.mjs')} ${dir}`);
