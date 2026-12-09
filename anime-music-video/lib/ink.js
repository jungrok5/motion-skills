// anime-music-video · ink.js — the cel-ink kit: tapered brush lines, outlines whose weight follows the light, two-tone cel
// fills with a rim, hatching, screentone, dry brush, splatter, speed and focus lines, impact frames.
// All drawing is in stage units on a Canvas 2D context; R = rng(seed) wherever something varies, so a call is repeatable.
import { clamp, lerp, rng, hash, noise2, smoothPath, lengths, trace, TAU, rgba, mix } from './core.js';

export const INK = '#1a1418';

// a tapered stroke along polyline P: half width w at its belly, profile prof(u) (default: thin → full → thin),
// o.wob = edge wobble (stage px), o.seed, o.min = narrowest half width (.15 px; pass 0 inside a scaled context). Drawn as one filled polygon, so it can be any colour or alpha.
export function taper(ctx, P, w, col = INK, o = {}) {
  if (P.length < 2) return;
  const L = lengths(P), T = L[L.length - 1] || 1, prof = o.prof || (u => Math.pow(Math.sin(Math.PI * clamp(u * (o.head ?? .82) + (1 - (o.head ?? .82)) * u * u)), o.sharp ?? .55));
  const left = [], right = [], s = o.seed || 0, wob = o.wob || 0;
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    const u = L[i] / T, ww = Math.max(o.min ?? .15, w * prof(u) * (1 + (wob ? (noise2(L[i] * .05, s * 7.1) - .5) * wob : 0)));
    left.push([P[i][0] - dy / d * ww, P[i][1] + dx / d * ww]); right.push([P[i][0] + dy / d * ww, P[i][1] - dx / d * ww]);
  }
  ctx.fillStyle = col; trace(ctx, left.concat(right.reverse())); ctx.fill();
}

