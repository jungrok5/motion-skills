// canopy-light-loop · check.mjs — the gates. Run from the project's parent:
//   node <skill>/scripts/check.mjs my-film            (ends "all checks passed", or exits 1 with what failed)
// Options: --no-brief (skip the brief row while you are still designing) · --quick (fewer samples)
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { flag, pagePath, launch, open, grab, measureInPage, diff } from './_lib.mjs';

const file = pagePath('usage: check.mjs <film folder | index.html> [--no-brief] [--quick]');
const dir = dirname(file), skill = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
const row = (name, ok, msg) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name.padEnd(13)} ${msg}`); };
const f1 = v => (+v).toFixed(1), f2 = v => (+v).toFixed(2), f3 = v => (+v).toFixed(3), pc = v => Math.round(v * 1000) / 10 + ' %';
const QUICK = flag('quick');

// ── static: the film's source ──
const src = existsSync(join(dir, 'film.js')) ? readFileSync(join(dir, 'film.js'), 'utf8') : '';
row('source', !!src, src ? 'film.js found' : 'no film.js next to index.html');
const banned = [/Math\.random/, /Date\.now|new Date/, /performance\.now/, /setTimeout|setInterval/].filter(r => r.test(src));
const fetches = [/fetch\(/, /XMLHttpRequest/, /new Image\(/, /<img/, /import\s*\(\s*['"]https?:/, /from\s+['"]https?:/, /\.(png|jpe?g|gif|webp|mp4|webm|glb|gltf|obj|fbx|wav|mp3)['"]/i].filter(r => r.test(src));
row('code only', !fetches.length, fetches.length ? `film.js loads media or fetches: ${fetches.join(' ')}` : 'no images, models, video, audio or fetches in film.js — the wood is grown in code');
row('pure source', !banned.length, banned.length ? `film.js uses ${banned.join(' ')} (everything must be a function of t and the seed)` : 'no Math.random, Date, timers');
const strayMedia = []; const walk = d => { for (const f of readdirSync(d)) { if (['out', 'lib', 'node_modules', 'ref'].includes(f)) continue; const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(png|jpe?g|gif|webp|mp4|mov|webm|wav|mp3|glb|gltf|obj|fbx)$/i.test(f)) strayMedia.push(relative(dir, p)); } };
walk(dir);
row('no media', !strayMedia.length, strayMedia.length ? `media files in the project (renders belong in out/, references in ref/): ${strayMedia.slice(0, 4).join(', ')}` : 'no images, models, video or audio files beside the film');

// designed for its topic: not a copy of a bundled film, no skeleton placeholders left
{ const bundled = [join(skill, 'starter')].concat(existsSync(join(skill, 'examples')) ? readdirSync(join(skill, 'examples')).map(e => join(skill, 'examples', e)) : [])
    .filter(d => resolve(d) !== resolve(dir) && existsSync(join(d, 'film.js')));
  const lines = s => new Set(s.split('\n').map(l => l.trim()).filter(l => l.length > 24 && !/^(\/\/|import|\}|\]|\)|canopy\(\{)/.test(l)));
  const mine = lines(src); let worst = 0, who = '';
  for (const b of bundled) { const theirs = lines(readFileSync(join(b, 'film.js'), 'utf8')); let same = 0; for (const l of mine) if (theirs.has(l)) same++; const r = mine.size ? same / mine.size : 0; if (r > worst) { worst = r; who = relative(skill, b); } }
  const placeholders = (src.match(/Replace:/g) || []).length;
  const titles = bundled.map(b => (readFileSync(join(b, 'film.js'), 'utf8').match(/title:\s*'([^']+)'/) || [])[1]).filter(Boolean);
  const myTitle = (src.match(/title:\s*'([^']+)'/) || [])[1];
  const borrowed = titles.includes(myTitle);
  row('designed', worst < 1 / 3 && !placeholders && !borrowed, placeholders ? `${placeholders} "Replace:" placeholders left from the skeleton` : borrowed ? `the title "${myTitle}" belongs to a bundled film` : worst >= 1 / 3 ? `${pc(worst)} of film.js lines are the same as ${who} — design the wood, the light and the bird for this topic` : `${pc(worst)} of lines shared with a bundled film${who ? ` (${who})` : ''} (< 33 %)`);
}
// the brief: written first, the stills review answered
if (!flag('no-brief')) {
  const b = existsSync(join(dir, 'BRIEF.md')) ? readFileSync(join(dir, 'BRIEF.md'), 'utf8') : '';
  const need = ['Topic', 'Wood', 'Light', 'Bird', 'Motion', 'Loop', 'Stills review'];
  const missing = need.filter(h => !new RegExp('^#+\\s*' + h, 'mi').test(b));
  const review = b.slice(b.search(/^#+\s*Stills review/mi)); const answered = (review.match(/^\s*\d+\.\s.+→\s*\S.+/gm) || []).length;
  row('brief', !!b && !missing.length && answered >= 8 && !/__[A-Z_]+__/.test(b), !b ? 'no BRIEF.md (write it before the code: references/BRIEF.md)' : missing.length ? `BRIEF.md lacks: ${missing.join(', ')}` : /__[A-Z_]+__/.test(b) ? 'BRIEF.md still has __PLACEHOLDERS__' : answered < 8 ? `stills review: ${answered} of 10 questions answered ("1. … → answer")` : `brief complete, ${answered} review answers`);
}

const browser = await launch();
const { page, errors, requests } = await open(browser, file, {});
const info = await page.evaluate(() => window.filmInfo());
const D = info.duration, FPS = info.fps, [W, H] = info.size, U = Math.min(W, H) / 1080;
const measure = async (t, w = 240) => { await grab(page, t); return page.evaluate(measureInPage, { w }); };

// ── contract ──
const contract = await page.evaluate(() => ['seek', 'DURATION', 'FPS', 'SIZE', 'filmInfo', '__canopy'].filter(k => window[k] === undefined));
row('contract', !contract.length, contract.length ? `missing ${contract.join(', ')}` : `seek · DURATION ${D} s · FPS ${FPS} · SIZE ${W}×${H} · stretch ${info.stretch} m`);
const outside = requests.filter(u => !u.startsWith('file:') && !u.startsWith('data:') && !u.startsWith('blob:'));
const media = requests.filter(u => /\.(png|jpe?g|gif|webp|mp4|webm|glb|gltf|wav|mp3|ogg)(\?|$)/i.test(u));
row('no network', !outside.length && !media.length, outside.length ? `requests leave the page: ${outside.slice(0, 3).join(' ')}` : media.length ? `loads media: ${media.slice(0, 3).join(' ')}` : `${requests.length} local requests (html, js, fonts)`);
row('length', D >= 8 && D <= 40 && Math.abs(info.stretch / D - 1) < .6, `${f1(D)} s, the eye walks ${info.stretch} m a loop (${f2(info.stretch / D)} m/s; 8–40 s, a walking pace .4–1.6 m/s)`);

// ── the wood ──
{ const s = info.stats;
  row('wood', s.cards >= 15000 && s.trees >= 8, `${s.trees} trees, ${s.cards.toLocaleString('en')} leaf cards, ${s.barkTris.toLocaleString('en')} bark triangles a stretch, grown in ${info.buildMs} ms (≥ 8 trees, ≥ 15,000 cards: a canopy, not a few trees)`);
  row('budget', s.tris <= 700000, `${s.tris.toLocaleString('en')} triangles a stretch (≤ 700,000; about five stretches are in view)`); }

// ── pure: the same t gives the same frame, whatever was seeked before ──
{ const t = +(D * .63).toFixed(3), a = await grab(page, t); await grab(page, D - .1); await grab(page, .4); const b = await grab(page, t);
  row('pure', a === b, a === b ? `t=${t} renders identically after seeking away and back` : 'a frame differs on the second render — something depends on order or state'); }

// ── into the light: the sun in the frame, the shafts cut by the crowns, deep shadows and a bright sky ──
{ const ts = [.1, .35, .6, .85].map(k => D * k);
  let inFrame = 0, shaftC = [], shaftM = [], ms = [];
  for (const t of ts) {
    const s = await page.evaluate(t => window.__canopy.sunScreen(t), t); if (s[2] && s[0] > -.1 * W && s[0] < 1.1 * W && s[1] > -.1 * H && s[1] < 1.1 * H) inFrame++;
    await grab(page, t); const m = await page.evaluate(() => window.__canopy.measure()); shaftC.push(m.shaftContrast); shaftM.push(m.shaftMean);
    ms.push(await page.evaluate(measureInPage, { w: 240 }));
  }
  row('sun', inFrame === ts.length, `the sun is in (or at the edge of) the frame in ${inFrame} of ${ts.length} samples (we look up into the light)`);
  const c = Math.min(...shaftC), mn = Math.min(...shaftM);
  row('shafts', c > .3 && mn > .002, `the haze's light varies across the frame by ${f2(c)} (> .3: beams, not a glow) at mean ${f3(mn)} (> .002: there is haze)`);
  const p05 = Math.max(...ms.map(m => m.p05)), p99 = Math.min(...ms.map(m => m.p99));
  row('range', p05 < .2 && p99 > .8, `shadows p05 ≤ ${f2(p05)} (< .2), light p99 ≥ ${f2(p99)} (> .8): dark wood against bright air`);
  const clip = Math.max(...ms.map(m => m.clip));
  row('colour', clip < .02, `${pc(clip)} of pixels clip to a pure hue (< 2 %)`); }

