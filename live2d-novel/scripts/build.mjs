#!/usr/bin/env node
// One novel from its picked Varco3D takes to a page you can open:
//   node live2d-novel/scripts/build.mjs <example-dir> [out-dir] [--only fetch|cut|assemble] [--force]
// 1. fetch     every take listed in <example-dir>/assets.json -> <example-dir>/raw/   (git-ignored)
// 2. cut       scripts/cut.py per character  -> <example-dir>/build/cast/<name>/  (+ qa/: look at it)
//              scripts/bg.py per background  -> <example-dir>/build/bg/<name>/
// 3. assemble  scripts/assemble.mjs          -> out-dir (default <example-dir>/build/page)
// Then: node live2d-novel/scripts/check.mjs <out-dir> --qa <example-dir>/build/cast
// A take is fetched once (the file name is its content hash); --force fetches and cuts again.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const ex = path.resolve(args[0] || '');
if (!fs.existsSync(path.join(ex, 'assets.json'))) { console.error('usage: build.mjs <example-dir> [out-dir] [--only fetch|cut|assemble]'); process.exit(1); }
const out = path.resolve(args[1] && !args[1].startsWith('--') ? args[1] : path.join(ex, 'build', 'page'));
const only = (() => { const i = args.indexOf('--only'); return i > -1 ? args[i + 1] : null; })();
const force = args.includes('--force');
const A = JSON.parse(fs.readFileSync(path.join(ex, 'assets.json'), 'utf8'));
const raw = path.join(ex, 'raw'), build = path.join(ex, 'build');
const step = s => !only || only === s;

// 1. fetch (curl: it goes through the environment's proxy settings on its own)
const jobs = [];
for (const [c, J] of Object.entries(A.cast)) for (const [j, v] of Object.entries(J)) jobs.push([path.join(raw, c, j + '.png'), v.url]);
for (const [b, J] of Object.entries(A.backgrounds || {})) for (const [k, v] of Object.entries(J)) jobs.push([path.join(raw, 'bg', (k === 'base' ? b : `${b}_${k}`) + '.png'), v.url]);
if (step('fetch')) {
  let got = 0;
  for (const [file, url] of jobs) {
    if (fs.existsSync(file) && !force) continue;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const u = url.startsWith('http') ? url : A.cdn + url;
    for (let tryN = 1; ; tryN++) {
      try { execFileSync('curl', ['-sSfL', '--retry', '3', '-o', file, u], { stdio: 'inherit' }); break; }
      catch (e) { if (tryN >= 3) { console.error(`fetch failed: ${u} -> ${file}`); process.exit(1); } }
    }
    got++;
  }
  console.log(`fetch: ${jobs.length} takes (${got} new) in ${raw}`);
}

// 2. cut
if (step('cut')) {
  for (const c of Object.keys(A.cast)) {
    const dst = path.join(build, 'cast', c);
    if (fs.existsSync(path.join(dst, 'rig.json')) && !force) { console.log(`cut ${c}: up to date (--force to redo)`); continue; }
    process.stdout.write(`cut ${c}: `);
    execFileSync('python3', [path.join(here, 'cut.py'), path.join(raw, c), dst], { stdio: 'inherit' });
  }
  for (const b of Object.keys(A.backgrounds || {})) {
    if (fs.existsSync(path.join(build, 'bg', b, 'bg.json')) && !force) { console.log(`bg ${b}: up to date`); continue; }
    execFileSync('python3', [path.join(here, 'bg.py'), path.join(raw, 'bg'), b, path.join(build, 'bg')], { stdio: 'inherit' });
  }
}

// 3. assemble
if (step('assemble')) {
  execFileSync('node', [path.join(here, 'assemble.mjs'), ex, out, '--cast', path.join(build, 'cast'), '--bg', path.join(build, 'bg')], { stdio: 'inherit' });
  console.log(`\nnext: node ${path.relative(process.cwd(), path.join(here, "check.mjs"))} ${path.relative(process.cwd(), out)} --qa ${path.relative(process.cwd(), path.join(build, 'cast'))}`);
}