// an outline whose weight follows the light: thicker on the shadow side and underneath, thinner where light hits.
// P = closed (or open) polygon, w = base half width, light = [lx, ly] screen direction TO the light (y down).
// o.broken = 0..1 fraction of tiny gaps (dry, hand-inked), o.closed (default true), o.seed
export function outline(ctx, P, w, col = INK, light = [-.6, -.8], o = {}) {
  const n = P.length, closed = o.closed !== false; if (n < 2) return;
  const ccw = signArea(P) > 0 ? 1 : -1, R = rng(o.seed || 7);
  const W = P.map((p, i) => {
    const a = P[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = P[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    let nx = (b[1] - a[1]) * ccw, ny = -(b[0] - a[0]) * ccw; const d = Math.hypot(nx, ny) || 1; nx /= d; ny /= d;  // outward normal (y down)
    const lit = nx * light[0] + ny * light[1];
    return w * clamp(1 - .55 * lit + .25 * Math.max(0, ny), .35, 1.7);
  });
  // ribbons between consecutive points, joined by round dots — robust for any shape
  ctx.fillStyle = col;
  const gap = o.broken || 0;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    if (gap && hash(i, o.seed || 0, 31) < gap * .25) continue;
    const a = P[i], b = P[(i + 1) % n], wa = W[i], wb = W[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
    ctx.beginPath(); ctx.moveTo(a[0] + nx * wa, a[1] + ny * wa); ctx.lineTo(b[0] + nx * wb, b[1] + ny * wb); ctx.lineTo(b[0] - nx * wb, b[1] - ny * wb); ctx.lineTo(a[0] - nx * wa, a[1] - ny * wa); ctx.fill();
    ctx.beginPath(); ctx.arc(b[0], b[1], wb, 0, TAU); ctx.fill();
  }
  if (!closed) { // pointed ends
    const e = (p, q, w0) => { ctx.beginPath(); ctx.arc(p[0], p[1], w0 * .6, 0, TAU); ctx.fill(); };
    e(P[0], P[1], W[0]);
  }
  void R;
}
const signArea = P => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s; };

// cel fill: base colour, then a hard shadow on the side away from the light — the shape minus itself shifted toward the
// light by k (stage px); o.mid = a hot spot nearest the light. A back light's rim is rim() on top.
// shapes: one polygon or an array of polygons (drawn as one union). light = screen direction TO the light.
export function cel(ctx, shapes, base, shadow, light = [-.6, -.8], k = 20, o = {}) {
  const S = Array.isArray(shapes[0][0]) ? shapes : [shapes];
  const path = (dx = 0, dy = 0) => { ctx.beginPath(); for (const P of S) { P.forEach((p, i) => i ? ctx.lineTo(p[0] + dx, p[1] + dy) : ctx.moveTo(p[0] + dx, p[1] + dy)); ctx.closePath(); } };
  ctx.save();
  path(); ctx.fillStyle = shadow; ctx.fill(); ctx.clip();
  const l = Math.hypot(light[0], light[1]) || 1;
  path(light[0] / l * k, light[1] / l * k); ctx.fillStyle = base; ctx.fill();
  if (o.mid) { path(light[0] / l * k * 2.2, light[1] / l * k * 2.2); ctx.fillStyle = o.mid; ctx.fill(); }   // a hot spot nearest the light
  ctx.restore();
}
// rim light alone, on top of whatever is drawn: a band rk wide along the edge facing rimDir, over the UNION of the shapes
// (drawn through an offscreen mask so overlapping shapes give one clean edge)
export function rim(ctx, shapes, col, rimDir, rk = 5, a = 1) {
  const S = Array.isArray(shapes[0][0]) ? shapes : [shapes], l = Math.hypot(rimDir[0], rimDir[1]) || 1, dx = rimDir[0] / l * rk, dy = rimDir[1] / l * rk;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const P of S) for (const [x, y] of P) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const m = ctx.getTransform(), sc = Math.hypot(m.a, m.b) || 1, pad = rk + 4, w = Math.ceil((x1 - x0 + 2 * pad) * sc), h = Math.ceil((y1 - y0 + 2 * pad) * sc);
  if (w < 2 || h < 2 || w * h > 2.2e7) return;
  const c = _scratch2(w, h), x = c.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, h);
  x.setTransform(sc, 0, 0, sc, (pad - x0) * sc, (pad - y0) * sc);
  const path = (ox, oy) => { x.beginPath(); for (const P of S) { P.forEach((p, i) => i ? x.lineTo(p[0] + ox, p[1] + oy) : x.moveTo(p[0] + ox, p[1] + oy)); x.closePath(); } };
  x.fillStyle = '#fff'; path(0, 0); x.fill();
  x.globalCompositeOperation = 'destination-out'; path(-dx, -dy); x.fill();
  x.globalCompositeOperation = 'source-in'; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = col; x.fillRect(0, 0, w, h);
  ctx.save(); ctx.globalAlpha *= a; ctx.drawImage(c, 0, 0, w, h, x0 - pad, y0 - pad, w / sc, h / sc); ctx.restore();
}
let _scr2 = null;
function _scratch2(w, h) { if (!_scr2) _scr2 = document.createElement('canvas'); if (_scr2.width < w || _scr2.height < h) { _scr2.width = Math.max(_scr2.width, w); _scr2.height = Math.max(_scr2.height, h); } return _scr2; }

// parallel hatching inside a shape (shadow texture on cloth, cheeks, rock): angle radians, gap and line width in stage px
export function hatch(ctx, shape, ang, gap, lw, col = INK, o = {}) {
  ctx.save(); trace(ctx, shape); ctx.clip();
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of shape) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = Math.hypot(x1 - x0, y1 - y0) / 2 + gap, c = Math.cos(ang), s = Math.sin(ang), R = rng(o.seed || 3);
  ctx.strokeStyle = col; ctx.lineCap = 'round';
  for (let d = -r; d <= r; d += gap) {
    const j = (R() - .5) * gap * .3, len = r * (o.ragged ? .55 + R() * .45 : 1);
    ctx.lineWidth = lw * (.7 + R() * .6); ctx.beginPath();
    ctx.moveTo(cx - c * len - s * (d + j), cy - s * len + c * (d + j)); ctx.lineTo(cx + c * len - s * (d + j), cy + s * len + c * (d + j)); ctx.stroke();
  }
  ctx.restore();
}

