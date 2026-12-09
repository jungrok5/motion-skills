// painted-cinemagraph · film.js — one painted illustration, brought to life. The layers are painted once at load
// (lib/paint.js, deterministic from the seed); every frame lays them out under a slow eased camera with depth parallax,
// then lets the scene live: weather through four depths (lib/weather.js), lights that glow and flicker, windows that
// switch on and off, steam, rain ripples, snow that trembles and slides off a ledge, a passing light, a held title.
// Every frame is a function of t: seek(t) draws it from nothing.
//
// film({ title, kicker, caption, lang, size, fps, duration, seed, loop, bg, camera, layers, weather, events, life,
//        words, grade })   — references/LOOK.md and references/LIFE.md say what each takes.
import { painter, rng, hash, rgb, css, mix } from './paint.js';
import { makeWeather } from './weather.js';
import { keys, E, clamp, lerp, noise, stretchFromVelocity } from './principles.js';
import * as kit from './kits.js';
import { repaint } from './repaint.js';

const Q = new URLSearchParams(location.search);
const FONTS = { serif: '"PCSerif", Georgia, serif', sans: '"PCSans", "PCKR", system-ui, sans-serif' };
async function loadFonts() {
  const base = new URL('./fonts/', import.meta.url);
  const faces = [['PCSerif', 'SourceSerif4-Variable.woff2', '200 900'], ['PCSans', 'Inter-500.woff2', '500'], ['PCKR', 'NotoSansKR-500.woff2', '100 900']];
  let ok = true;
  await Promise.all(faces.map(async ([fam, file, w]) => {
    try { const f = new FontFace(fam, `url(${new URL(file, base)})`, { weight: w }); await f.load(); document.fonts.add(f); } catch { ok = false; }
  }));
  return ok;
}

