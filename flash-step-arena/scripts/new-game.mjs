// flash-step-arena · new-game.mjs — start a project: lib/, index.html (the game), cast.html (the cast sheet), design.js,
// BRIEF.md, .gitignore (out/).
//   node <skill>/scripts/new-game.mjs my-game               → design from templates/design.js (「雷 · RAI」, a lightning ronin)
//   node <skill>/scripts/new-game.mjs my-game --from shun   → design and BRIEF from examples/shun/ (the worked example)
// Rewrite BRIEF.md from the user's topic first (references/BRIEF.md), then design.js from the brief.
import { cpSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const skill = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), dir = args.find(a => !a.startsWith('--'));
const fi = args.indexOf('--from'), from = fi > -1 ? args[fi + 1] : null;
if (!dir) { console.error('usage: new-game.mjs <dir> [--from shun]'); process.exit(1); }
const out = resolve(dir);
if (existsSync(join(out, 'index.html'))) { console.error(`${out}/index.html exists — not overwriting`); process.exit(1); }
const src = from ? join(skill, 'examples', from) : join(skill, 'templates');
if (!existsSync(join(src, 'design.js'))) { console.error(`no such example: ${from}`); process.exit(1); }

mkdirSync(join(out, 'out'), { recursive: true });
cpSync(join(skill, 'lib'), join(out, 'lib'), { recursive: true });
const local = s => s.replaceAll("'../../lib/", "'./lib/").replaceAll("'../lib/", "'./lib/");
writeFileSync(join(out, 'index.html'), local(readFileSync(join(skill, 'templates', 'index.html'), 'utf8')).replace('<title>flash-step-arena</title>', `<title>${from || 'new game'} — flash-step-arena</title>`));
writeFileSync(join(out, 'cast.html'), local(readFileSync(join(skill, 'examples', 'cast', 'index.html'), 'utf8')).replace("Q.get('design') || '../shun/design.js'", "Q.get('design') || './design.js'"));
writeFileSync(join(out, 'design.js'), readFileSync(join(src, 'design.js'), 'utf8'));
writeFileSync(join(out, 'BRIEF.md'), readFileSync(join(from ? src : join(skill, 'templates'), 'BRIEF.md'), 'utf8'));
if (!existsSync(join(out, '.gitignore'))) writeFileSync(join(out, '.gitignore'), 'out/\n');
const rel = relative(process.cwd(), out) || '.', s = relative(out, skill).startsWith('../../..') ? skill : relative(out, skill);
console.log(`${out}/  (design from ${from ? 'examples/' + from : 'templates/design.js'})
next:
  cd ${rel}
  python3 -m http.server 8000                                  # http://localhost:8000/  (the game) · /cast.html (the cast)
  node ${join(s, 'scripts/check.mjs')} index.html               # must end "all checks passed"
  node ${join(s, 'scripts/render.mjs')} index.html --sheet 12 --w 1280 --h 720`);
