// flash-step-arena · render.mjs — stills, a contact sheet, or an MP4 (with its sound) of the game playing itself.
// The bot plays (?demo=1) from a seed; every frame is the game stepped by exactly 1/30 s, so a render is the same
// game every time. Run from the project root (the folder that holds the page and its lib/):
//   node <skill>/scripts/render.mjs index.html --stills 6,14,22      → out/<name>-6.png …   (look at these a lot)
//   node <skill>/scripts/render.mjs index.html --sheet 12             → out/<name>-sheet.jpg (12 moments, 4 × 3)
//   node <skill>/scripts/render.mjs index.html --frames 20 --at 14    → out/<name>-f/0001.png … (consecutive frames, judge motion)
//   node <skill>/scripts/render.mjs index.html                        → out/<name>.mp4 (1920×1080, 60 s, H.264 + AAC)
//   node <skill>/scripts/render.mjs index.html --resound out/<name>.mp4  → the same game's sound again, swapped into that MP4
//                                                                        (after tuning lib/audio.js; same --seed / --from / --seconds)
// Options: --seconds 60 · --from 0 · --seed 7 · --w 1920 --h 1080 · --q high|med|low · --crf 18 · --silent · --out out/
// Software WebGL here: ~0.3 s a 720p frame, ~0.7 s at 1080p — run the MP4 in the background.
import { spawn, execSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join, resolve, basename } from 'node:path';
import { serve, browser, open, urlOf } from './_page.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const page$ = args.find(a => a.endsWith('.html'));
if (!page$ || !existsSync(page$)) { console.error('usage: render.mjs <game.html> [--stills 6,14] [--sheet 12] [--frames 20 --at 14] [--seconds 60]'); process.exit(1); }
const name = opt('name', basename(page$) === 'index.html' ? basename(resolve(page$, '..')) : basename(page$).replace(/\.html$/, ''));
const outDir = resolve(opt('out', 'out')); mkdirSync(outDir, { recursive: true });
const W = +opt('w', 1920), H = +opt('h', 1080), seed = +opt('seed', 7), q = opt('q', 'high');
const FPS = 30, from = +opt('from', 0), seconds = +opt('seconds', 60);

const srv = await serve(), b = await browser();
const { page } = await open(b, urlOf(srv.origin, page$, `demo=1&render=1&w=${W}&h=${H}&q=${q}&seed=${seed}&dur=${seconds}`), { w: W, h: H });
const shot = () => page.screenshot({ type: 'png' });
const t = () => page.evaluate(() => window.game.G.t);
// the game's state never depends on what was drawn, so jumping ahead is exact; the smoke and fire are drawn state,
// so every jump draws its last 2 s (the fluid's memory) before the frame that is kept
async function goTo(sec) {
  const now = await t(); if (sec < now - 1e-6) throw new Error(`cannot go back to ${sec} s (at ${now.toFixed(2)})`);
  const warm = Math.min(2, sec - now), jump = sec - warm - now;
  if (jump > 1e-6) await page.evaluate(s => window.game.sim(s), jump);
  const n = Math.round(warm * FPS); if (n > 0) await page.evaluate(n => window.game.step(n), n);
}