export async function film(cfg) {
  const fontsOk = await loadFonts();
  const [W, H] = cfg.size || [1920, 1080], SC = +(Q.get('scale') || 1), DURATION = cfg.duration ?? 10, FPS = cfg.fps ?? 30;
  const seed = cfg.seed ?? 1, loop = !!cfg.loop, U = Math.min(W, H) / 1080, lang = cfg.lang || 'en';
  const canvas = document.getElementById('film'); canvas.width = Math.round(W * SC); canvas.height = Math.round(H * SC);
  const c = canvas.getContext('2d');

  // ── paint the layers (once) ──
  const reg = { tints: [], lights: [], windows: [], ledges: {}, steam: [], grounds: [], late: [], keeps: [] };
  const layers = [], PAD = cfg.pad ?? .1, PX = Math.round(W * PAD), PY = Math.round(H * PAD);
  let strokes = 0;
  // dry pass: collect every light first, so a light tints its own layer and the nearer ones whatever the paint order
  { const dry = document.createElement('canvas'); dry.width = dry.height = 4; const dx = dry.getContext('2d'), tints = [];
    for (const [i, L] of (cfg.layers || []).entries()) { const r0 = { tints: [], lights: [], windows: [], ledges: {}, steam: [], grounds: [], late: [] }; L.paint(painter(dx, { seed, layer: i, W, H, reg: r0 }), kit); for (const t of r0.tints) tints.push({ ...t, layer: i }); }
    reg.allTints = tints; }
  for (const [i, L] of (cfg.layers || []).entries()) {
    const cv = document.createElement('canvas'); cv.width = Math.round((W + 2 * PX) * SC); cv.height = Math.round((H + 2 * PY) * SC);
    const x = cv.getContext('2d'); x.setTransform(SC, 0, 0, SC, PX * SC, PY * SC);
    const p = painter(x, { seed, layer: i, W, H, reg });
    L.paint(p, kit);
    strokes += p.count();
    let out = cv;
    // repaint: the clean layer becomes gouache dabs (brush sizes per layer; far layers loose, the subject finer)
    const par = L.par ?? 1, byDepth = par < .5 ? { brushes: [26, 12], threshold: 30, spread: 35 } : par < .9 ? { brushes: [20, 9, 4.5], threshold: 26 } : par <= 1.1 ? { brushes: [12, 5.5, 2.6], threshold: 20 } : { brushes: [22, 10], threshold: 28 };
    if (L.repaint !== false && cfg.repaint !== false) { const o = { ...byDepth, ...(typeof cfg.repaint === 'object' ? cfg.repaint : {}), ...(typeof L.repaint === 'object' ? L.repaint : {}) }; const t0 = performance.now(); out = repaint(cv, { scale: SC, seed: seed + i * 13, ...o }); strokes += out.dabs; console.debug(`repaint ${L.name}: ${out.dabs} dabs, ${Math.round(performance.now() - t0)} ms`); }
    // kept sheets (light planes): restore their pixels through the repaint wherever they still show in the clean layer
    const keepsHere = reg.keeps.filter(q => q.layer === i); reg.keeps = reg.keeps.filter(q => q.layer !== i);
    if (keepsHere.length && out !== cv) {
      const cw = cv.width, ch = cv.height, cd = cv.getContext('2d').getImageData(0, 0, cw, ch).data, ox = out.getContext('2d'), oi = ox.getImageData(0, 0, cw, ch), od = oi.data;
      for (const kp of keepsHere) { const kd = kp.cv.getContext('2d').getImageData(0, 0, cw, ch).data;
        for (let k = 0; k < kd.length; k += 4) { if (kd[k + 3] < 60) continue; if (Math.abs(cd[k] - kd[k]) + Math.abs(cd[k + 1] - kd[k + 1]) + Math.abs(cd[k + 2] - kd[k + 2]) > 42) continue; od[k] = cd[k]; od[k + 1] = cd[k + 1]; od[k + 2] = cd[k + 2]; od[k + 3] = cd[k + 3]; } }
      ox.putImageData(oi, 0, 0);
    }
    // what the layer asked to draw after the repaint (light planes, lips, contact lines, halation), crisp
    const lateHere = reg.late.filter(q => q.layer === i); reg.late = reg.late.filter(q => q.layer !== i);
    if (lateHere.length) { if (out === cv) { out = document.createElement('canvas'); out.width = cv.width; out.height = cv.height; out.getContext('2d').drawImage(cv, 0, 0); }
      const y = out.getContext('2d'); y.setTransform(SC, 0, 0, SC, PX * SC, PY * SC); const q = painter(y, { seed: seed + 5003, layer: i, W, H, reg: { ...reg, late: null } }); for (const l of lateHere) l.fn(q); strokes += q.count(); }
    if (L.blur) { const b = document.createElement('canvas'); b.width = cv.width; b.height = cv.height; const y = b.getContext('2d'); y.filter = `blur(${L.blur * SC}px)`; y.drawImage(out, 0, 0); out = b; }
    layers.push({ name: L.name || 'layer' + i, par: L.par ?? 1, cv: out, strokes: p.count(), live: L.live || null });
  }
  const layerIndex = n => typeof n === 'number' ? n : layers.findIndex(l => l.name === n);

  // ── camera: keys {t, x, y, zoom, e} — slow, eased; depth decides how much each layer moves ──
  const camKeys = cfg.camera && cfg.camera.length ? cfg.camera : [{ t: 0, x: 0, y: 0, zoom: 1 }];
  const camF = keys(camKeys.map(k => ({ x: 0, y: 0, zoom: 1, ...k })));
  const sway = cfg.cameraSway ?? .6;                                     // a held camera breathes a little
  const camAt = t => { const k = camF(t); const ph = loop ? 6.283 / DURATION : .7; return { x: k.x + sway * 2.2 * U * Math.sin(t * ph + .4), y: k.y + sway * 1.4 * U * Math.sin(t * ph * 1 + 1.9), zoom: k.zoom }; };
  // scene point → screen for a layer of parallax par
  const xf = (par, cam) => { const s = 1 + (cam.zoom - 1) * par; return [s, W / 2 + (-W / 2 - cam.x * par) * s, H / 2 + (-H / 2 - cam.y * par) * s]; };
  const toScreen = (par, cam, x, y) => { const [s, ox, oy] = xf(par, cam); return [x * s + ox, y * s + oy]; };
  const setXf = (par, cam) => { const [s, ox, oy] = xf(par, cam); c.setTransform(s * SC, 0, 0, s * SC, ox * SC, oy * SC); };

  // ── weather ──
  const weather = makeWeather(cfg.weather, { W, H, D: DURATION, loop, seed, scale: SC });
  const after = { ...(cfg.weather?.after || {}) };
  const lastWith = f => { let k = -1; layers.forEach((l, i) => { if (f(l)) k = i; }); return k; };
  const bucketAt = {
    far: after.far != null ? layerIndex(after.far) : lastWith(l => l.par < .7),
    mid: after.mid != null ? layerIndex(after.mid) : lastWith(l => l.par <= 1.05),
    near: after.near != null ? layerIndex(after.near) : layers.length - 1,
    bokeh: layers.length - 1,
  };

  // ── events ──
  const events = (cfg.events || []).map((e, i) => ({ ...e, i }));
  // lights: level keys from 'light' events, flutters from 'flicker' events and from the kind
  const lights = reg.lights.map(L => {
    const evs = events.filter(e => e.light === L.id);
    const lk = [{ t: 0, v: L.on0 ?? (evs.find(e => e.do === 'light' && e.to > 0 && !events.some(f => f.do === 'light' && f.light === L.id && f.at < e.at)) ? 0 : 1) }];
    for (const e of evs.filter(e => e.do === 'light').sort((a, b) => a.at - b.at)) { lk.push({ t: e.at, v: lk[lk.length - 1].v }); lk.push({ t: e.at + (e.dur ?? .5), v: e.to ?? 1, e: 'out' }); }
    const flutters = evs.filter(e => e.do === 'flicker' || (e.do === 'light' && L.kind === 'fluo' && (e.to ?? 1) > 0)).map(e => ({ at: e.at, dur: e.do === 'flicker' ? (e.dur ?? .6) : (e.dur ?? .5) }));
    if (L.kind === 'fluo' && !loop) { const R = rng(L.seed + 5); for (let t = 2.5 + R() * 4; t < DURATION - 1; t += 5 + R() * 6) flutters.push({ at: t, dur: .22 + R() * .2 }); }
    return { ...L, lk: keys(lk.map(k => ({ t: k.t, v: k.v, e: k.e || 'out' }))), flutters };
  });
  const lightLevel = (L, t) => {
    let v = L.lk(t).v;
    for (const f of L.flutters) { const u = (t - f.at) / f.dur; if (u > 0 && u < 1) { const ph = Math.floor(u * 9 + hash(L.seed, Math.floor(f.at * 10)) * 3); v *= ph % 3 === 1 ? .25 : ph % 4 === 2 ? .6 : 1; } }
    const n = L.kind === 'flame' ? .1 * noise(t * 7, L.seed) + .05 * noise(t * 19, L.seed + 1) : L.kind === 'neon' ? .025 * noise(t * 30, L.seed) : .025 * noise(t * 1.3, L.seed);
    return Math.max(0, v * (1 + n));
  };

  // windows: each live window gets toggle times (events 'windows' + life.windows spread over the film)
  const toggles = reg.windows.map(() => []);
  { const order = reg.windows.map((w, k) => k).sort((a, b) => hash(a, seed, 3) - hash(b, seed, 3)); let next = 0;
    const take = () => order.length ? order[next++ % order.length] : -1;
    for (const e of events.filter(e => e.do === 'windows')) for (let k = 0; k < (e.n ?? 1); k++) { const w = take(); if (w >= 0) toggles[w].push(e.at + k * (e.stagger ?? .7)); }
    const n = cfg.life?.windows ?? Math.min(4, reg.windows.length);
    for (let k = 0; k < n; k++) { const w = take(); if (w < 0) break; const t = 1 + (DURATION - 2.5) * (k + .3 + .4 * hash(k, seed, 9)) / n * (loop ? .5 : 1); toggles[w].push(t); }
    if (loop) toggles.forEach((l, k) => { if (l.length % 2) l.push(Math.min(DURATION - .6, l[l.length - 1] + DURATION * .45)); });
    toggles.forEach(l => l.sort((a, b) => a - b)); }
  const winLevel = (k, t) => { const w = reg.windows[k]; let on = w.on ? 1 : 0, lv = on;
    for (const tt of toggles[k]) { if (t < tt) break; const target = 1 - on, d = target ? .22 : .38, u = (t - tt) / d; lv = u >= 1 ? target : lerp(on, target, target ? E.out(u) : E.inOut(u)); on = target; }
    return lv; };

  // slides: snow off a ledge — tremble (anticipation), fall (gravity), burst and settle (follow-through)
  const G = 1500 * U;
  const slides = events.filter(e => e.do === 'slide').map(e => {
    const L = reg.ledges[e.ledge]; if (!L) throw new Error(`slide: no ledge "${e.ledge}" (register it with p.ledge)`);
    const x = L.x0 + (L.x1 - L.x0) * (e.x ?? .5), w = (e.w ?? 34) * U, ant = e.ant ?? .7, fallT = Math.sqrt(2 * Math.max(10, L.ground - L.y) / G);
    const R = rng(seed + e.i * 17 + 3), puffs = Array.from({ length: 12 }, () => ({ a: -Math.PI * (.08 + R() * .84), v: (60 + R() * 140) * U, s: (6 + R() * 12) * U, d: .7 + R() * .7 }));
    return { ...e, L, x, w, ant, fallT, puffs, layer: L.layer };
  });
  const slideAt = (s, t) => {
    const τ = t - s.at;
    if (τ < -s.ant) return { phase: 'rest', x: s.x, y: s.L.y, sy: 1, rot: 0, a: 1 };
    if (τ < 0) { const u = 1 + τ / s.ant; return { phase: 'tremble', x: s.x + Math.sin(t * 57) * 1.6 * U * u, y: s.L.y + 3 * U * u * u, sy: 1 - .06 * u, rot: .03 * u, a: 1 }; }
    if (τ < s.fallT) { const v = G * τ, st = stretchFromVelocity(0, v, { k: .0009, max: 1.35, bodyLen: 1 }).s, sy = st, sx = 1 / st; /* stretched along the fall, area kept */ return { phase: 'fall', x: s.x + 12 * U * τ, y: s.L.y + 3 * U + .5 * G * τ * τ, sy, sx, rot: .03 + .9 * τ, a: 1, v }; }
    const τ2 = τ - s.fallT; return { phase: 'land', x: s.x + 12 * U * s.fallT, y: s.L.ground, sy: Math.max(.35, .55 - .2 * τ2), sx: 1.5, rot: 0, a: Math.max(0, 1 - τ2 / 1.6), τ2 };
  };
  // a clump of snow, painted matte: flat lumps, a cool shaded underside, a few strokes; three pieces so it breaks as it falls
  const clumps = [0, 1, 2].map(n => { const cv = document.createElement('canvas'); cv.width = cv.height = 96; const x = cv.getContext('2d'), R = rng(seed + 99 + n * 7);
    for (let k = 0; k < 7; k++) { const cx = 48 + (R() - .5) * 34, cy = 52 + (R() - .5) * 18, r = 10 + R() * 12; x.fillStyle = '#f3f5fc'; x.beginPath(); x.ellipse(cx, cy, r * (1 + R() * .3), r, R() * 3, 0, 6.283); x.fill(); }
    x.globalCompositeOperation = 'source-atop'; const g = x.createLinearGradient(0, 30, 0, 80); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(126,138,196,.7)'); x.fillStyle = g; x.fillRect(0, 0, 96, 96);
    x.lineCap = 'round'; for (let k = 0; k < 14; k++) { x.strokeStyle = R() < .5 ? 'rgba(255,255,255,.5)' : 'rgba(150,160,210,.35)'; x.lineWidth = 2 + R() * 3; const sx = 22 + R() * 52, sy = 34 + R() * 36; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + 6 + R() * 8, sy + (R() - .5) * 3); x.stroke(); }
    return cv; });
  const puffSpr = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 30);
    g.addColorStop(0, 'rgba(240,244,255,.9)'); g.addColorStop(1, 'rgba(240,244,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return cv; })();

  // sweeps: a light passing (headlights over the snow, a train's windows) — eased across, from → to
  const sweeps = events.filter(e => e.do === 'sweep').map(e => ({ ...e, layer: layerIndex(e.layer ?? layers.length - 1), color: rgb(e.color || '#ffe9c4') }));
  const sweepAt = (s, t) => { const u = (t - s.at) / (s.dur ?? 3); if (u <= 0 || u >= 1) return null; const e = E.inOut(u), a = Math.sin(Math.PI * u) ** .8;
    return { x: lerp(s.from[0], s.to[0], e), y: lerp(s.from[1], s.to[1], e), a: a * (s.a ?? .45) }; };

  // ── grade: vignette and grain (painted once) ──
  const gr = { vignette: .38, grain: .07, bloom: .26, ...(cfg.grade || {}) }; if (Q.get('grain') === '0') gr.grain = 0;
  // bloom: the frame, small and blurred, screened back over itself — light spills the way it does in a painting
  const bl = document.createElement('canvas'); bl.width = Math.ceil(canvas.width / 6); bl.height = Math.ceil(canvas.height / 6); const blx = bl.getContext('2d');
  const vign = document.createElement('canvas'); vign.width = canvas.width; vign.height = canvas.height;
  { const x = vign.getContext('2d'), g = x.createRadialGradient(vign.width / 2, vign.height * .48, Math.min(vign.width, vign.height) * .35, vign.width / 2, vign.height / 2, Math.hypot(vign.width, vign.height) * .58);
    g.addColorStop(0, 'rgba(10,14,32,0)'); g.addColorStop(1, css(gr.tone || '#0a0e20', gr.vignette)); x.fillStyle = g; x.fillRect(0, 0, vign.width, vign.height); }
  const grain = document.createElement('canvas'); grain.width = grain.height = 256;
  { const x = grain.getContext('2d'), id = x.createImageData(256, 256), R = rng(seed + 404); for (let i = 0; i < id.data.length; i += 4) { const v = 128 + (R() - .5) * 200; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } x.putImageData(id, 0, 0); }
  const grainPat = c.createPattern(grain, 'repeat');

  // ── words: held at the end (or never: words: false) ──
  const words = cfg.words === false ? null : { at: loop ? DURATION * .45 : DURATION - 3.6, place: 'bl', ...(cfg.words || {}) };
  let texts = [];
  const drawWords = t => {
    texts = []; if (!words || !(cfg.title || cfg.caption)) return;
    // held to the end; in a loop they leave again before the seam
    const u = clamp((t - words.at) / 1.2) * (loop ? 1 - clamp((t - (DURATION - 1.4)) / 1.1) : 1); if (u <= 0) return;
    const a = E.out(u), rise = (1 - E.out(u)) * 14 * U, m = 72 * U, left = words.place !== 'br', x0 = left ? m : W - m;
    c.setTransform(SC, 0, 0, SC, 0, 0); c.textAlign = left ? 'left' : 'right'; c.textBaseline = 'alphabetic';
    // a soft dark scrim under the words, so they read on snow
    { const sw = W * .62, sh = 300 * U, g = c.createLinearGradient(0, H - sh, 0, H); g.addColorStop(0, css(words.scrim || '#0a0e22', 0)); g.addColorStop(1, css(words.scrim || '#0a0e22', .62 * a));
      c.save(); c.fillStyle = g; const gx = c.createLinearGradient(left ? 0 : W, 0, left ? sw : W - sw, 0); c.fillRect(0, H - sh, W, sh);
      c.globalCompositeOperation = 'destination-over'; c.restore(); void gx; }
    c.shadowColor = 'rgba(8,10,24,.65)'; c.shadowBlur = 20 * U;
    const ink = css(words.color || '#f7f1e6', a);
    let y = H - m + rise;
    const put = (txt, font, size, role, alpha = 1) => { c.font = `${font.replace('$', size)}`; c.fillStyle = css(words.color || '#f7f1e6', a * alpha); c.fillText(txt, x0, y); const w = c.measureText(txt).width;
      texts.push({ role, text: txt, size, x: left ? x0 : x0 - w, y: y - size * .8, w, h: size * 1.05, lines: 1 }); y -= size * 1.35; };
    if (cfg.caption) put(cfg.caption, `500 $px ${FONTS.sans}`, 28 * U, 'caption', .86);
    if (cfg.title) { y -= 4 * U; put(cfg.title, `400 $px ${FONTS.serif}`, 62 * U, 'title'); }
    if (cfg.kicker) put(cfg.kicker.toUpperCase(), `500 $px ${FONTS.sans}`, 22 * U, 'kicker', .7);
    c.shadowBlur = 0; c.shadowColor = 'transparent'; void ink;
  };

  // what a layer's live(c, t, x) gets: helpers that keep it pure
  const liveKit = { U, W, H, hash, noise, rgb, css, mix, E, lerp, clamp, light: id => { const L = lights.find(l => l.id === id); return L ? lightLevel(L, curT) : 1; }, wind: t => weather.windAt(t) };
  let curT = 0;
  // ── one frame ──
  const bg = rgb(cfg.bg || '#0e1428');
  function seek(t) {
    t = clamp(t, 0, DURATION); curT = t;
    const cam = camAt(t);
    // the lights in screen space this frame (flakes passing in front of them warm up)
    const litFlakes = lights.filter(L => L.warmFlakes !== false).map(L => { const [x, y] = toScreen(layers[L.layer].par, cam, L.x, L.y); return { x, y, r: L.r * 2.2 * (1 + (cam.zoom - 1) * layers[L.layer].par), lv: Math.min(1, lightLevel(L, t)) * Math.min(1, L.a * 1.8) }; });
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.fillStyle = css(bg); c.fillRect(0, 0, canvas.width, canvas.height);
    layers.forEach((L, i) => {
      setXf(L.par, cam);
      c.drawImage(L.cv, -PX, -PY, W + 2 * PX, H + 2 * PY);
      // live windows
      reg.windows.forEach((w, k) => { if (w.layer !== i) return; const lv = winLevel(k, t); if (lv <= .001) return;
        // a soft lit patch (the painted windows around it are brush notes, not crisp panes)
        c.globalAlpha = lv; c.fillStyle = css(w.c); c.filter = `blur(${Math.max(.6, Math.min(w.w, w.h) * .12) * SC}px)`;
        if (w.q) { c.beginPath(); c.moveTo(...w.q[0]); for (const q of w.q.slice(1)) c.lineTo(...q); c.closePath(); c.fill(); } else c.fillRect(w.x, w.y, w.w, w.h);
        c.filter = 'none'; c.globalAlpha = lv * .3; c.fillStyle = css(mix(w.c, '#ffffff', .45)); c.fillRect(w.x + w.w * .2, w.y + w.h * .2, w.w * .45, w.h * .35);
        c.globalAlpha = 1; c.globalCompositeOperation = 'screen'; const r = Math.max(w.w, w.h) * 1.5, g = c.createRadialGradient(w.x + w.w / 2, w.y + w.h / 2, 0, w.x + w.w / 2, w.y + w.h / 2, r);
        g.addColorStop(0, css(w.c, .3 * lv)); g.addColorStop(1, css(w.c, 0)); c.fillStyle = g; c.fillRect(w.x + w.w / 2 - r, w.y + w.h / 2 - r, r * 2, r * 2); c.globalCompositeOperation = 'source-over'; });
      // the topic's own moving parts (a drum tumbling, a sign blinking): live(c, t, x) in scene pixels, pure in t
      if (L.live) { c.save(); L.live(c, t, liveKit); c.restore(); setXf(L.par, cam); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
      // lights: the area dims with the level, the halo breathes with it
      for (const Lg of lights) { if (Lg.layer !== i) continue; const lv = lightLevel(Lg, t);
        if (Lg.area && lv < .999) { c.globalCompositeOperation = 'multiply'; c.fillStyle = css(mix('#ffffff', '#1a2140', clamp((1 - lv) * .75))); c.fillRect(...Lg.area); c.globalCompositeOperation = 'source-over'; }
        c.globalCompositeOperation = 'screen';
        const r = Lg.r * (.92 + .08 * lv), g = c.createRadialGradient(Lg.x, Lg.y, 0, Lg.x, Lg.y, r);
        g.addColorStop(0, css(Lg.color, clamp(Lg.a * lv * Lg.core))); g.addColorStop(.25, css(Lg.color, clamp(Lg.a * lv * .5))); g.addColorStop(1, css(Lg.color, 0));
        c.fillStyle = g; c.fillRect(Lg.x - r, Lg.y - r, r * 2, r * 2);
        if (Lg.pool) { const [px, py, rx, ry] = Lg.pool; c.save(); c.translate(px, py); c.scale(1, ry / rx); const g2 = c.createRadialGradient(0, 0, 0, 0, 0, rx); g2.addColorStop(0, css(Lg.color, .3 * lv)); g2.addColorStop(1, css(Lg.color, 0)); c.fillStyle = g2; c.fillRect(-rx, -rx, rx * 2, rx * 2); c.restore(); }
        c.globalCompositeOperation = 'source-over'; }
      // steam
      for (const s of reg.steam) { if (s.layer !== i) continue; const lo = Math.floor((t - s.life) * s.rate), hi = Math.floor(t * s.rate);
        for (let k = lo; k <= hi; k++) { const tb = k / s.rate, age = t - tb; if (age < 0 || age > s.life) continue; const u = age / s.life, h1 = hash(k, s.seed, 1), h2 = hash(k, s.seed, 2);
          const x = s.x + (h1 - .5) * s.spread * .4 + Math.sin(k * 1.7 + age * 1.3) * s.spread * u + weather.windAt(t) * age * .25, y = s.y - s.rise * age * (1 - .25 * u), r = s.size * U * (.5 + 1.6 * u) * (.8 + .4 * h2);
          c.globalAlpha = s.a * Math.sin(Math.PI * u) ** 1.2; c.drawImage(puffSpr, x - r, y - r, r * 2, r * 2); } c.globalAlpha = 1; }
      // rain rings on the ground
      if (weather.kind === 'rain') for (const g of reg.grounds) { if (g.layer !== i) continue; const rate = g.w * g.h / 9000 * (cfg.weather.amount ?? 1), life = .5;
        c.lineWidth = 1.4 * U; for (let k = Math.floor((t - life) * rate); k <= Math.floor(t * rate); k++) { const age = t - k / rate; if (age < 0 || age > life) continue; const u = age / life, hy = hash(k, 5, 7), x = g.x + hash(k, 3, 9) * g.w, y = g.y + hy * g.h, r = (4 + 14 * hy) * U * E.out(u);
          c.strokeStyle = css(g.color, .5 * (1 - u)); c.beginPath(); c.ellipse(x, y, r, r * .28, 0, 0, 6.283); c.stroke(); } }
      // snow sliding off a ledge
      for (const s of slides) { if (s.layer !== i) continue; const q = slideAt(s, t); if (q.a <= 0) continue;
        if (q.phase !== 'land' || q.τ2 < .5) { const τ = Math.max(0, t - s.at), br = q.phase === 'land' ? s.fallT : τ;    // the pieces part as it falls
          for (let n = 0; n < 3; n++) { const ox = (n - 1) * s.w * (.55 + 1.4 * br), oy = (n === 1 ? -1 : 1) * s.w * .15 * br * 3, sz = s.w * (n === 1 ? 1.05 : .72);
            c.save(); c.translate(q.x + ox, q.y + oy); c.rotate(q.rot * (n === 1 ? 1 : n ? 1.6 : -1.3)); c.scale(q.sx || 1, q.sy); c.globalAlpha = q.phase === 'land' ? 1 - q.τ2 / .5 : 1; c.drawImage(clumps[n], -sz, -sz * .9, sz * 2, sz * 2); c.restore(); } }
        if (q.phase === 'fall') for (let k = 1; k <= 4; k++) { const τ = Math.max(0, t - s.at - k * .05), y = s.L.y + .5 * G * τ * τ, r = s.w * (.5 - k * .06); c.globalAlpha = .25 - k * .05; c.drawImage(puffSpr, q.x - r - 12 * U * k * .05, y - r - s.w * .3, r * 2, r * 2); }
        if (q.phase === 'land') for (const pf of s.puffs) { const τ = q.τ2; if (τ > pf.d) continue; const u = τ / pf.d, d = pf.v * pf.d * E.out(u) * .5, r = pf.s * (1 + 1.5 * u);
          c.globalAlpha = .7 * (1 - u) ** 1.4; c.drawImage(puffSpr, q.x + Math.cos(pf.a) * d - r, q.y + Math.sin(pf.a) * d * .6 - r, r * 2, r * 2); }
        c.globalAlpha = 1; }
      // passing lights
      for (const s of sweeps) { if (s.layer !== i) continue; const q = sweepAt(s, t); if (!q) continue; c.globalCompositeOperation = 'screen';
        const rx = (s.r ?? 260) * U, ry = rx * (s.flat ?? .32); c.save(); c.translate(q.x, q.y); c.scale(1, ry / rx); const g = c.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, css(s.color, q.a)); g.addColorStop(1, css(s.color, 0)); c.fillStyle = g; c.fillRect(-rx, -rx, rx * 2, rx * 2); c.restore();
        c.globalCompositeOperation = 'source-over'; }
      // weather buckets that sit after this layer
      c.setTransform(SC, 0, 0, SC, 0, 0);
      for (const d of weather.depths) if (bucketAt[d] === i) weather.draw(c, t, d, cam, litFlakes);
    });
    // grade
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
    if (gr.bloom) { blx.globalCompositeOperation = 'copy'; blx.filter = `blur(${3}px)`; blx.drawImage(canvas, 0, 0, bl.width, bl.height); blx.filter = 'none';
      c.globalCompositeOperation = 'screen'; c.globalAlpha = gr.bloom; c.imageSmoothingQuality = 'high'; c.drawImage(bl, 0, 0, canvas.width, canvas.height); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    if (gr.vignette) { c.globalCompositeOperation = 'multiply'; c.drawImage(vign, 0, 0); c.globalCompositeOperation = 'source-over'; }
    if (gr.grain) { c.globalCompositeOperation = 'overlay'; c.globalAlpha = gr.grain; c.fillStyle = grainPat; c.fillRect(0, 0, canvas.width, canvas.height); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    drawWords(t);
    if (Q.get('debug')) { c.setTransform(SC, 0, 0, SC, 0, 0); c.font = `500 ${22 * U}px monospace`; c.fillStyle = '#fff'; c.fillText(`t ${t.toFixed(2)}  cam ${cam.x.toFixed(1)},${cam.y.toFixed(1)} ×${cam.zoom.toFixed(3)}`, 20, 34 * U); }
    c.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ── contract ──
  const lightScreen = (id, t) => { const L = lights.find(l => l.id === id); const cam = camAt(t); const [x, y] = toScreen(layers[L.layer].par, cam, L.x, L.y); return { x, y, level: lightLevel(L, t), r: L.r }; };
  Object.assign(window, {
    seek, DURATION, FPS, SIZE: [W, H],
    filmInfo: () => ({
      title: cfg.title, kicker: cfg.kicker, caption: cfg.caption, lang, key: cfg.key || 'night', duration: DURATION, fps: FPS, loop, size: [W, H], layout: W >= H ? 'wide' : 'tall',
      layers: layers.map(l => ({ name: l.name, par: l.par, strokes: l.strokes })), strokes,
      lights: lights.map(l => ({ id: l.id, kind: l.kind, layer: l.layer, flutters: l.flutters.length })), windows: reg.windows.length, toggles: toggles.map(l => l.slice()),
      ledges: Object.keys(reg.ledges), steam: reg.steam.length, grounds: reg.grounds.length,
      weather: { kind: weather.kind, counts: Object.fromEntries(weather.depths.map(d => [d, weather.count ? weather.count(d) : 0])), after: bucketAt },
      events: events.map(e => ({ ...e })), slides: slides.map(s => ({ at: s.at, ant: s.ant, fallT: s.fallT, ledge: s.ledge })), wordsAt: words ? words.at : null,
      camera: camKeys.map(k => ({ ...k })),
    }),
    __film: {
      fontsOk, U, texts: () => texts.slice(), camAt, lightScreen, lightLevel: (id, t) => lightLevel(lights.find(l => l.id === id), t),
      winLevel, slideAt: (i, t) => slideAt(slides[i], t), flakes: (t, d) => weather.flakes(t, d, camAt(t)),
      layerScreen: (name, t, x, y) => toScreen(layers[layerIndex(name)].par, camAt(t), x, y),
      layout: { W, H, PX, PY, scale: SC },
    },
  });
  const t0 = Q.get('t');
  seek(t0 != null ? +t0 : 0);
  window.__ready = true;
  if (Q.get('render')) return;
  // live player: click / space pauses, ← → a second
  let playing = t0 == null, clock = t0 != null ? +t0 : 0, last = performance.now();
  const tick = now => { if (playing) { clock += (now - last) / 1000; if (clock > DURATION + (loop ? 0 : 1)) clock = 0; seek(Math.min(clock, DURATION)); } last = now; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  const toggle = () => { playing = !playing; };
  canvas.addEventListener('click', toggle);
  addEventListener('keydown', e => {
    if (e.code === 'Space') { e.preventDefault(); toggle(); }
    if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') { clock = clamp(clock + (e.code === 'ArrowRight' ? 1 : -1), 0, DURATION - .001); seek(clock); }
  });
}
