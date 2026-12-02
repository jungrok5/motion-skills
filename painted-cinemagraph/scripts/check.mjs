// painted-cinemagraph · check.mjs — the gates. Run from the project's parent:
//   node <skill>/scripts/check.mjs my-film            (ends "all checks passed", or exits 1 with what failed)
// Options: --no-brief (skip the brief row while you are still designing)
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { flag, pagePath, launch, open, grab, measureInPage, diff } from './_lib.mjs';

const file = pagePath('usage: check.mjs <film folder | index.html> [--no-brief]');
const dir = dirname(file), skill = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
const row = (name, ok, msg) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name.padEnd(13)} ${msg}`); };
const f2 = v => (+v).toFixed(2), f3 = v => (+v).toFixed(3), pc = v => Math.round(v * 1000) / 10 + ' %';

// ── static: the film's source ──
const src = existsSync(join(dir, 'film.js')) ? readFileSync(join(dir, 'film.js'), 'utf8') : '';
row('source', !!src, src ? 'film.js found' : 'no film.js next to index.html');
const banned = [/Math\.random/, /Date\.now|new Date/, /performance\.now/, /setTimeout|setInterval/].filter(r => r.test(src));
const fetches = [/fetch\(/, /XMLHttpRequest/, /new Image\(/, /<img/, /import\s*\(\s*['"]https?:/, /from\s+['"]https?:/, /\.(png|jpe?g|gif|webp|mp4|webm|glb|gltf|wav|mp3)['"]/i].filter(r => r.test(src));
row('code only', !fetches.length, fetches.length ? `film.js loads media or fetches: ${fetches.join(' ')}` : 'no images, video, audio, models or fetches in film.js — the painting is code');
row('pure source', !banned.length, banned.length ? `film.js uses ${banned.join(' ')} (everything must be a function of t and the seed)` : 'no Math.random, Date, timers');
const strayMedia = []; const walk = d => { for (const f of readdirSync(d)) { if (['out', 'lib', 'node_modules', 'ref'].includes(f)) continue; const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(png|jpe?g|gif|webp|mp4|mov|webm|wav|mp3|glb|gltf)$/i.test(f)) strayMedia.push(relative(dir, p)); } };
walk(dir);
row('no media', !strayMedia.length, strayMedia.length ? `media files in the project (renders belong in out/, references in ref/): ${strayMedia.slice(0, 4).join(', ')}` : 'no images, video or audio files beside the film');

const browser = await launch();
const { page, errors, requests } = await open(browser, file, {});
const info = await page.evaluate(() => window.filmInfo());
const F = (fn, ...a) => page.evaluate(([fn, a]) => window.__film[fn](...a), [fn, a]);
const lay = await page.evaluate(() => window.__film.layout), U = Math.min(lay.W, lay.H) / 1080, D = info.duration, FPS = info.fps;
const measure = async (t, w = 320) => { await grab(page, t); return page.evaluate(measureInPage, { w }); };

// ── contract ──
const contract = await page.evaluate(() => ['seek', 'DURATION', 'FPS', 'SIZE', 'filmInfo', '__film'].filter(k => window[k] === undefined));
row('contract', !contract.length, contract.length ? `missing ${contract.join(', ')}` : `seek · DURATION ${D} s · FPS ${FPS} · SIZE ${lay.W}×${lay.H} (${info.layout})${info.loop ? ' · loop' : ''}`);
row('fonts', await page.evaluate(() => window.__film.fontsOk), 'bundled Source Serif 4, Inter, Noto Sans KR loaded');
const outside = requests.filter(u => !u.startsWith('file:') && !u.startsWith('data:'));
const media = requests.filter(u => /\.(png|jpe?g|gif|webp|mp4|webm|glb|gltf|wav|mp3|ogg)(\?|$)/i.test(u));
row('no network', !outside.length && !media.length, outside.length ? `requests leave the page: ${outside.slice(0, 3).join(' ')}` : media.length ? `loads media: ${media.slice(0, 3).join(' ')}` : `${requests.length} local requests (html, js, fonts)`);
row('length', D >= 6 && D <= 30, `${f2(D)} s (6–30: a living illustration is a held look, not a story)`);

// ── pure: the same t gives the same frame, whatever was seeked before ──
{ const t = +(D * .63).toFixed(3), a = await grab(page, t); await grab(page, D - .1); await grab(page, .4); const b = await grab(page, t);
  const tm = +(D * .27).toFixed(3), c = await grab(page, tm); await grab(page, D * .9); const d = await grab(page, tm);
  row('pure', a === b && c === d, a === b && c === d ? `t=${t} and t=${tm} render identically after seeking away and back` : 'a frame differs on the second render — something depends on order or state'); }

// ── painted: brushwork everywhere, depth in layers ──
{ row('brushwork', info.strokes >= 15000, `${info.strokes.toLocaleString('en')} strokes over ${info.layers.length} layers (≥ 15,000: painted, not filled)`);
  await page.goto(page.url().replace('?render=1', '?render=1&grain=0'), { waitUntil: 'commit' });
  for (let k = 0; k < 400 && !(await page.evaluate(() => window.__ready === true).catch(() => false)); k++) await new Promise(r => setTimeout(r, 150));
  const m = await measure(D * .5, 960);
  // crisp, not hazy: mean neighbour difference at 480×270 (the source painting measures 15.2; a blurred, bloomed
  // version of the starter measured 12.7 and read as fog)
  const crisp = await page.evaluate(() => { const s = document.getElementById('film'), c = document.createElement('canvas'); c.width = 480; c.height = 270; const x = c.getContext('2d'); x.drawImage(s, 0, 0, 480, 270);
    const d = x.getImageData(0, 0, 480, 270).data, L = i => .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]; let t = 0;
    for (let y = 0; y < 269; y++) for (let xx = 0; xx < 479; xx++) { const i = (y * 480 + xx) * 4; t += Math.abs(L(i) - L(i + 4)) + Math.abs(L(i) - L(i + 1920)); } return t / (479 * 269); });
  row('crisp', crisp >= 13.5, `mean neighbour difference ${f2(crisp)} at 480×270, grain off (≥ 13.5; the source painting 15.2 — below it the frame reads as fog)`);
  row('texture', m.flat < .12, `${pc(m.flat)} of 16 px tiles are flat colour without grain (< 12 %: strokes show everywhere, not only in the subject)`);
  await page.goto(page.url().replace('&grain=0', ''), { waitUntil: 'commit' });
  for (let k = 0; k < 400 && !(await page.evaluate(() => window.__ready === true).catch(() => false)); k++) await new Promise(r => setTimeout(r, 150));
  const pars = info.layers.map(l => l.par), distinct = new Set(pars.map(v => v.toFixed(2))).size;
  row('depth', info.layers.length >= 3 && distinct >= 3 && Math.min(...pars) < .6 && Math.max(...pars) >= 1, `layers ${info.layers.map(l => `${l.name} ${l.par}`).join(' · ')} (≥ 3 depths, one far < .6, one at or nearer than the subject ≥ 1)`); }

// ── light: a night key with warm light that reads ──
const mid = D * .45;
{ const m = await measure(mid, 480), key = (info.key || 'night');
  const warm = await page.evaluate(() => { const s = document.getElementById('film'), W = 480, H = Math.round(W * s.height / s.width), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.drawImage(s, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data; let w = 0, cool = 0;
    for (let i = 0; i < d.length; i += 4) { const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, s2 = mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1)); let h = 0; if (mx !== mn) { h = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4; h = (h * 60 + 360) % 360; }
      if ((h < 60 || h > 320) && s2 > .25 && l > .5) w++; if (h > 190 && h < 290 && s2 > .12) cool++; } return { warm: w / (d.length / 4), cool: cool / (d.length / 4) }; });
  row('key', key !== 'night' || (m.p50 > .38 && m.p50 < .68 && warm.cool > .45), `median luminance ${f2(m.p50)}, cool pixels ${pc(warm.cool)} (a snowstorm night: median .38–.68 — the source .56 — and cool > 45 %)${key !== 'night' ? ` — key "${key}" set in film()` : ''}`);
  row('warm light', warm.warm > .004, `${pc(warm.warm)} of the frame is lit warm (> 0.4 %: the light is the subject's colour against the cool)`);
  row('contrast', m.p99 - m.p05 > .45, `p05 ${f2(m.p05)} → p99 ${f2(m.p99)} (spread > .45)`);
  const bad = [];
  for (const L of info.lights) { const q = await F('lightScreen', L.id, mid); if (q.x < 0 || q.y < 0 || q.x > lay.W || q.y > lay.H || q.level < .4) continue;
    const v = await page.evaluate(([x, y]) => { const s = document.getElementById('film'), c = document.createElement('canvas'); c.width = c.height = 9; const g = c.getContext('2d'); g.drawImage(s, x - 4, y - 4, 9, 9, 0, 0, 9, 9); const d = g.getImageData(0, 0, 9, 9).data; let L = 0; for (let i = 0; i < d.length; i += 4) L += (.2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]) / 255; return L / 81; }, [q.x * lay.scale, q.y * lay.scale]);
    if (v - m.p50 < .15) bad.push(`${L.id} ${f2(v)}`); }
  row('lights read', info.lights.length >= 1 && !bad.length, info.lights.length ? (bad.length ? `dim at their source: ${bad.join(', ')} (vs median ${f2(m.p50)})` : `${info.lights.length} lights (${info.lights.map(l => `${l.id} ${l.kind}`).join(', ')}), each brighter than the median by > .15 at its source`) : 'no light registered (p.light / a kit) — a living illustration needs a light to live by'); }

