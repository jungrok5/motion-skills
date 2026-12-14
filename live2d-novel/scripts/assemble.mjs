#!/usr/bin/env node
// Put one novel together as a self-contained folder (open it with any static server):
//   node live2d-novel/scripts/assemble.mjs <example-dir> <out-dir> [--cast <dir>] [--bg <dir>] [--title "…"]
// <example-dir> holds story.js; --cast holds <name>/rig.json + parts/ (cut.py output),
// --bg holds <name>/bg.json + layers (bg.py output). Defaults: <example-dir>/build/cast and /build/bg.
// The page, lib/ and fonts/ are copied from the skill, so the folder runs on its own (GitHub Pages too).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const skill = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [ex, out, ...rest] = process.argv.slice(2);
if (!ex || !out) { console.error('usage: assemble.mjs <example-dir> <out-dir> [--cast dir] [--bg dir]'); process.exit(1); }
const opt = (k, d) => { const i = rest.indexOf('--' + k); return i >= 0 ? rest[i + 1] : d; };
const castDir = path.resolve(opt('cast', path.join(ex, 'build', 'cast')));
const bgDir = path.resolve(opt('bg', path.join(ex, 'build', 'bg')));
const O = path.resolve(out);
const cp = (a, b, filter = () => true) => {
  if (fs.statSync(a).isDirectory()) { fs.mkdirSync(b, { recursive: true }); for (const f of fs.readdirSync(a)) if (filter(f, a)) cp(path.join(a, f), path.join(b, f), filter); }
  else fs.copyFileSync(a, b);
};
fs.mkdirSync(O, { recursive: true });
const storySrc = fs.readFileSync(path.join(ex, 'story.js'), 'utf8');
const title = opt('title', (storySrc.match(/title:\s*'([^']+)'/) || [])[1] || 'live2d-novel');
fs.writeFileSync(path.join(O, 'index.html'), fs.readFileSync(path.join(skill, 'templates', 'index.html'), 'utf8').replace('{{TITLE}}', title));
fs.copyFileSync(path.join(ex, 'story.js'), path.join(O, 'story.js'));
for (const f of ['rig.js', 'stage.js', 'novel.js', 'acting.js', 'physics.js', 'principles.js']) { fs.mkdirSync(path.join(O, 'lib'), { recursive: true }); fs.copyFileSync(path.join(skill, 'lib', f), path.join(O, 'lib', f)); }
cp(path.join(skill, 'fonts'), path.join(O, 'fonts'), f => f.endsWith('.woff2') || f.endsWith('.txt'));
// cast: rig.json + parts only (qa/ stays behind)
for (const c of fs.readdirSync(castDir)) {
  const d = path.join(castDir, c); if (!fs.existsSync(path.join(d, 'rig.json'))) continue;
  fs.mkdirSync(path.join(O, 'cast', c), { recursive: true });
  fs.copyFileSync(path.join(d, 'rig.json'), path.join(O, 'cast', c, 'rig.json'));
  cp(path.join(d, 'parts'), path.join(O, 'cast', c, 'parts'), f => f.endsWith('.webp'));
}
for (const b of fs.readdirSync(bgDir)) {
  const d = path.join(bgDir, b); if (!fs.existsSync(path.join(d, 'bg.json'))) continue;
  cp(d, path.join(O, 'bg', b), f => f.endsWith('.webp') || f === 'bg.json');
}
const size = dir => fs.readdirSync(dir, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? size(path.join(dir, e.name)) : fs.statSync(path.join(dir, e.name)).size), 0);
console.log(`assembled ${O}  (${(size(O) / 1e6).toFixed(1)} MB)`);