// ── alive, no pops, a seamless loop ──
{ const n = QUICK ? 8 : 16, ds = [];
  for (let i = 0; i < n; i++) { const t = D * (i + .37) / n, a = await measure(t, 200), b = await measure(t + 1 / FPS, 200); ds.push(diff(a.thumb, b.thumb)); }
  const sorted = [...ds].sort((a, b) => a - b), med = sorted[Math.floor(n / 2)], mx = sorted[n - 1];
  row('alive', med > .12, `median change between frames ${f2(med)} (> .12: the eye walks, leaves turn, motes drift)`);
  row('no pops', mx < Math.max(4 * med, 1.2), `largest change between two frames ${f2(mx)} (< 4 × median ${f2(4 * med)}: nothing appears or vanishes at once)`);
  const a = await measure(D - 1 / FPS, 200), b = await measure(0, 200), seam = diff(a.thumb, b.thumb);
  row('loop', seam < Math.max(2 * med, .6), `the last frame → the first changes ${f2(seam)} (< 2 × median ${f2(2 * med)}: the loop closes)`);
 }

// ── the bird ──
const hasBird = await page.evaluate(() => !!window.__canopy.cfg.flier);
if (hasBird) {
  const N = QUICK ? 24 : 48, samples = [];
  for (let i = 0; i < N; i++) samples.push(await page.evaluate(t => window.__canopy.birdAt(t), D * i / N));
  const onScreen = samples.filter(s => s.screen[0] > .06 * W && s.screen[0] < .94 * W && s.screen[1] > .05 * H && s.screen[1] < .95 * H).length;
  const spans = samples.map(s => Math.hypot(s.tips[0][0] - s.tips[1][0], s.tips[0][1] - s.tips[1][1]) / W);
  row('bird seen', onScreen === N && Math.min(...spans) > .08, `in frame in ${onScreen} of ${N} samples; its span is ${pc(Math.min(...spans))}–${pc(Math.max(...spans))} of the width (> 8 %)`);
  const cl = await page.evaluate(n => window.__canopy.clearance(n), QUICK ? 40 : 90);
  row('clearance', cl.min > .12, `the wings come within ${f2(cl.min)} m of bark or leaves (at ${f1(cl.at)} s; > .12 m: nothing flies through a branch)`);
  // per-frame poses over the loop
  const P = await page.evaluate(([D, FPS]) => { const o = []; for (let f = 0; f <= Math.round(D * FPS); f++) o.push(window.__canopy.pose(f / FPS)); return o; }, [D, FPS]);
  const LIM = { shoulder: [-60, 45], elbow: [-30, 30], wrist: [-40, 40], tips: [-30, 30], fold: [0, 60], twist: [-30, 30] };
  const bad = []; for (const k in LIM) { const v = P.map(p => p.joints[k]); const lo = Math.min(...v), hi = Math.max(...v); if (lo < LIM[k][0] - .01 || hi > LIM[k][1] + .01) bad.push(`${k} ${f1(lo)}…${f1(hi)} (limit ${LIM[k].join('…')})`); }
  row('joints', !bad.length, bad.length ? bad.join('; ') : Object.keys(LIM).map(k => `${k} ${f1(Math.min(...P.map(p => p.joints[k])))}…${f1(Math.max(...P.map(p => p.joints[k])))}`).join(' · '));
  // no snaps: joint speed and bank change per frame; no teleport: the root moves a steady distance a frame
  let snap = 0, snapAt = 0, bankJ = 0; const steps = [];
  for (let i = 1; i < P.length; i++) {
    for (const k in LIM) { const d = Math.abs(P[i].joints[k] - P[i - 1].joints[k]); if (d > snap) { snap = d; snapAt = i / FPS; } }
    bankJ = Math.max(bankJ, Math.abs(P[i].bank - P[i - 1].bank));
    steps.push(Math.hypot(P[i].root[0] - P[i - 1].root[0], P[i].root[1] - P[i - 1].root[1], P[i].root[2] - P[i - 1].root[2]));
  }
  // second differences of the shoulder (acceleration in degrees/frame²): eased, never a corner
  let acc = 0; for (let i = 2; i < P.length; i++) acc = Math.max(acc, Math.abs(P[i].joints.shoulder - 2 * P[i - 1].joints.shoulder + P[i - 2].joints.shoulder));
  row('no snaps', snap < 9 && acc < 2.5 && bankJ < 1.2, `largest joint change ${f1(snap)}°/frame at ${f1(snapAt)} s (< 9), shoulder acceleration ${f2(acc)}°/frame² (< 2.5), bank ${f2(bankJ)}°/frame (< 1.2)`);
  const meanStep = steps.reduce((a, b) => a + b, 0) / steps.length, maxStep = Math.max(...steps);
  row('no teleport', maxStep < 1.6 * meanStep, `the bird moves ${f3(meanStep)} m a frame on average, ${f3(maxStep)} at most (< 1.6 ×)`);
  // timing: whole beats in stretches eased from and into glides; the downstroke is the longer, slower stroke
  const F = await page.evaluate(() => window.__canopy.cfg.flier);
  const fl = F.flight || {}, st = F.stroke || {}, beats = fl.beats || [[1, 5.4, 4], [9.4, 13.8, 4]];
  const easeOf = (a, b) => Math.min(.55, (b - a) / 4); // the ease-in is the lift before the first beat (lib/flier.js)
  const rate = beats.map(([a, b, n]) => n / (b - a - easeOf(a, b))), down = st.down ?? .56;
  const span = F.span ?? 2, maxRate = 3.4 / Math.sqrt(span);
  row('timing', beats.every(b => Number.isInteger(b[2])) && Math.max(...rate) <= maxRate && down >= .5, `${beats.length} stretches of flapping at ${rate.map(r => f2(r)).join(', ')} beats/s (≤ ${f2(maxRate)} for a ${span} m span: big wings beat slowly), downstroke ${pc(down)} of a beat (≥ 50 %)`);
  // follow-through: the hand reaches the bottom after the arm; anticipation: each stretch rises before its first downstroke
  const env = P.map(p => p.env);
  let lagF = 0, lagN = 0, antOk = 0;
  for (const [a, b, nb] of beats) {
    const i0 = Math.round(a * FPS), i1 = Math.min(P.length - 1, Math.round(b * FPS)), first = Math.round(i0 + (easeOf(a, b) + (b - a - easeOf(a, b)) / nb * 1.05) * FPS);
    let sMin = 1e9, sAt = i0, wMin = 1e9, wAt = i0;
    for (let i = i0; i <= Math.min(first, P.length - 1); i++) { const s = P[i].joints.shoulder, w = s + P[i].joints.elbow + P[i].joints.wrist; if (s < sMin) { sMin = s; sAt = i; } if (w < wMin) { wMin = w; wAt = i; } }
    let lift = -1e9; for (let i = i0; i <= sAt; i++) lift = Math.max(lift, P[i].joints.shoulder - P[i0].joints.shoulder);
    lagF += wAt - sAt; lagN++; if (lift > 1) antOk++;
  }
  row('follow-through', lagF / lagN >= 1, `the hand bottoms out ${f1(lagF / lagN)} frames after the arm (≥ 1: the wing bends as one surface, tip trailing)`);
  row('anticipation', antOk === beats.length, `${antOk} of ${beats.length} stretches lift the wings (> 1°) before the first downstroke`);
  // glides breathe
  let glideRange = 1e9;
  for (let i = 0; i + FPS < P.length; i += FPS) { const w = P.slice(i, i + FPS); if (w.every(p => p.env < .01)) { const v = w.map(p => p.joints.shoulder); glideRange = Math.min(glideRange, Math.max(...v) - Math.min(...v)); } }
  row('glide lives', glideRange === 1e9 || glideRange > .3, glideRange === 1e9 ? 'no second of pure glide' : `in a glide the wings still move ${f2(glideRange)}° a second at least (> .3: never a frozen pose)`);
  row('envelope', env[0] === env[env.length - 1] || Math.abs(env[0] - env[env.length - 1]) < .01, `flapping at the loop's end ${f2(env[env.length - 1])} = at its start ${f2(env[0])}`);
}