// ── alive and calm: every moment moves a little, nothing jumps ──
{ const ds = []; for (const t of [D * .12, D * .35, D * .58, D * .8]) { const a = await measure(t), b = await measure(t + 1 / FPS); ds.push(diff(a.thumb, b.thumb)); }
  row('alive', Math.min(...ds) > .25 && Math.max(...ds) < 9, `frame-to-frame change ${ds.map(f2).join(' · ')} (each > .25: never frozen; < 9: calm, a painting that breathes)`);
  if (info.weather.kind !== 'none') {
    const fl = await F('flakes', mid, 'mid'), q = [0, 0, 0, 0]; for (const f of fl) if (f.x > 0 && f.y > 0 && f.x < lay.W && f.y < lay.H) q[(f.x > lay.W / 2 ? 1 : 0) + (f.y > lay.H / 2 ? 2 : 0)]++;
    row('weather', Math.min(...q) >= 8, `${info.weather.kind}: ${Object.entries(info.weather.counts).map(([k, v]) => `${k} ${v}`).join(', ')} · mid-depth per quarter ${q.join('/')} (≥ 8 each: the whole frame has weather)`);
    // depth reads: nearer falls faster and is bigger on screen; no particle jumps between frames
    const stat = async d => { const a = await F('flakes', mid, d), b = await F('flakes', mid + 1 / FPS, d); let s = 0, v = 0, n = 0, jump = 0;
      for (let i = 0; i < a.length; i++) { const dy = b[i].y - a[i].y, dx = b[i].x - a[i].x, dd = Math.hypot(dx, dy); if (dd > lay.H * .5) continue; s += a[i].s; v += dd; n++; jump = Math.max(jump, dd); } return { s: s / (n || 1), v: v / (n || 1) * FPS, jump }; };
    const S = {}; for (const d of ['far', 'mid', 'near']) S[d] = await stat(d);
    row('parallax', S.far.s < S.mid.s && S.mid.s < S.near.s && S.far.v < S.mid.v && S.mid.v < S.near.v, ['far', 'mid', 'near'].map(d => `${d} ${f2(S[d].s)} px @ ${Math.round(S[d].v)} px/s`).join(' · ') + ' (size and speed grow with nearness)');
    const lim = info.weather.kind === 'rain' ? .12 : .025;
    row('no teleport', ['far', 'mid', 'near'].every(d => S[d].jump < lim * lay.H), `largest particle step in one frame ${Math.round(Math.max(S.far.jump, S.mid.jump, S.near.jump))} px (< ${Math.round(lim * lay.H)}: wraps happen off screen)`);
  } else row('weather', info.steam > 0 || info.events.length >= 3, `no weather — ${info.steam} steam plumes, ${info.events.length} events carry the life`);
}