const stills = opt('stills'), sheet = opt('sheet'), frames = opt('frames'), resound = opt('resound');
if (resound) {
  // the sound log fills as the game ticks, drawn or not: tick to the end, render the log, swap the track
  await goTo(from); const t0g = await t(); await page.evaluate(s => window.game.sim(s), seconds);
  const A = await page.evaluate(([a, s]) => window.game.audio(a, s), [t0g, seconds]);
  const wav = join(outDir, `.${name}.wav`), tmp = resolve(resound).replace(/\.mp4$/, '.tmp.mp4');
  writeFileSync(wav, Buffer.from(A.b64, 'base64'));
  execSync(`ffmpeg -y -loglevel error -i "${resolve(resound)}" -i "${wav}" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart "${tmp}"`);
  execSync(`mv "${tmp}" "${resolve(resound)}"`); rmSync(wav, { force: true });
  console.log(`${resolve(resound)}  (sound: ${A.events} events, peak ${A.peak.toFixed(2)})`);
} else if (stills) {
  for (const s of stills.split(',').map(Number).sort((a, c) => a - c)) {
    const t0 = Date.now(); await goTo(s); const f = join(outDir, `${name}-${s}.png`); writeFileSync(f, await shot());
    console.log(`${f}  (${Date.now() - t0} ms)`);
  }
} else if (sheet) {
  const n = +sheet, cols = n <= 6 ? 3 : 4, rows = Math.ceil(n / cols), tmp = join(outDir, `.sheet-${name}`);
  rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp);
  const times = Array.from({ length: n }, (_, i) => +(from + 2 + (seconds - 2.5) * i / Math.max(1, n - 1)).toFixed(2));
  for (const [i, s] of times.entries()) { await goTo(s); writeFileSync(join(tmp, `${String(i).padStart(3, '0')}.png`), await shot()); process.stdout.write(`  ${i + 1}/${n} t=${s}\r`); }
  const f = join(outDir, `${name}-sheet.jpg`);
  const labels = times.map((s, i) => `[${i}:v]scale=640:-1,drawtext=text='${s}s':x=12:y=10:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.45[v${i}]`).join(';');
  const inputs = times.map((_, i) => `-i "${join(tmp, String(i).padStart(3, '0') + '.png')}"`).join(' ');
  const layout = times.map((_, i) => `${(i % cols) * 640}_${Math.floor(i / cols) * Math.round(640 * H / W)}`).join('|');
  execSync(`ffmpeg -y -loglevel error ${inputs} -filter_complex "${labels};${times.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${n}:layout=${layout}:fill=white" -frames:v 1 -q:v 3 "${f}"`);
  rmSync(tmp, { recursive: true, force: true }); console.log(`\n${f}`);
} else if (frames) {
  const n = +frames, at = +opt('at', 10), dir = join(outDir, `${name}-f`); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  await goTo(at);
  for (let i = 0; i < n; i++) { if (i) await page.evaluate(() => window.game.step(1)); writeFileSync(join(dir, `${String(i + 1).padStart(4, '0')}.png`), await shot()); }
  console.log(`${dir}/0001.png … ${String(n).padStart(4, '0')}.png  (${n} frames from ${at} s)`);
} else {
  // the MP4: frames piped into ffmpeg as they are drawn, then the sound the game logged, rendered offline and muxed
  const n = Math.round(seconds * FPS), crf = opt('crf', '18'), silent = args.includes('--silent');
  const video = join(outDir, `.${name}-video.mp4`), wav = join(outDir, `.${name}.wav`), mp4 = join(outDir, `${name}.mp4`);
  await goTo(from);
  const t0g = await t();
  console.log(`${name}: ${n} frames @ ${FPS} fps, ${W}×${H}, seed ${seed}, from ${from} s`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', crf, '-pix_fmt', 'yuv420p', '-g', String(FPS * 2), '-movflags', '+faststart', video], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, no) => ff.on('close', c => c ? no(new Error('ffmpeg ' + c)) : ok()));
  const tStart = Date.now();
  for (let i = 0; i < n; i++) {
    if (i) await page.evaluate(() => window.game.step(1));
    const png = await shot(); if (!ff.stdin.write(png)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 30 === 29) { const el = (Date.now() - tStart) / 1000; process.stdout.write(`  ${i + 1}/${n}  ${(el / (i + 1)).toFixed(2)} s/frame, ~${Math.round(el / (i + 1) * (n - i - 1))} s left\r`); }
  }
  ff.stdin.end(); await done;
  if (silent) { rmSync(mp4, { force: true }); execSync(`mv "${video}" "${mp4}"`); }
  else {
    const A = await page.evaluate(([a, s]) => window.game.audio(a, s), [t0g, seconds]);
    writeFileSync(wav, Buffer.from(A.b64, 'base64'));
    console.log(`\n  sound: ${A.events} events, peak ${A.peak.toFixed(2)}`);
    execSync(`ffmpeg -y -loglevel error -i "${video}" -i "${wav}" -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart "${mp4}"`);
    rmSync(video, { force: true }); rmSync(wav, { force: true });
  }
  console.log(`${mp4}  (${((Date.now() - tStart) / 60000).toFixed(1)} min)`);
}
await b.close(); srv.close();