// ── words ──
{ await grab(page, D * .97); const tx = await page.evaluate(() => window.__canopy.texts.map(t => ({ ...t })));
  if (info.title && tx.length) {
    const title = tx.find(t => t.role === 'title'), cap = tx.find(t => t.role !== 'title');
    row('words', (!title || title.px >= 54) && (!cap || cap.px >= 24), `title ${title ? Math.round(title.px) : '—'} px, small words ${cap ? Math.round(cap.px) : '—'} px at 1080 (≥ 54 / ≥ 24: read on a phone)`);
  }
  await grab(page, 0); const t0 = await page.evaluate(() => window.__canopy.texts.length); await grab(page, D - 1 / FPS); const t1 = await page.evaluate(() => window.__canopy.texts.length);
  row('words loop', t0 === 0 && t1 === 0, t0 || t1 ? 'words are on screen at the loop seam — fade them out before the end' : 'no words on screen at the seam'); }

// ── seasons close ──
{ const s0 = await page.evaluate(() => window.__canopy.seasonAt(0)), s1 = await page.evaluate(D => window.__canopy.seasonAt(D), D);
  const same = Math.abs(((s1 - s0) % 3 + 3) % 3) < .001 || Math.abs(((s1 - s0) % 3 + 3) % 3 - 3) < .001;
  row('seasons', same, `season ${f2(s0)} at the start, ${f2(s1)} at the end (the same, or a whole year on)`); }

row('errors', !errors.length, errors.length ? errors.slice(0, 3).join(' | ') : 'no page errors');
await browser.close();
console.log(failed ? `\n${failed} check${failed > 1 ? 's' : ''} failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