// ── the camera: slow, eased, small ──
{ const S = 60, N = Math.round(D * S), P = []; for (let k = 0; k <= N; k++) P.push(await F('camAt', k / S));
  let vmax = 0, step = 0; const V = []; for (let k = 1; k <= N; k++) { const v = Math.hypot(P[k].x - P[k - 1].x, P[k].y - P[k - 1].y) * S + Math.abs(P[k].zoom - P[k - 1].zoom) * S * lay.W * .5; V.push(v); vmax = Math.max(vmax, v); }
  for (let k = 1; k < V.length; k++) step = Math.max(step, Math.abs(V[k] - V[k - 1]));
  const zs = P.map(p => p.zoom), xs = P.map(p => p.x), ys = P.map(p => p.y), zr = Math.max(...zs) / Math.min(...zs), drift = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  row('camera', zr <= 1.16 && drift <= .06 * lay.W && vmax < .03 * lay.W, `zoom ×${f3(zr)} (≤ 1.16), drift ${Math.round(drift)} px (≤ ${Math.round(.06 * lay.W)}), peak ${Math.round(vmax)} px/s — a held look, not a camera move`);
  row('eased', step / (vmax || 1) < .08 && V[0] < vmax * .2 + 3 && (info.loop || V[V.length - 1] < vmax * .2 + 3), `largest speed change in 1/60 s: ${Math.round(step / (vmax || 1) * 100)} % of peak (< 8 %), starts at ${f2(V[0])} and ends at ${f2(V[V.length - 1])} px/s`);
  if (info.loop) { const a = await measure(0), b = await measure(D); row('loop', diff(a.thumb, b.thumb) < 1.2, `first and last frame differ by ${f2(diff(a.thumb, b.thumb))} (< 1.2: the seam is invisible)`); }
}

