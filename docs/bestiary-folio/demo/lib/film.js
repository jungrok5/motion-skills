// bestiary-folio · film.js — the engine: a folio is a list of layers, each inked in its own window of time, on Rune's
// paper, with the creature drawn from a rig. A frame is a pure function of t (seek in any order, same pixels), so the
// same page plays live and renders to MP4. mount() gives the page its contract:
//   window.READY / __ready, DURATION, FPS, seek(t), showCast(i), __folio.report(), __principles.track()
// Query: ?render=1 (no loop, no UI) · ?scale=.5 · ?t=12 (start there) · ?still (hold, no play) · ?cast (the cast sheet)
import { createPaper } from './rune/paper.js';
import { seeded } from './rune/random.js';
import { createQuill } from './quill.js';
import { nib, FONT, INK } from './folio.js';
import { audit } from './principles.js';

export const W = 1920, H = 1080;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

export class Folio {
  // o: { title, duration, fps, paper (tint), pigments ({ name: [base, shade, light] }), layers, actor, textBox, frameBox }
  // layer: { id, ink: [t0, t1] | null, draw(q, t, folio), still?: true (cache once inked), nib?: true,
  //          lines?: [a, b], fills?: [a, b], one?: true (edge then fill, shape by shape) }
  constructor(o) {
    Object.assign(this, { title: 'Folio', fps: 30, duration: 24, paper: '#fbf0d8', pigments: {}, layers: [], actor: null, textBox: null, frameBox: [46, 46, 1874, 1034] }, o);
    this._q = new WeakMap(); this._paper = new WeakMap(); this._cache = new Map();
  }
  quill(ctx, base) {
    let q = this._q.get(ctx);
    if (!q || q.base !== base) { q = createQuill(ctx, this.pigments, { base }); q.base = base; this._q.set(ctx, q); }
    return q;
  }
  // when the creature wakes (the first beat) — everything before it is inking
  get inked() { return Math.max(...this.layers.filter((l) => l.ink).map((l) => l.ink[1])); }

  layerU(L, t) { return L.ink ? clamp((t - L.ink[0]) / (L.ink[1] - L.ink[0])) : 1; }

  cached(L, scale) {
    const key = `${L.id}@${scale}`;
    if (this._cache.has(key)) return this._cache.get(key);
    const c = document.createElement('canvas'); c.width = Math.round(W * scale); c.height = Math.round(H * scale);
    const cx = c.getContext('2d'); cx.setTransform(scale, 0, 0, scale, 0, 0);
    const q = createQuill(cx, this.pigments, { base: scale });
    q.ink(L.id, 1, () => L.draw(q, Infinity, this), L);
    this._cache.set(key, c); return c;
  }

  render(ctx, t, { scale = 1, showNib = true, cache = true } = {}) {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    const q = this.quill(ctx, scale);
    let paper = this._paper.get(ctx);
    if (!paper) { paper = createPaper(ctx, this.paper); this._paper.set(ctx, paper); }
    paper.draw(W, H);
    age(ctx);
    let tip = null;
    q.extents.length = 0;
    for (const L of this.layers) {
      const u = this.layerU(L, t);
      if (u <= 0) continue;
      if (L.still && u >= 1 && cache) {
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(this.cached(L, scale), 0, 0); ctx.restore();
        continue;
      }
      if (L.nib) q.clearTip();
      q.ink(L.id, u, () => L.draw(q, t, this), L);
      if (L.nib && u < 1 && q.tip) tip = q.tip;
    }
    paper.weather(W, H);
    if (tip && showNib) nib(q, tip.x, tip.y);
    this.lastTip = tip;
    return q;
  }
}

// the page darkens a little toward its edges and has a few foxing spots (fixed; seeded)
let FOX = null;
function age(ctx) {
  ctx.save();
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 1.05);
  g.addColorStop(0, 'rgba(120,84,40,0)'); g.addColorStop(1, 'rgba(120,84,40,0.22)');
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (!FOX) { const r = seeded('foxing'); FOX = Array.from({ length: 14 }, () => [r(0, W), r(0, H), r(6, 30), r(0.03, 0.08)]); }
  for (const [x, y, rr, a] of FOX) { const f = ctx.createRadialGradient(x, y, 0, x, y, rr); f.addColorStop(0, `rgba(150,100,50,${a})`); f.addColorStop(1, 'rgba(150,100,50,0)'); ctx.fillStyle = f; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
  ctx.restore();
}

