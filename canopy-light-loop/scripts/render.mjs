// canopy-light-loop · render.mjs — the MP4 (silent), stills, contact sheets, the seam, the cast sheet, the wood sheet.
// Every frame is seek(t), so workers split the film. Run from the project's parent:
//   node <skill>/scripts/render.mjs my-film                     → out/my-film.mp4 (the film's size, H.264, silent, one loop)
//   node <skill>/scripts/render.mjs my-film --stills 2,7.5,13   → out/my-film-2.png …
//   node <skill>/scripts/render.mjs my-film --sheet 12          → out/my-film-sheet.jpg (labels = seconds)
//   node <skill>/scripts/render.mjs my-film --seam              → out/my-film-seam.jpg (the last 3 frames, then the first 3)
//   node <skill>/scripts/render.mjs my-film --cast              → out/my-film-cast.jpg (the bird: 4 views × 3 poses)
//   node <skill>/scripts/render.mjs my-film --wood              → out/my-film-wood.jpg (the stretch from the side and from above)
// Options: --scale .5 (preview) · --ss 1.5 (supersampling) · --workers 3 · --fps 30 · --crf 17 · --loops 3 · --out out/
import { spawn, execSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { opt, flag, pagePath, filmName, launch, open, grab, buf } from './_lib.mjs';

const file = pagePath('usage: render.mjs <film folder | index.html> [--stills 2,5] [--sheet 12] [--seam] [--cast] [--wood]');
const name = opt('name', filmName(file)), outDir = resolve(opt('out', 'out')); mkdirSync(outDir, { recursive: true });
const scale = opt('scale', ''), ss = opt('ss', '');
const browser = await launch();
const done = async () => { await browser.close(); process.exit(0); };
const fmt = x => +(+x).toFixed(3);

if (flag('cast') || flag('wood')) {
  const shots = flag('cast') ? [['cast', '&cast=1']] : [['side', '&sheet=side'], ['top', '&sheet=top']];
  const files = [];
  for (const [k, q] of shots) { const { page } = await open(browser, file, { scale: scale || .6, extra: q }); const f = join(outDir, `.${name}-${k}.jpg`); writeFileSync(f, buf(await grab(page, null, 'image/jpeg', .9))); files.push(f); await page.close(); }
  const out = join(outDir, `${name}-${flag('cast') ? 'cast' : 'wood'}.jpg`);
  if (files.length === 1) execSync(`mv "${files[0]}" "${out}"`); else { execSync(`ffmpeg -y -loglevel error ${files.map(f => `-i "${f}"`).join(' ')} -filter_complex hstack=inputs=${files.length} -q:v 3 "${out}"`); files.forEach(f => rmSync(f)); }
  console.log(out); await done();
}

const { page: probe } = await open(browser, file, { scale, ss });
const DUR = await probe.evaluate(() => window.DURATION), FPS = +opt('fps', await probe.evaluate(() => window.FPS || 30));
if (opt('stills')) {
  for (const s of opt('stills').split(',').map(Number)) { const f = join(outDir, `${name}-${s}.png`); writeFileSync(f, buf(await grab(probe, s))); console.log(f); }
  await done();
}
async function sheet(ts, label, cols, f) {
  const tmp = join(outDir, `.sheet-${name}`); rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp);
  for (let i = 0; i < ts.length; i++) writeFileSync(join(tmp, `${String(i).padStart(3, '0')}.jpg`), buf(await grab(probe, ts[i], 'image/jpeg', .9)));
  const parts = ts.map((t, i) => `[${i}:v]scale=360:-1,drawtext=text='${label(t, i).replace(/:/g, '\\:')}':x=8:y=8:fontsize=18:fontcolor=white:box=1:boxcolor=black@0.55[v${i}]`).join(';');
  const inputs = ts.map((_, i) => `-i "${join(tmp, String(i).padStart(3, '0') + '.jpg')}"`).join(' ');
  const lay = ts.map((_, i) => `${(i % cols) ? Array.from({ length: i % cols }, () => 'w0').join('+') : '0'}_${Math.floor(i / cols) ? Array.from({ length: Math.floor(i / cols) }, () => 'h0').join('+') : '0'}`).join('|');
  execSync(`ffmpeg -y -loglevel error ${inputs} -filter_complex "${parts};${ts.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${ts.length}:layout=${lay}:fill=black" -frames:v 1 -q:v 3 "${f}"`);
  rmSync(tmp, { recursive: true, force: true }); console.log(f);
}
if (opt('sheet')) {
  const n = +opt('sheet'), ts = Array.from({ length: n }, (_, i) => fmt(DUR * i / n));
  await sheet(ts, t => `${t.toFixed(1)} s`, n <= 6 ? n : Math.ceil(n / 2), join(outDir, `${name}-sheet.jpg`)); await done();
}
if (flag('seam')) {
  const ts = [-3, -2, -1, 0, 1, 2].map(k => fmt(((k * 1 / FPS) + DUR) % DUR));
  await sheet(ts, (t, i) => `${i < 3 ? 'end ' : 'start '}${i - 3 >= 0 ? '+' : ''}${i - 3}f`, 6, join(outDir, `${name}-seam.jpg`)); await done();
}
await probe.close();
const workers = +opt('workers', 3), crf = opt('crf', '17'), n = Math.round(DUR * FPS), per = Math.ceil(n / workers);
const tmp = join(outDir, `.chunks-${name}`); rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
console.log(`${name}: ${n} frames @ ${FPS} fps, ${workers} workers`);
const t0 = Date.now(); let count = 0;
await Promise.all(Array.from({ length: workers }, async (_, w) => {
  const a = w * per, b = Math.min(n, a + per); if (a >= b) return;
  const { page } = await open(browser, file, { scale, ss });
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-threads', '2', '-crf', crf, '-pix_fmt', 'yuv420p', '-g', String(FPS * 2),
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', join(tmp, `${String(w).padStart(2, '0')}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
  const closed = new Promise(r => ff.on('close', r));
  for (let f = a; f < b; f++) {
    if (!ff.stdin.write(buf(await grab(page, f / FPS, 'image/jpeg', .95)))) await new Promise(r => ff.stdin.once('drain', r));
    if (++count % 30 === 0) { const s = (Date.now() - t0) / 1000; console.log(`  ${count}/${n}  eta ${Math.round(s / count * (n - count))} s`); }
  }
  ff.stdin.end(); await closed; await page.close();
}));
await browser.close();
const list = join(tmp, 'list.txt'), loops = +opt('loops', 1);
const chunks = Array.from({ length: workers }, (_, w) => join(tmp, `${String(w).padStart(2, '0')}.mp4`)).filter(existsSync);
writeFileSync(list, Array.from({ length: loops }, () => chunks.map(f => `file '${f}'`).join('\n')).join('\n'));
const out = join(outDir, `${name}.mp4`);
execSync(`ffmpeg -y -loglevel error -f concat -safe 0 -i "${list}" -c copy -movflags +faststart "${out}"`);
rmSync(tmp, { recursive: true, force: true });
console.log(`${out}  (${loops} loop${loops > 1 ? 's' : ''}, ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