// ── lights and windows change smoothly (a tube may stutter; everything else fades) ──
{ const S = 60, N = Math.round(D * S); let worst = 0, who = '';
  for (const L of info.lights) { if (L.kind === 'fluo') continue; const fl = info.events.filter(e => e.do === 'flicker' && e.light === L.id), inFl = t => fl.some(e => t >= e.at - .02 && t <= e.at + (e.dur ?? .6) + .02);
    let prev = await F('lightLevel', L.id, 0); for (let k = 1; k <= N; k += 1) { const v = await F('lightLevel', L.id, k / S); if (!inFl(k / S) && !inFl((k - 1) / S) && Math.abs(v - prev) > worst) { worst = Math.abs(v - prev); who = L.id; } prev = v; } }
  row('light ease', worst < .12, `largest light change in 1/60 s ${f3(worst)}${who ? ' (' + who + ')' : ''} (< .12 outside a named flicker; a 'fluo' tube may stutter on its own)`);
  const tg = info.toggles.reduce((s, l) => s + l.length, 0); let wj = 0;
  for (let w = 0; w < info.toggles.length; w++) for (const t0 of info.toggles[w]) for (let k = -1; k < 30; k++) { const a = await F('winLevel', w, t0 + k / S), b = await F('winLevel', w, t0 + (k + 1) / S); wj = Math.max(wj, Math.abs(b - a)); }
  row('windows', info.windows === 0 || (tg >= 1 && wj < .2), info.windows ? `${tg} window switches over ${info.windows} live windows, largest step ${f3(wj)} per 1/60 s (< .2: a lamp warms up, it does not pop)` : 'no live windows');
}

// ── life: moments, with anticipation and follow-through ──
{ const kinds = new Set(info.events.map(e => e.do));
  row('moments', info.loop || (info.events.length >= 2 && kinds.size >= 2), `${info.events.length} events (${[...kinds].join(', ')}) — at least two kinds: the painting breathes and something happens`);
  const bad = [];
  for (const [i, s] of info.slides.entries()) {
    const pre = []; for (let k = 0; k < 10; k++) pre.push(await F('slideAt', i, s.at - s.ant + (k + .5) * s.ant / 10));
    const tremble = Math.max(...pre.map(q => q.x)) - Math.min(...pre.map(q => q.x)), land = await F('slideAt', i, s.at + s.fallT + .05), gone = await F('slideAt', i, s.at + s.fallT + 2);
    if (s.ant < .3 || tremble < .8 * U || pre.some(q => q.phase !== 'tremble')) bad.push(`slide ${i}: anticipation ${f2(s.ant)} s, tremble ${f2(tremble)} px`);
    if (land.phase !== 'land' || gone.a > 0) bad.push(`slide ${i}: does not land and settle`);
  }
  row('slides', !bad.length, info.slides.length ? (bad.length ? bad.join(' · ') : `${info.slides.length} slide${info.slides.length > 1 ? 's' : ''}: trembles ≥ .3 s first, falls, lands in a puff that settles`) : 'no snow slides (fine)'); }