// ---------- the creature ----------
// actor: { place: { x, y, s }, pose(t) → channels, draw(q, pose, t) (local: origin on the ground under the body, y up
// is negative, faces where the brief says), lim: { channel: [lo, hi] }, length (body length px, for the meter),
// root, planted: [{ point, t0, t1 }], beats: [{ name, t0, t1, point, big }], rest: [{ t0, t1, alive? }],
// chains: [[driver, follower, anchor?]], impacts: [t], cast: [{ label, t }] }
export function actorLayer(actor, ink, extra = {}) {
  return { id: 'actor', ink, lines: [0, 0.65], fills: [0.3, 1], ...extra, draw: (q, t) => placeActor(q, actor, actor.pose(t), t) };
}
export function placeActor(q, actor, pose, t, { flip = false, x, y, s } = {}) {
  const p = actor.place, sc = s ?? p.s ?? 1;
  q.at(x ?? p.x, y ?? p.y, 0, () => actor.draw(q, pose, t), flip ? -sc : sc, sc);
}

function measurer(folio) {
  if (folio._mq) return folio._mq;
  const c = document.createElement('canvas'); c.width = c.height = 4;
  folio._mq = createQuill(c.getContext('2d'), folio.pigments, { base: 1 });
  return folio._mq;
}
export function marksAt(folio, t) {
  const a = folio.actor, mq = measurer(folio);
  mq.ctx.setTransform(1, 0, 0, 1, 0, 0);
  return mq.measure(() => placeActor(mq, a, a.pose(t), t));
}
export function principlesTrack(folio, fps = 60) {
  const a = folio.actor; if (!a) return null;
  const t0 = folio.inked, t1 = folio.duration, n = Math.round((t1 - t0) * fps) + 1, points = {};
  for (let i = 0; i < n; i++) {
    const m = marksAt(folio, t0 + i / fps);
    for (const k of a.points || Object.keys(m)) (points[k] ||= []).push(m[k] ? [m[k][0], m[k][1]] : [0, 0]);
  }
  const sh = (list = []) => list.map((b) => ({ ...b, t0: b.t0 - t0, t1: b.t1 - t0 }));
  return { fps, scale: a.length || 100, root: a.root, points, beats: sh(a.beats), planted: sh(a.planted), rest: sh(a.rest), chains: a.chains || [], impacts: (a.impacts || []).map((t) => t - t0) };
}
export function rigReport(folio, fps = 30) {
  const a = folio.actor; if (!a?.lim) return { violations: [], frames: 0 };
  const v = []; let frames = 0;
  for (let t = 0; t <= folio.duration; t += 1 / fps, frames++) {
    const p = a.pose(t);
    for (const [c, [lo, hi]] of Object.entries(a.lim)) if (p[c] < lo - 1e-6 || p[c] > hi + 1e-6) v.push({ t: +t.toFixed(2), channel: c, value: +p[c].toFixed(3), lim: [lo, hi] });
  }
  return { violations: v, frames };
}

// ---------- the cast sheet: every listed pose, facing as drawn and mirrored ----------
export function drawCast(folio, ctx, i, scale = 1) {
  const a = folio.actor; if (!a?.cast) return null;
  const n = a.cast.length * 2; if (i >= n) return null;
  const c = a.cast[i >> 1], flip = !!(i & 1);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const q = folio.quill(ctx, scale);
  let paper = folio._paper.get(ctx); if (!paper) { paper = createPaper(ctx, folio.paper); folio._paper.set(ctx, paper); }
  paper.draw(W, H);
  const pose = a.pose(c.t);
  q.ink('cast', 1, () => {
    q.line([200, 900, 1720, 900], INK, 1.4, 0.6);
    placeActor(q, a, pose, c.t, { flip, x: W / 2, y: 900, s: a.castScale || 1.6 });
    q.text(`${c.label} · ${flip ? 'mirrored' : 'as drawn'} · t ${c.t}`, W / 2, 120, { font: `600 44px ${FONT}`, align: 'center' });
  });
  paper.weather(W, H);
  return `${c.label} (${flip ? 'mirrored' : 'as drawn'})`;
}