// screentone: a dot pattern (manga grey) clipped to a shape. dot = radius, gap = spacing (stage px), ang = screen angle
const _tones = new Map();
export function tone(ctx, shape, dot = 2.2, gap = 8, col = INK, ang = .785) {
  const key = `${dot}|${gap}|${col}`; let pat = _tones.get(key);
  if (!pat) {
    const c = document.createElement('canvas'), n = Math.max(2, Math.round(gap)); c.width = c.height = n;
    const x = c.getContext('2d'); x.fillStyle = col; x.beginPath(); x.arc(n / 2, n / 2, dot, 0, TAU); x.fill();
    for (const [a, b] of [[0, 0], [n, 0], [0, n], [n, n]]) { x.beginPath(); x.arc(a, b, dot * .0, 0, TAU); x.fill(); }
    pat = c; _tones.set(key, pat);
  }
  ctx.save(); if (shape) { trace(ctx, shape); ctx.clip(); }
  const p = ctx.createPattern(pat, 'repeat'); p.setTransform(new DOMMatrix().rotate(ang * 180 / Math.PI));
  ctx.fillStyle = p; ctx.fillRect(-4000, -4000, 12000, 12000); ctx.restore();
}

// dry brush: a stroke made of bristles that skip where the brush runs dry (flying white). P polyline, w half width.
export function dry(ctx, P, w, col = INK, o = {}) {
  const R = rng(o.seed || 11), n = o.hairs || Math.max(5, Math.round(w * 1.2)), dryness = o.dry ?? .45, sm = P.length > 2 ? P : P;
  const L = lengths(sm), T = L[L.length - 1] || 1;
  ctx.strokeStyle = col; ctx.lineCap = 'round';
  for (let h = 0; h < n; h++) {
    const off = (h / (n - 1) - .5) * 2, lw = w / n * (1.6 + R() * 1.4), ph = R() * 50, runOut = 1 - dryness * (.3 + .7 * Math.abs(off)) * R();
    ctx.lineWidth = lw; ctx.beginPath(); let pen = false;
    for (let i = 0; i < sm.length; i++) {
      const u = L[i] / T, a = sm[Math.max(0, i - 1)], b = sm[Math.min(sm.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
      const taperW = Math.sin(Math.PI * clamp(.06 + u * .94)) ** .4, x = sm[i][0] - dy / d * off * w * taperW, y = sm[i][1] + dx / d * off * w * taperW;
      const inked = u < runOut && noise2(L[i] * .04 + ph, h) > dryness * .55 * u;
      if (inked) { if (!pen) { ctx.moveTo(x, y); pen = true; } else ctx.lineTo(x, y); } else pen = false;
    }
    ctx.stroke();
  }
}

// ink splatter around a point: drops and a few streaks
export function splat(ctx, x, y, r, col = INK, seed = 1, n = 24) {
  const R = rng(seed); ctx.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, d = r * Math.pow(R(), .6), s = Math.max(.6, r * .07 * (1 - d / r) * (.4 + R()));
    ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, s * (1 + R() * 1.5), s, a, 0, TAU); ctx.fill();
  }
}

// speed lines: parallel streaks across a box (motion along ang), density n, moving with t
export function speedLines(ctx, box, ang, t, o = {}) {
  const [x, y, w, h] = box, R = rng(o.seed || 5), n = o.n || 40, c = Math.cos(ang), s = Math.sin(ang), col = o.col || INK, sp = o.speed ?? 2400;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const cx = x + w / 2, cy = y + h / 2, r = Math.hypot(w, h) / 2;
  for (let i = 0; i < n; i++) {
    const d = (R() * 2 - 1) * r, len = r * (.25 + R() * .6), ph = ((R() * 3 + t * sp / r * (.7 + R() * .6)) % 3) - 1.5, along = ph * r;
    const px = cx + c * along - s * d, py = cy + s * along + c * d, lw = (o.w || 3) * (.4 + R());
    taper(ctx, [[px - c * len / 2, py - s * len / 2], [px + c * len / 2, py + s * len / 2]], lw, o.alpha ? rgba(col, o.alpha) : col);
  }
  ctx.restore();
}

