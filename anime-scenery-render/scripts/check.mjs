// anime-scenery-render · check.mjs — the film page against the style's rules. Run from the project root:
//   node <skill>/scripts/check.mjs piece.html            (full size; --quick: half size, fewer samples)
// Fails (exit 1) on: a broken contract; a scene that is not built (too few strokes or solids); a camera that jumps;
// frames that differ for the same t (not a pure function of t); grass that does not move in the wind; a sizzle (pixels
// that flip and flip back between consecutive frames — aliased strokes); a frame that is not painted flat (gradients
// standing in for tones) or has lost the style's sky. Prints the numbers either way.
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { chromium, CHROME_ARGS, openPage } from './render.mjs';

const args = process.argv.slice(2);
const page$ = resolve(args.find(a => a.endsWith('.html')) || '');
if (!existsSync(page$)) { console.error('usage: check.mjs <piece.html> [--quick]'); process.exit(1); }
const quick = args.includes('--quick');
const fails = [], warns = [];
const fail = (k, m) => { fails.push(`${k}: ${m}`); console.log(`  ✗ ${k}: ${m}`); };
const warn = (k, m) => { warns.push(`${k}: ${m}`); console.log(`  ! ${k}: ${m}`); };
const pass = (k, m) => console.log(`  ✓ ${k}: ${m}`);

const browser = await chromium.launch({ args: CHROME_ARGS });
const page = await openPage(browser, page$, quick ? '&scale=.5&ss=1' : '');
const info = await page.evaluate(() => window.filmInfo());
console.log(`${page$}\n  ${info.duration} s · ${info.shots.length} shot(s) · ${info.size.join('×')} @ ${info.fps} fps`);

// ── contract
const c = await page.evaluate(() => ({ seek: typeof window.seek, dur: window.DURATION, fps: window.FPS, size: window.SIZE, view: typeof window.viewAt }));
if (c.seek !== 'function' || c.view !== 'function' || !(c.dur > 0)) fail('contract', 'seek / viewAt / DURATION missing');
else if (c.fps !== 24 || c.size.W !== 1920 || c.size.H !== 1080) fail('contract', `the style is 1920×1080 at 24 fps (got ${c.size.W}×${c.size.H} @ ${c.fps})`);
else pass('contract', 'seek(t), viewAt, 1920×1080 @ 24');
for (const s of info.shots) if (s.dur < 3 || s.dur > 30) warn('shot', `shot ${s.i} is ${s.dur} s (a held painted shot is 6–15 s; a cut 3 s at least)`);

// ── the sets
for (const [id, s] of Object.entries(info.scenes)) {
  const m = `${s.strokes} strokes, ${s.solids} solids, ${s.puffs} puffs, ${s.palettes} palettes`;
  if (s.strokes < 2000) fail(`scene ${id}`, `${m} — under 2000 painted strokes: the ground is not painted`);
  else if (s.solids < 6) warn(`scene ${id}`, `${m} — under 6 solids: is there a thing the place is about?`);
  else pass(`scene ${id}`, m);
  if (!s.puffs) warn(`scene ${id}`, 'no cumulus: the style\'s sky carries a cloud mass unless the brief says why not');
}

// ── the camera: a person on a slider or a tripod
{
  const n = Math.round(info.duration * info.fps), views = await page.evaluate(n => Array.from({ length: n }, (_, i) => window.viewAt(i / window.FPS)), n);
  let dMax = 0, aMax = 0, at = 0;
  for (let i = 1; i < views.length; i++) {
    const a = views[i - 1], b = views[i]; if (a.scene !== b.scene) continue;
    const d = Math.hypot(...a.pos.map((v, k) => v - b.pos[k]));
    const da = [a, b].map(v => { const x = v.look.map((q, k) => q - v.pos[k]), l = Math.hypot(...x); return x.map(q => q / l); });
    const ang = Math.acos(Math.min(1, da[0].reduce((s, q, k) => s + q * da[1][k], 0))) * 180 / Math.PI;
    if (d > dMax) { dMax = d; at = i; } aMax = Math.max(aMax, ang);
  }
  if (dMax > .05 || aMax > .35) fail('camera', `${dMax.toFixed(3)} m and ${aMax.toFixed(2)}° in one frame (limit .05 m, .35°) near frame ${at}`);
  else pass('camera', `≤ ${dMax.toFixed(3)} m and ≤ ${aMax.toFixed(2)}° a frame`);
}

