// anime-scenery-render · render.mjs — stills, a contact sheet, consecutive frames, or the MP4 of one film page (every
// frame is seek(t)). Run from the project root:
//   node <skill>/scripts/render.mjs piece.html --stills 0,5,9.9     → out/piece-5.png …
//   node <skill>/scripts/render.mjs piece.html --sheet 12           → out/piece-sheet.jpg (12 moments)
//   node <skill>/scripts/render.mjs piece.html --run 4.0 6          → out/piece-run/ (6 consecutive frames from 4.0 s, full size)
//   node <skill>/scripts/render.mjs piece.html                      → out/piece.mp4 (1920×1080, 24 fps, H.264, silent)
// Options: --scale .5 (preview) · --ss 1 (no supersampling, fast) · --workers 4 · --from/--to · --crf 17 · --out out/
//          --audio music.wav (lay a track under it, 48 kHz AAC)
import { createRequire } from 'node:module';
import { spawn, execSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join, resolve, basename } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }
export const CHROME_ARGS = ['--allow-file-access-from-files', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-angle=swiftshader'];

export async function openPage(browser, page$, extra = '') {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  let failed = null;
  page.on('pageerror', e => { failed = failed || e; console.error('page error:', e.message); });
  page.on('console', m => { if (m.type() === 'log' && /debug/.test(extra)) console.log('page:', m.text()); if (m.type() === 'error' && (/debug/.test(extra) || !/GPU stall|GL Driver|GL_INVALID/.test(m.text()))) console.error('console error:', m.text().slice(0, 600)); });
  await page.goto(pathToFileURL(page$).href + '?render=1' + extra, { waitUntil: 'commit', timeout: 0 });
  for (const t0 = Date.now(); !(await page.evaluate(() => window.__ready === true).catch(() => false));) {
    if (failed) throw new Error('page failed to load: ' + failed.message);
    if (Date.now() - t0 > 300000) throw new Error('page never set window.__ready');
    await new Promise(r => setTimeout(r, 100));
  }
  return page;
}
export const grab = (page, t, type = 'image/png') => page.evaluate(([t, type]) => { if (t !== null) window.seek(t); return document.querySelector('canvas').toDataURL(type, 0.95); }, [t, type]);
export const buf = d => Buffer.from(d.split(',')[1], 'base64');
export { chromium };

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
  const page$ = resolve(args.find(a => a.endsWith('.html')) || '');
  if (!existsSync(page$)) { console.error('usage: render.mjs <piece.html> [--stills 0,5] [--sheet 12] [--run 4 6]'); process.exit(1); }
  const name = opt('name', basename(page$) === 'index.html' ? basename(resolve(page$, '..')) : basename(page$).replace(/\.html$/, ''));
  const outDir = resolve(opt('out', 'out')); mkdirSync(outDir, { recursive: true });
  const extra = (args.includes('--debug') ? '&debug=1' : '') + (opt('scale') ? '&scale=' + opt('scale') : '') + (opt('ss') ? '&ss=' + opt('ss') : '');
  const browser = await chromium.launch({ args: CHROME_ARGS });
  const done = async () => { await browser.close(); process.exit(0); };
  const t0 = Date.now();
  const probe = await openPage(browser, page$, extra);
  const info = await probe.evaluate(() => window.filmInfo());
  console.log(`${name}: ready in ${((Date.now() - t0) / 1000).toFixed(1)} s ·`, Object.entries(info.scenes).map(([k, s]) => `${k}: ${s.solids} solids, ${s.strokes} strokes, ${s.puffs} puffs`).join(' · '));
  const DUR = info.duration, FPS = +opt('fps', info.fps);
  const from = +opt('from', 0), to = +opt('to', DUR);

  if (opt('stills')) {
    for (const s of opt('stills').split(',').map(Number)) {
      const t1 = Date.now(), f = join(outDir, `${name}-${s}.png`); writeFileSync(f, buf(await grab(probe, s))); console.log(f, `${Date.now() - t1} ms`);
    }
    await done();
  }
  if (args.includes('--run')) {
    const i = args.indexOf('--run'), a = +args[i + 1], k = +(args[i + 2] || 6), dir = join(outDir, `${name}-run`);
    rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
    for (let j = 0; j < k; j++) { const f = join(dir, `${String(j).padStart(3, '0')}.png`); writeFileSync(f, buf(await grab(probe, +(a + j / FPS).toFixed(4)))); }
    console.log(dir); await done();
  }
  if (opt('sheet')) {
    const n = +opt('sheet'), cols = n <= 4 ? n : n <= 12 ? Math.ceil(n / 3) : 6, tmp = join(outDir, `.sheet-${name}`); rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp);
    const step = (to - from - 1 / FPS) / Math.max(1, n - 1);
    for (let i = 0; i < n; i++) { writeFileSync(join(tmp, `${String(i).padStart(3, '0')}.png`), buf(await grab(probe, +(from + step * i).toFixed(3)))); process.stdout.write(`  ${i + 1}/${n}\r`); }
    const f = join(outDir, `${name}-sheet.jpg`), rows = Math.ceil(n / cols);
    execSync(`ffmpeg -y -loglevel error -framerate 1 -i "${join(tmp, '%03d.png')}" -vf "scale=480:-1,drawtext=text='%{eif\\:n*${step.toFixed(4)}+${from}\\:d}s':x=8:y=8:fontsize=18:fontcolor=white:box=1:boxcolor=black@0.5,tile=${cols}x${rows}:padding=4:color=white" -frames:v 1 -q:v 3 "${f}"`);
    rmSync(tmp, { recursive: true, force: true }); console.log(`\n${f}`); await done();
  }
  await probe.close();

  // the MP4: each worker renders a contiguous run of frames into its own ffmpeg; chunks are joined losslessly
  const workers = +opt('workers', 4), crf = opt('crf', '17');
  const n = Math.round((to - from) * FPS), per = Math.ceil(n / workers);
  const tmp = join(outDir, `.chunks-${name}`); rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
  console.log(`${name}: ${n} frames @ ${FPS} fps, ${workers} workers`);
  const t1 = Date.now(); let count = 0;
  await Promise.all(Array.from({ length: workers }, async (_, w) => {
    const a = w * per, b = Math.min(n, a + per); if (a >= b) return;
    // a browser each: pages in one browser share its one GPU process, and SwiftShader then draws on one core
    const own = await chromium.launch({ args: CHROME_ARGS }), page = await openPage(own, page$, extra);
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
      '-c:v', 'libx264', '-preset', 'slow', '-threads', '2', '-crf', crf, '-pix_fmt', 'yuv420p', '-g', String(FPS * 2),
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', join(tmp, `${String(w).padStart(2, '0')}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
    const closed = new Promise(r => ff.on('close', r));
    for (let f = a; f < b; f++) {
      if (!ff.stdin.write(buf(await grab(page, from + f / FPS)))) await new Promise(r => ff.stdin.once('drain', r));
      if (++count % 24 === 0) { const s = (Date.now() - t1) / 1000; console.log(`  ${count}/${n}  eta ${Math.round(s / count * (n - count))} s`); }
    }
    ff.stdin.end(); await closed; await own.close();
  }));
  await browser.close();
  const list = join(tmp, 'list.txt');
  writeFileSync(list, Array.from({ length: workers }, (_, w) => join(tmp, `${String(w).padStart(2, '0')}.mp4`)).filter(existsSync).map(f => `file '${f}'`).join('\n'));
  const out = join(outDir, `${name}.mp4`), music = opt('audio');
  if (music) execSync(`ffmpeg -y -loglevel error -f concat -safe 0 -i "${list}" -i "${resolve(music)}" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -ar 48000 -t ${to - from} -movflags +faststart "${out}"`);
  else execSync(`ffmpeg -y -loglevel error -f concat -safe 0 -i "${list}" -c copy -movflags +faststart "${out}"`);
  rmSync(tmp, { recursive: true, force: true });
  console.log(`${out}  (${((Date.now() - t1) / 1000).toFixed(0)} s)`);
}