// focus lines: radial wedges from the frame edge toward (cx, cy), leaving a clear centre of radius r0 (manga / impact)
export function focusLines(ctx, cx, cy, r0, t, o = {}) {
  const R = rng((o.seed || 9) + Math.floor(t * (o.fps || 12)) * 131), n = o.n || 90, col = o.col || INK, R1 = o.r1 || 2400;
  ctx.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const a = (i + R() * .8) / n * TAU, w = (o.w || .012) * (.3 + R() * 1.4), r = r0 * (1 + R() * (o.ragged ?? .45));
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.lineTo(cx + Math.cos(a - w) * R1, cy + Math.sin(a - w) * R1); ctx.lineTo(cx + Math.cos(a + w) * R1, cy + Math.sin(a + w) * R1); ctx.fill();
  }
}

// impact frames: post-process the whole canvas. mode 'invert' | 'black' (posterised: ink on one flat colour) | 'red' | 'white'.
// call on the film's real canvas context with its pixel size (g.impact(mode) does this for you).
export function impactFrame(ctx, cw, ch, mode = 'invert', col = '#d41f2a') {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  const c = ctx.canvas;
  if (mode === 'invert') { ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cw, ch); }
  else {
    const tmp = _scratch(cw, ch), x = tmp.getContext('2d', { willReadFrequently: true });
    x.globalCompositeOperation = 'copy'; x.filter = 'grayscale(1) contrast(9) brightness(1.15)'; x.drawImage(c, 0, 0); x.filter = 'none';
    const bg = mode === 'black' ? '#0b0a0c' : mode === 'white' ? '#f6f1e6' : col, fg = mode === 'black' ? '#f4eee2' : '#0d0b0c';
    // ink = the dark parts; paint the flat colour, then the ink through the luminance mask
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = bg; ctx.fillRect(0, 0, cw, ch);
    x.globalCompositeOperation = 'difference'; x.fillStyle = '#fff'; if (mode !== 'black') x.fillRect(0, 0, cw, ch);   // dark → white
    x.globalCompositeOperation = 'source-over';
    // luminance → alpha
    const d = x.getImageData(0, 0, cw, ch), a = d.data, [r, g, b] = hexRGB(fg);
    for (let i = 0; i < a.length; i += 4) { const v = a[i]; a[i] = r; a[i + 1] = g; a[i + 2] = b; a[i + 3] = v > 128 ? 255 : 0; }
    x.putImageData(d, 0, 0); ctx.drawImage(tmp, 0, 0);
  }
  ctx.restore();
}
let _scr = null;
function _scratch(w, h) { if (!_scr || _scr.width !== w || _scr.height !== h) { _scr = document.createElement('canvas'); _scr.width = w; _scr.height = h; } return _scr; }
export const hexRGB = h => { let s = h.replace('#', ''); if (s.length === 3) s = [...s].map(c => c + c).join(''); const n = parseInt(s, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };

// a soft round glow (additive-looking): screen-blended radial gradient
export function glow(ctx, x, y, r, col, a = 1, op = 'screen') {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(.35, rgba(col, a * .45)); g.addColorStop(1, rgba(col, 0));
  ctx.save(); ctx.globalCompositeOperation = op; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
}

// a smooth closed blob through control points (for cel shapes drawn by hand: smoke, cloth, rocks)
export const blob = (pts, n = 6) => smoothPath(pts, n, true);
// a wobbly circle as a polygon (seeded): radius r, irregularity k
export function ring(x, y, r, k = .12, seed = 1, n = 28, ry = r) {
  return Array.from({ length: n }, (_, i) => { const a = i / n * TAU, m = 1 + (noise2(i * .7, seed * 3.3) - .5) * 2 * k; return [x + Math.cos(a) * r * m, y + Math.sin(a) * ry * m]; });
}
export { mix, lerp };