// a frame read back in the page: its luminance (one byte a pixel, base64), a hash of every RGBA value, the top rows' rgb
const grab = t => page.evaluate(t => {
  window.seek(t); const src = document.querySelector('canvas');
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data, n = c.width * c.height, L = new Uint8Array(n);
  let h = 2166136261 >>> 0;
  for (let i = 0, j = 0; j < n; i += 4, j++) {
    L[j] = (.299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2] + .5) | 0;
    h = Math.imul(h ^ d[i] ^ (d[i + 1] << 8) ^ (d[i + 2] << 16), 16777619) >>> 0;
  }
  let r = 0, g = 0, b = 0, k = 0;
  for (let y = 0; y < c.height * .05; y++) for (let X = 0; X < c.width; X += 3) { const i = (y * c.width + X) * 4; if (d[i + 2] > d[i] + 30) { r += d[i]; g += d[i + 1]; b += d[i + 2]; k++; } }
  let s = ''; for (let i = 0; i < n; i += 8192) s += String.fromCharCode.apply(null, L.subarray(i, i + 8192));
  return { lum: btoa(s), hash: h, sky: k ? [r / k, g / k, b / k].map(Math.round) : null };
}, t).then(f => ({ ...f, lum: Buffer.from(f.lum, 'base64') }));
const { W, H } = await page.evaluate(() => { const c = document.querySelector('canvas'); return { W: c.width, H: c.height }; });

// ── determinism
{
  const t = +(info.duration * .37).toFixed(3), a = await grab(t); await grab(info.duration * .8); const b = await grab(t);
  let diff = 0; for (let i = 0; i < a.lum.length; i++) if (a.lum[i] !== b.lum[i]) diff++;
  if (diff || a.hash !== b.hash) fail('determinism', `two renders of t=${t} differ (${diff} pixels in luminance)`); else pass('determinism', `t=${t} renders the same twice`);
}

// ── wind, sizzle and flatness, on a few moments
{
  const moments = quick ? [.3, .7] : [.15, .45, .75];
  let alive = 0, sizzle = 0, flat = 0, step = 0, sky = null;   // sky: set from the first moment
  for (const m of moments) {
    const t0 = +(info.duration * m).toFixed(4);
    const g0 = await grab(t0), f0 = g0.lum, f1 = (await grab(t0 + 1 / info.fps)).lum, f2 = (await grab(t0 + 2 / info.fps)).lum, f24 = (await grab(Math.min(info.duration - .01, t0 + 1))).lum;
    let back = 0, moved = 0, s1 = 0, fl = 0, n = 0;
    for (let y = 1; y < H - 1; y += 2) for (let x = 1; x < W - 1; x += 2) {
      const i = y * W + x, l0 = f0[i], l1 = f1[i], l2 = f2[i];
      if (Math.abs(l1 - l0) > 40 && Math.abs(l1 - l2) > 40 && Math.abs(l2 - l0) < 12) back++;
      s1 += Math.abs(l1 - l0); moved += Math.abs(f24[i] - l0); n++;
      const nb = [i - 1, i + 1, i - W, i + W].map(j => Math.abs(f0[j] - l0));
      if (Math.max(...nb) <= 2) fl++;
    }
    sizzle = Math.max(sizzle, back / n); alive += moved / n / moments.length; step = Math.max(step, s1 / n); flat += fl / n / moments.length;
    if (sky === null) sky = g0.sky;   // the top rows: the style's sky is a saturated blue
  }
  if (alive < .8) fail('wind', `a second apart the frame changes by ${alive.toFixed(2)} levels on average: nothing moves (the grass breathes in every frame)`);
  else pass('wind', `${alive.toFixed(2)} levels change over a second`);
  if (step > 6) warn('flicker', `${step.toFixed(2)} levels change between consecutive frames (the wind is too fast or something strobes)`);
  if (sizzle > .004) fail('sizzle', `${(sizzle * 100).toFixed(2)} % of pixels flip and flip back between frames (≤ 0.40 %): aliased strokes — render with ss 2, thicken, or slow the flutter`);
  else pass('sizzle', `${(sizzle * 100).toFixed(2)} % of pixels flip and back (≤ 0.40 %)`);
  if (flat < .22) fail('painted', `only ${(flat * 100).toFixed(0)} % of the frame is flat paint (≥ 22 %): gradients or noise are standing in for tones`);
  else pass('painted', `${(flat * 100).toFixed(0)} % of the frame is flat paint`);
  if (!sky) warn('sky', 'no blue at the top of the frame — fine for a brief that says so, otherwise the style\'s deep sky is missing');
  else pass('sky', `top of frame rgb(${sky.join(', ')})`);
}

await browser.close();
console.log(fails.length ? `\n${fails.length} check(s) failed` : `\nall checks passed${warns.length ? ` (${warns.length} warning${warns.length > 1 ? 's' : ''})` : ''}`);
process.exit(fails.length ? 1 : 0);