// ── words: held at the end, legible, inside the frame ──
if (info.wordsAt != null && info.title) {
  const MIN = { title: 54, kicker: 20, caption: 26 }; await grab(page, info.loop ? Math.min(D - 1.5, info.wordsAt + 1.4) : D - .05); const T = await F('texts');
  const small = T.filter(b => b.size < MIN[b.role] * U).map(b => `${b.role} ${Math.round(b.size)}px`), m = 24 * U;
  const outF = T.filter(b => b.x < m || b.y < m || b.x + b.w > lay.W - m || b.y + b.h > lay.H - m).map(b => `"${b.text.slice(0, 18)}"`);
  let ov = 0; for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i], b = T[j]; if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) ov++; }
  row('words', T.some(b => b.role === 'title') && !small.length && !outF.length && !ov && (info.loop || info.wordsAt >= D * .5), !T.length ? 'no words on the last frame' : [small.length ? `small: ${small.join(', ')}` : '', outF.length ? `outside: ${outF.join(', ')}` : '', ov ? `${ov} overlaps` : ''].filter(Boolean).join(' · ') || `${T.length} lines held from ${f2(info.wordsAt)} s, title ≥ 54 px, caption ≥ 26, inside the frame, apart`);
} else row('words', true, 'no words (words: false) — the painting alone');

// ── designed for this topic (not borrowed from the bundled films) ──
{ const own = [join(skill, 'starter'), ...readdirSync(join(skill, 'examples')).map(f => join(skill, 'examples', f))].filter(p => existsSync(join(p, 'film.js')) && resolve(p) !== resolve(dir));
  if (resolve(dir).startsWith(resolve(skill))) row('designed', true, 'a bundled film (starter / example)');
  else {
    const words = [info.title, info.caption, info.kicker].filter(Boolean), lifted = [];
    for (const p of own) { const t = readFileSync(join(p, 'film.js'), 'utf8'); for (const w of words) if (t.includes(`'${w}'`)) lifted.push(`"${w}" (${relative(skill, p)})`); }
    for (const w of words) if (/^Replace:/.test(w)) lifted.push(`"${w}" (the skeleton's placeholder)`);
    const lines = s => new Set(s.split('\n').map(l => l.trim()).filter(l => l.length > 24 && !/^\/\/|^import|^\}|^\]/.test(l)));
    const mine = lines(src); let worst = 0, whose = '';
    for (const p of own) { const theirs = lines(readFileSync(join(p, 'film.js'), 'utf8')); let same = 0; for (const l of mine) if (theirs.has(l)) same++; const f = same / Math.max(1, mine.size); if (f > worst) { worst = f; whose = relative(skill, p); } }
    row('designed', !lifted.length && worst < .35, lifted.length ? `borrowed words: ${lifted.join(', ')}` : worst >= .35 ? `${Math.round(worst * 100)} % of film.js lines are ${whose}'s — paint this topic's own place` : `${words.length} lines of words and a scene of its own (${Math.round(worst * 100)} % lines shared at most)`);
  }
}

// ── brief ──
if (!flag('no-brief')) {
  const bp = join(dir, 'BRIEF.md'), b = existsSync(bp) ? readFileSync(bp, 'utf8') : '';
  const sec = b.split(/^## Stills review/m)[1] || '', done = (sec.match(/^- \[x\]/gmi) || []).length, open_ = (sec.match(/^- \[ \]/gm) || []).length;
  const blanks = (b.match(/TODO|＿|_{3,}|Replace:/g) || []).length;
  row('brief', !!b && done >= 8 && !open_ && !blanks, !b ? 'no BRIEF.md' : `stills review ${done} answered, ${open_} open, ${blanks} blanks${done >= 8 && !open_ && !blanks ? '' : ' — fill the brief and answer the review from rendered frames'}`);
}
if (errors.length) row('console', false, errors.slice(0, 3).join(' | '));
await browser.close();
console.log(failed ? `\n${failed} check${failed > 1 ? 's' : ''} failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
