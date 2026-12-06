// anime-music-video · check.mjs — proves a film page before you render it. Prints `ok` lines, or what failed.
//   node <skill>/scripts/check.mjs film.html [--step .25] [--scale .25] [--fps 24]
// 1. loads with no page errors, console errors or failed requests
// 2. every shot draws without throwing, at every sampled t (a broken shot otherwise shows up as a black frame in the MP4)
// 3. deterministic: the same t gives the same pixels, also after seeking elsewhere (no state between frames)
// 4. no frame is blank (one flat colour) except inside the opening fade-in / closing fade-out
// 5. every rule (F.check(...)) holds at every sampled t
// 6. bodies (every frame): no joint past its limit (knee/elbow bend, backward knee, hyperextended elbow, neck, waist,
//    spine); planted feet never slide (a foot on the ground moves < 4 cm over its whole contact); no root teleports (> 14.4 m/s);
//    every body on screen for a second breathes; every fast strike (wrist > 4.5 m/s relative to the pelvis) has an
//    anticipation — the hand moved the other way in the 0.6 s before it
// 7. the song renders in Node from the film's song.js with the page's picture events: no NaN, peak ≤ 1, not silent
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { join, resolve, dirname } from 'node:path';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const page$ = resolve(args.find(a => a.endsWith('.html')) || '');
if (!existsSync(page$)) { console.error('usage: check.mjs <film.html> [--step .25]'); process.exit(1); }
const step = +opt('step', .25), scale = opt('scale', '.25');

const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = [];
page.on('pageerror', e => errors.push('page error: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console error: ' + m.text().slice(0, 300)); });
page.on('requestfailed', r => errors.push('failed to load: ' + r.url()));
await page.goto(pathToFileURL(page$).href + `?render=1&scale=${scale}`, { waitUntil: 'commit', timeout: 0 });
for (const t0 = Date.now(); !(await page.evaluate(() => window.__ready === true));) {
  if (errors.length || Date.now() - t0 > 120000) { console.error(errors.join('\n') || 'never ready'); process.exit(1); }
  await new Promise(r => setTimeout(r, 100));
}
let bad = 0;
const fail = m => { bad++; console.log('FAIL ' + m); };
const pix = t => page.evaluate(t => { window.seek(t); const c = document.querySelector('canvas'); return Array.from(c.getContext('2d').getImageData(0, 0, c.width, c.height).data); }, t);
const diff = (a, b) => { let n = 0, mx = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); if (d > 2) n++; if (d > mx) mx = d; } return { n, mx }; };

if (errors.length) fail('loading: ' + errors.join(' | ')); else console.log('ok   loads with no errors');
const DUR = await page.evaluate(() => window.DURATION), fades = await page.evaluate(() => [window.film.fadeIn || 0, window.film.fadeOut || 0]);
const shots = await page.evaluate(() => window.film.shots.map(s => ({ name: s.name, start: s.start, dur: s.dur })));
console.log(`     ${shots.length} shots, ${DUR} s: ` + shots.map(s => `${s.name} ${s.dur}`).join(' · '));

