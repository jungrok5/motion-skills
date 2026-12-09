// anime-music-video · new-film.mjs — start a project: lib/ + BRIEF.md + film.html + song.js + cast.js (+ cast.html, any
// creature module) from the template or an example, and out/.
//   node <skill>/scripts/new-film.mjs my-op                            → from templates/ (8 bars, 4 shots)
//   node <skill>/scripts/new-film.mjs my-op --from lantern-festival    → from examples/lantern-festival/ (36 bars, 20 shots)
// Write BRIEF.md from the user's topic first (references/BRIEF.md), then the song, the cast sheet, the shots.
import { cpSync, mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const skill = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), dir = args.find(a => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--from');
const fi = args.indexOf('--from'), from = fi > -1 ? args[fi + 1] : null;
if (!dir) { console.error('usage: new-film.mjs <dir> [--from lantern-festival]'); process.exit(1); }
const out = resolve(dir);
if (existsSync(join(out, 'film.html'))) { console.error(`${out}/film.html exists — not overwriting`); process.exit(1); }
const src = from ? join(skill, 'examples', from) : join(skill, 'templates');
if (!existsSync(src)) { console.error(`no such example: ${from}`); process.exit(1); }
mkdirSync(join(out, 'out'), { recursive: true });
cpSync(join(skill, 'lib'), join(out, 'lib'), { recursive: true });
// the project's pages and modules read lib/ from next to them
const fix = s => s.replace(/"amv\/": "[^"]*"/, '"amv/": "./lib/"').replace(/(['"])(?:\.\.\/)+lib\//g, '$1./lib/');
for (const f of readdirSync(src)) if (/\.(html|js|md)$/.test(f)) writeFileSync(join(out, f), fix(readFileSync(join(src, f), 'utf8')));
writeFileSync(join(out, '.gitignore'), 'out/\nref/\n');
console.log(`${out}/  (from ${from ? 'examples/' + from : 'templates/'}: ${readdirSync(src).join(', ')})
next:  cd ${dir}  →  write BRIEF.md from the topic  →  node ${join(skill, 'scripts/song.mjs')} song.js  →  node ${join(skill, 'scripts/render.mjs')} film.html --sheet 12 --scale .5`);
