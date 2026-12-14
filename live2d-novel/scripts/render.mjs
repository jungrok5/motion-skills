#!/usr/bin/env node
// Render a novel page frame by frame (every frame is seek(t); physics re-runs from 0 when needed):
//   node live2d-novel/scripts/render.mjs <page-dir> --stills 4,12.5     -> out/<name>-4.00.png …   (look at these a lot)
//   node live2d-novel/scripts/render.mjs <page-dir> --sheet 16          -> out/<name>-sheet.jpg (16 moments, 4 × 4)
//   node live2d-novel/scripts/render.mjs <page-dir> --frames 10.0 0.5   -> out/<name>-run.jpg (consecutive frames of 0.5 s)
//   node live2d-novel/scripts/render.mjs <page-dir> --cut               -> the timeline (shot list to show before a full render)
//   node live2d-novel/scripts/render.mjs <page-dir>                     -> out/<name>.mp4 (1920×1080 H.264, silent)
// Options: --fps 30 · --from / --to (seconds) · --workers 3 · --scale .5 (preview) · --q "letter=read" · --crf 18 · --out out/
// <page-dir> is an assembled folder (scripts/assemble.mjs) with index.html + story.js.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium, GL_ARGS } from './pw.mjs';
import { serve } from './serve.mjs';

const args = process.argv.slice(2);
const dir = path.resolve(args.find(a => !a.startsWith('--') && fs.existsSync(path.join(a, 'index.html'))) || '');
if (!fs.existsSync(path.join(dir, 'index.html'))) { console.error('usage: render.mjs <page-dir> [--stills 2,7] [--sheet 16] [--frames t dur] [--workers 3]'); process.exit(1); }
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const name = opt('name', path.basename(dir) === 'page' ? path.basename(path.dirname(path.dirname(dir))) : path.basename(dir));   // build/page → the example's name
const outDir = path.resolve(opt('out', 'out')); fs.mkdirSync(outDir, { recursive: true });
const scale = +opt('scale', 1), extra = opt('q', '');
const W = Math.round(1920 * scale), H = Math.round(1080 * scale);

const srv = await serve({ '/': dir });
const url = `${srv.url}/index.html?render=1&scale=${scale}${extra ? '&' + extra : ''}`;
const browser = await chromium.launch({ args: GL_ARGS });
async function open() {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: scale });
  let failed = null;
  page.on('pageerror', e => { failed ||= e; console.error('page error:', e.message); });
  page.on('console', m => { if (m.type() === 'error' && !/GPU stall|GL Driver/.test(m.text())) console.error('console:', m.text().slice(0, 300)); });
  page.on('requestfailed', r => console.error('404/failed:', r.url()));
  await page.goto(url);
  await page.waitForFunction(() => window.__ready === true || window.__failed, null, { timeout: 240000 });
  if (failed) throw failed;
  return page;
}
const shot = async (page, t, file, type = 'png') => {
  await page.evaluate(t => window.seek(t), t);
  await page.screenshot({ path: file, type, ...(type === 'jpeg' ? { quality: 95 } : {}), clip: { x: 0, y: 0, width: 1920, height: 1080 } });
};
const ff = (a) => new Promise((res, rej) => { const p = spawn('ffmpeg', a, { stdio: ['ignore', 'ignore', 'inherit'] }); p.on('exit', c => c ? rej(new Error('ffmpeg ' + c)) : res()); });

const page0 = await open();
const DUR = await page0.evaluate(() => window.DURATION), FPS = +opt('fps', await page0.evaluate(() => window.FPS || 30));
console.log(`${name}: ${DUR.toFixed(1)} s at ${FPS} fps (${Math.ceil(DUR * FPS)} frames)`);