// draws, blank frames, rules
const thrown = new Map(), blank = [], broken = new Map();
for (let t = 0; t < DUR; t += step) {
  const r = await page.evaluate(t => {
    try { window.seek(t); } catch (e) { return { err: e.message }; }
    const c = document.querySelector('canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let mn = 255, mx = 0; for (let i = 0; i < d.length; i += 4 * 97) { const v = d[i] + d[i + 1] + d[i + 2]; mn = Math.min(mn, v); mx = Math.max(mx, v); }
    return { range: mx - mn, rules: window.runChecks(t), shot: window.shotAt(t).name };
  }, +t.toFixed(3));
  if (r.err) { if (!thrown.has(r.err)) thrown.set(r.err, +t.toFixed(2)); continue; }
  if (r.range < 12 && t > fades[0] && t < DUR - fades[1]) blank.push(`${t.toFixed(2)} (${r.shot})`);
  for (const n of r.rules) if (!broken.has(n)) broken.set(n, +t.toFixed(2));
}
if (thrown.size) for (const [m, t] of thrown) fail(`a shot throws at t=${t}: ${m}`); else console.log(`ok   every shot draws (every ${step} s)`);
if (blank.length) fail(`blank frames at t = ${blank.slice(0, 6).join(', ')}${blank.length > 6 ? ' …' : ''}`); else console.log('ok   no blank frames outside the fades');
if (broken.size) for (const [n, t] of broken) fail(`rule "${n}" first broken at t=${t}`); else console.log(`ok   every rule holds`);

// determinism
const ts = [DUR * .13, DUR * .41, DUR * .66, DUR * .88].map(t => +t.toFixed(2)), first = [];
for (const t of ts) first.push(await pix(t));
let det = true;
for (let i = ts.length - 1; i >= 0; i--) { const d = diff(first[i], await pix(ts[i])); if (d.n) { det = false; fail(`t=${ts[i]} renders differently the second time (${d.n} values differ, max ${d.mx}) — Math.random, Date or state between frames?`); } }
if (det) console.log(`ok   deterministic at t = ${ts.join(', ')}`);

// bodies, frame by frame
const fps = +opt('fps', 24), frames = Math.round(DUR * fps), tracks = new Map(), limits = new Map();
const tb = Date.now();
for (let f = 0; f < frames; f++) {
  if (f && f % (fps * 6) === 0 && process.stderr.isTTY !== undefined) process.stderr.write(`     bodies: ${(f / fps).toFixed(0)} s of ${DUR} s (${((Date.now() - tb) / 1000).toFixed(0)} s)\r`);
  const t = f / fps, r = await page.evaluate(t => ({ shot: window.shotAt(t).name, bodies: window.bodiesAt(t).map(b => ({ name: b.name, j: b.joints, limits: b.limits })) }), t);
  for (const b of r.bodies) {
    for (const l of b.limits) if (!limits.has(`${b.name}: ${l}`)) limits.set(`${b.name}: ${l}`, `${t.toFixed(2)} (${r.shot})`);
    const k = r.shot + '|' + b.name; if (!tracks.has(k)) tracks.set(k, []); tracks.get(k).push({ f, t, j: b.j });
  }
}
if (limits.size) for (const [l, at] of limits) fail(`joint limit — ${l} at t=${at}`); else console.log('ok   every joint within its limits (every frame)');
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = v => Math.hypot(...v), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
let slides = 0, tele = 0, still = 0, antic = 0;
for (const [k, T] of tracks) {
  const [shot, name] = k.split('|');
  // runs of consecutive frames (a body drawn twice in one frame — a dissolve — keeps the first)
  const run = T.filter((p, i) => i === 0 || p.f !== T[i - 1].f);
  const ground = Math.min(...run.map(p => Math.min(p.j.ankleL[1], p.j.ankleR[1])));
  for (const s of ['L', 'R']) {
    let slide = 0, from = null;
    for (let i = 1; i < run.length; i++) {
      const a = run[i - 1], b = run[i], A = a.j['ankle' + s], Bq = b.j['ankle' + s], other = b.j['ankle' + (s === 'L' ? 'R' : 'L')];
      const down = A[1] - ground < .035 && Bq[1] - ground < .035 && b.f === a.f + 1 && Bq[1] <= other[1] + .06;
      if (down) { slide += Math.hypot(Bq[0] - A[0], Bq[2] - A[2]); from = from ?? a.t; }
      else { if (slide > .04) { slides++; fail(`${name}'s ${s === 'L' ? 'left' : 'right'} foot slides ${(slide * 100).toFixed(0)} cm while planted, t=${from.toFixed(2)}–${a.t.toFixed(2)} (${shot}) — step it or pin it`); } slide = 0; from = null; }
    }
    if (slide > .04) { slides++; fail(`${name}'s ${s === 'L' ? 'left' : 'right'} foot slides ${(slide * 100).toFixed(0)} cm while planted from t=${from.toFixed(2)} (${shot})`); }
  }
  for (let i = 1; i < run.length; i++) if (run[i].f === run[i - 1].f + 1 && len(sub(run[i].j.pelvis, run[i - 1].j.pelvis)) > 14.4 / fps) { tele++; fail(`${name} teleports ${len(sub(run[i].j.pelvis, run[i - 1].j.pelvis)).toFixed(2)} m at t=${run[i].t.toFixed(2)} (${shot})`); break; }
  if (run.length >= fps) { let m = 0; for (const p of run) m = Math.max(m, Math.abs(len(sub(p.j.neck, p.j.pelvis)) - len(sub(run[0].j.neck, run[0].j.pelvis))), len(sub(sub(p.j.chest, p.j.pelvis), sub(run[0].j.chest, run[0].j.pelvis)))); if (m < .001) { still++; fail(`${name} does not breathe in ${shot} (a frozen body)`); } }
  // strikes need an anticipation
  for (const s of ['L', 'R']) {
    const rel = run.map(p => sub(p.j['wrist' + s], p.j.pelvis)), v = rel.map((q, i) => i && run[i].f === run[i - 1].f + 1 ? sub(q, rel[i - 1]).map(x => x * fps) : [0, 0, 0]);
    for (let i = 2; i < v.length - 1; i++) {
      const sp = len(v[i]); if (sp < 4.5 || sp < len(v[i - 1]) || sp < len(v[i + 1])) continue;
      if (run[i].t - run[0].t < .2) continue;   // a strike in the first frames of a shot: its anticipation is in the shot before
      const d = v[i].map(x => x / sp); let ok = false;
      for (let j = Math.max(1, i - Math.round(.6 * fps)); j < i - 1; j++) if (dot(v[j], d) < -.3) { ok = true; break; }
      if (!ok) { antic++; fail(`${name}'s ${s === 'L' ? 'left' : 'right'} hand strikes at ${sp.toFixed(1)} m/s at t=${run[i].t.toFixed(2)} (${shot}) with no anticipation before it`); }
    }
  }
}
if (!slides) console.log('ok   planted feet never slide'); if (!tele) console.log('ok   no body teleports'); if (!still) console.log('ok   every body breathes'); if (!antic) console.log('ok   every strike has an anticipation');
console.log(`     ${tracks.size} body tracks over ${frames} frames`);

// the song, rendered in Node like render.mjs does
const songFile = join(dirname(page$), 'song.js');
if (!existsSync(songFile)) console.log('     no song.js next to the page (a silent film)');
else {
  const { SONG } = await import(pathToFileURL(songFile).href), EVENTS = await page.evaluate(() => window.EVENTS);
  const o = await SONG.render({ events: EVENTS, sr: 22050, dur: DUR }); let peak = 0, nan = 0, rms = 0;
  for (const ch of o) for (let i = 0; i < ch.length; i++) { const x = ch[i]; if (!Number.isFinite(x)) nan++; else { peak = Math.max(peak, Math.abs(x)); rms += x * x; } }
  rms = Math.sqrt(rms / (o[0].length * 2));
  if (nan || peak > 1.001 || rms < .01) fail(`song: peak ${peak.toFixed(3)}, rms ${rms.toFixed(4)}, ${nan} NaN`); else console.log(`ok   song renders (peak ${peak.toFixed(2)}, rms ${rms.toFixed(3)}, ${SONG.lines.length} lyric lines, ${EVENTS.length} picture events)`);
}

if (errors.length && !bad) fail('errors during the run: ' + errors.join(' | '));
await browser.close();
console.log(bad ? `${bad} problem(s)` : 'ok');
process.exit(bad ? 1 : 0);