// ---------- the page ----------
export async function mount(folio) {
  const qs = new URLSearchParams(location.search);
  const RENDER = qs.has('render'), STILL = qs.has('still'), CAST = qs.has('cast');
  const scale = +(qs.get('scale') || 1);
  const fonts = [
    new FontFace('Folio Serif', `url(${new URL('./fonts/SourceSerif4-Variable.woff2', import.meta.url)})`, { weight: '200 900', style: 'normal' }),
    new FontFace('Folio Serif', `url(${new URL('./fonts/SourceSerif4-Italic-Variable.woff2', import.meta.url)})`, { weight: '200 900', style: 'italic' }),
  ];
  for (const f of fonts) { await f.load(); document.fonts.add(f); }
  await document.fonts.ready;

  document.title ||= folio.title;
  const st = document.createElement('style');
  st.textContent = `html,body{margin:0;height:100%;background:#2a221c;overflow:hidden}
#frame{position:absolute;inset:0;margin:auto;max-width:100vw;max-height:100vh;width:auto;height:auto;aspect-ratio:16/9;display:block}
.bf-hint{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);font:500 13px/1.3 ${FONT};color:#f4e6c8;background:#0008;padding:6px 12px;border-radius:14px;opacity:.85;pointer-events:none}
@media (max-aspect-ratio:16/9){#frame{width:100vw;height:auto}}@media (min-aspect-ratio:16/9){#frame{height:100vh;width:auto}}`;
  document.head.appendChild(st);
  const canvas = document.createElement('canvas');
  canvas.id = 'frame'; canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
  canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', folio.title + (folio.alt ? ' — ' + folio.alt : ''));
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  window.DURATION = folio.duration; window.FPS = folio.fps;
  window.seek = (t) => { folio.render(ctx, clamp(t, 0, folio.duration), { scale }); return t; };
  window.showCast = (i) => drawCast(folio, ctx, i, scale);
  window.__folio = {
    folio,
    marksAt: (t) => marksAt(folio, t),
    tipAt: (t) => { folio.render(ctx, t, { scale }); return folio.lastTip; },
    report: () => ({ title: folio.title, duration: folio.duration, fps: folio.fps, inked: folio.inked, layers: folio.layers.map((l) => ({ id: l.id, ink: l.ink, still: !!l.still, nib: !!l.nib })), textBox: folio.textBox, frameBox: folio.frameBox, rig: rigReport(folio), hasActor: !!folio.actor, cast: folio.actor?.cast?.length || 0 }),
    extents: (t = folio.duration) => { const q = folio.render(ctx, t, { scale, cache: false }); return q.extents.map((e) => ({ ...e })); },
  };
  window.__principles = { fps: 60, track: () => principlesTrack(folio, 60) };

  const t0 = +(qs.get('t') || 0);
  if (CAST) window.showCast(+(qs.get('cast') || 0)); else window.seek(RENDER || STILL ? t0 : t0);
  window.READY = window.__ready = true;
  if (RENDER || STILL || CAST) return;

  // live: play, hold the finished page, play again. Space pauses, R restarts; reduced motion shows the finished page.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hint = document.createElement('div'); hint.className = 'bf-hint';
  hint.textContent = reduce ? 'Reduced motion: the finished folio. Click to play.' : 'Click or Space to pause · R to restart';
  document.body.appendChild(hint); setTimeout(() => (hint.style.opacity = 0), 4000);
  let playing = !reduce, start = performance.now() - t0 * 1000, at = reduce ? folio.duration : t0;
  if (reduce) window.seek(at);
  const HOLD = 2.5;
  const tick = (now) => {
    if (playing) { at = ((now - start) / 1000) % (folio.duration + HOLD); window.seek(Math.min(at, folio.duration)); }
    requestAnimationFrame(tick);
  };
  const toggle = () => { playing = !playing; if (playing) start = performance.now() - (at >= folio.duration ? 0 : at) * 1000; };
  canvas.addEventListener('click', toggle);
  addEventListener('keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); toggle(); } if (e.key === 'r' || e.key === 'R') { start = performance.now(); playing = true; } });
  requestAnimationFrame(tick);
}
