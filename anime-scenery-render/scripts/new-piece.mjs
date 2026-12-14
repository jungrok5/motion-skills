// anime-scenery-render · new-piece.mjs — start a piece: copy the skill's lib/ and a starting scene into a folder.
//   node <skill>/scripts/new-piece.mjs my-piece                → the starter (「石段の夏」, a stair to a hill shrine)
//   node <skill>/scripts/new-piece.mjs my-piece --from busstop → an example under examples/
// The copy is an example of the style, not a template: write BRIEF.md first and design the place for your topic.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const skill = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), dest = args.find(a => !a.startsWith('--'));
const from = args.includes('--from') ? args[args.indexOf('--from') + 1] : null;
if (!dest) { console.error('usage: new-piece.mjs <folder> [--from <example>]'); process.exit(1); }
const src = from ? join(skill, 'examples', from) : join(skill, 'templates');
if (!existsSync(src)) { console.error(`no such example: ${from}`); process.exit(1); }
const out = resolve(dest);
if (existsSync(join(out, 'piece.html'))) { console.error(`${out}/piece.html already exists`); process.exit(1); }
mkdirSync(out, { recursive: true });
cpSync(join(skill, 'lib'), join(out, 'lib'), { recursive: true });
cpSync(join(src, 'scenes.js'), join(out, 'scenes.js'));
if (existsSync(join(src, 'BRIEF.md'))) cpSync(join(src, 'BRIEF.md'), join(out, 'BRIEF.md'));
else cpSync(join(skill, 'references', 'BRIEF.md'), join(out, 'BRIEF.md'));
writeFileSync(join(out, 'piece.html'), readFileSync(join(src, 'index.html'), 'utf8').replaceAll('../lib/', './lib/').replaceAll('../../lib/', './lib/'));
writeFileSync(join(out, '.gitignore'), 'out/\nref/\n*.mp4\n');
console.log(`${out}/piece.html — next: write BRIEF.md, build scenes.js, then\n  node ${skill}/scripts/render.mjs ${dest}/piece.html --stills 5 --scale .5`);