if (args.includes('--cut')) {
  const rows = await page0.evaluate(() => window.novel.steps.filter(s => !['cue'].includes(s.kind)).map(s => ({ t0: s.t0, t1: s.t1, kind: s.kind, who: s.who || s.name || s.bg || '', text: s.text || s.title || s.prompt || s.variant || '' })));
  for (const r of rows) console.log(`${r.t0.toFixed(1).padStart(6)}–${(r.t1 ?? r.t0).toFixed(1).padEnd(6)} ${r.kind.padEnd(8)} ${String(r.who).padEnd(7)} ${String(r.text).slice(0, 90)}`);
  const n = Math.ceil(DUR * FPS);
  console.log(`\n${DUR.toFixed(1)} s · ${n} frames · roughly ${(n * 0.45 / 3 / 60).toFixed(0)}–${(n * 0.9 / 3 / 60).toFixed(0)} min with 3 workers on a software GL (seconds per frame vary by machine)`);
} else if (opt('stills')) {
  for (const t of opt('stills').split(',').map(Number)) { const f = path.join(outDir, `${name}-${t.toFixed(2)}.png`); await shot(page0, t, f); console.log(f); }
} else if (opt('sheet') || opt('frames')) {
  const tmp = fs.mkdtempSync(path.join(outDir, '.sheet-'));
  let ts, cols, label;
  if (opt('sheet')) { const n = +opt('sheet'), a = +opt('from', 0.5), b = +opt('to', DUR - 0.5); ts = Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1)); cols = n <= 9 ? 3 : 4; label = 'sheet'; }
  else { const i = args.indexOf('--frames'), t0 = +args[i + 1], d = +(args[i + 2] || 0.5); const n = Math.round(d * FPS); ts = Array.from({ length: n }, (_, k) => t0 + k / FPS); cols = Math.min(5, n); label = 'run'; }
  for (const [i, t] of ts.entries()) await shot(page0, t, path.join(tmp, `${String(i).padStart(3, '0')}.jpg`), 'jpeg');
  const rows = Math.ceil(ts.length / cols), out = path.join(outDir, `${name}-${label}.jpg`);
  await ff(['-y', '-loglevel', 'error', '-framerate', '1', '-i', path.join(tmp, '%03d.jpg'), '-vf', `scale=640:-1,drawtext=text='%{eif\\:n*0+0\\:d}':x=0:y=0:fontsize=1:fontcolor=black@0,tile=${cols}x${rows}:padding=4`, '-frames:v', '1', '-q:v', '3', out]).catch(async () => {
    await ff(['-y', '-loglevel', 'error', '-framerate', '1', '-i', path.join(tmp, '%03d.jpg'), '-vf', `scale=640:-1,tile=${cols}x${rows}:padding=4`, '-frames:v', '1', '-q:v', '3', out]);
  });
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(out, ts.map(t => t.toFixed(2)).join(' '));
} else {
  const from = +opt('from', 0), to = +opt('to', DUR), N = Math.ceil((to - from) * FPS), workers = Math.max(1, +opt('workers', 3));
  const tmp = path.join(outDir, `.frames-${name}`); fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  const per = Math.ceil(N / workers), t0 = Date.now(); let done = 0;
  await Promise.all(Array.from({ length: workers }, async (_, w) => {
    const page = w === 0 ? page0 : await open();
    for (let i = w * per; i < Math.min(N, (w + 1) * per); i++) {
      await shot(page, from + i / FPS, path.join(tmp, `${String(i).padStart(6, '0')}.jpg`), 'jpeg');
      if (++done % 60 === 0) { const r = (Date.now() - t0) / done; process.stdout.write(`\r${done}/${N} frames · ${(r / 1000).toFixed(2)} s/frame · ${((N - done) * r / 60000).toFixed(1)} min left   `); }
    }
  }));
  const out = path.join(outDir, `${name}.mp4`);
  await ff(['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(tmp, '%06d.jpg'), '-c:v', 'libx264', '-preset', 'slow', '-crf', opt('crf', '18'),
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-vf', `scale=${W}:${H}:flags=lanczos`, out]);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`\n${out}  (${((Date.now() - t0) / 60000).toFixed(1)} min)`);
}
await browser.close(); srv.close();
