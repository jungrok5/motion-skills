// anime-music-video · site-demo.mjs — copy the worked example and the template into the samples site:
//   node anime-music-video/scripts/site-demo.mjs        → docs/anime-music-video/demo/{lib, lantern-festival, template}
// The pages read the engine from demo/lib/ (relative paths only); nothing is generated, so re-run it after any lib or
// example change. Never put an MP4 or a WAV in docs/ — the demo sings in the browser (♪).
import { cpSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const skill = resolve(dirname(fileURLToPath(import.meta.url)), '..'), demo = resolve(skill, '../docs/anime-music-video/demo');
rmSync(demo, { recursive: true, force: true }); mkdirSync(demo, { recursive: true });
cpSync(join(skill, 'lib'), join(demo, 'lib'), { recursive: true });
const fix = s => s.replace(/"amv\/": "[^"]*"/, '"amv/": "../lib/"').replace(/(['"])(?:\.\.\/|\.\/)+lib\//g, '$1../lib/')
  ;
const vp = s => s.includes('name="viewport"') ? s : s.replace('<head>', '<head>\n<meta name="viewport" content="width=device-width,initial-scale=1">');
for (const [from, to] of [['examples/lantern-festival', 'lantern-festival'], ['templates', 'template']]) {
  mkdirSync(join(demo, to), { recursive: true });
  for (const f of readdirSync(join(skill, from))) {
    if (!/\.(html|js)$/.test(f)) continue;
    const name = f === 'film.html' ? 'index.html' : f;
    writeFileSync(join(demo, to, name), vp(fix(readFileSync(join(skill, from, f), 'utf8'))));
  }
}
console.log(`${demo}/  lib · lantern-festival (index.html = film.html, cast.html) · template`);
