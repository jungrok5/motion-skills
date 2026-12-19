// bestiary-folio · quill.js — the pen that inks a folio.
// Adapted from Inkloop Rune's pen (assets/rune/pen.js, MIT © 2026 Inkloop contributors — lib/rune/LICENSE): the same
// broken trace, the same grain stream, the same shape · line · oval · dot · band · hatch · at, and pencil-tile pigments.
// What this file adds: (1) inking — inside q.ink(id, u, draw) every shape is numbered in the order it is drawn and the
// layer's progress u (0 → 1) inks the edges first (each stroke drawn along its own path) and lays the pigment second
// (each fill wiped in along the pencil's diagonal with a ragged front); (2) text and glyphs that ink the same way;
// (3) marks — named points read through the current transform, so a rig can be measured from what is drawn.
// A frame is a pure function of its inputs: no state is kept between calls except pigment tiles (built once).
import { hash } from './rune/random.js';
import { INK, IVORY, pigments } from './rune/pigment.js';

export { INK, IVORY };
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

export function createQuill(ctx, extra = {}, { base = 1 } = {}) {
  const paint = pigments(ctx, extra);
  let grain = 1;
  let mode = 'draw'; // 'draw' | 'count' (number the shapes, draw nothing) | 'measure' (marks only)
  let rv = null; // inking: { u, lines, fills, one, weights and their running sums } — null = fully drawn
  let k = 0; // the shape counter inside the current ink layer
  let tip = null; // the newest stroke still being inked: { x, y, a } in virtual px (for the nib)
  const marks = {};
  const extents = []; // where each finished line of text sits (virtual px), for the layout check

  function seed(value) { grain = hash(value); }
  function scratch() { grain = (Math.imul(grain, 1664525) + 1013904223) | 0; return grain / 2147483648; }

  // The Rune trace, collected as points (same steps, same grain) so a stroke can stop part way.
  function points(path, rough) {
    if (!Array.isArray(path) || !Number.isFinite(path[0]) || !Number.isFinite(path[1]))
      throw new TypeError('Start a path with an x, y pair.');
    let x = path[0], y = path[1];
    const out = [[x, y]];
    for (let i = 2; i < path.length;) {
      const segment = path[i++];
      const size = Array.isArray(segment) ? segment.length : 0;
      if (Array.isArray(segment) && ((size !== 4 && size !== 6) || !segment.every(Number.isFinite)))
        throw new TypeError('Use four numbers for a quadratic curve or six for a cubic.');
      const u = size ? segment[size - 2] : segment;
      const v = size ? segment[size - 1] : path[i++];
      if (!Number.isFinite(u) || !Number.isFinite(v)) throw new TypeError('Supply finite x, y pairs for each line.');
      const length = Math.abs(u - x) + Math.abs(v - y);
      const steps = size
        ? Math.max(5, Math.ceil((length + Math.abs(x - segment[0]) + Math.abs(y - segment[1])) / 4.6))
        : Math.ceil(length / 3.1);
      if (steps > 16384) throw new RangeError('Divide long segments into shorter strokes.');
      for (let j = 1; j < steps; j++) {
        const t = j / steps, a = 1 - t;
        let px = a * x + t * u, py = a * y + t * v;
        if (size === 4) {
          px = a * a * x + 2 * a * t * segment[0] + t * t * u;
          py = a * a * y + 2 * a * t * segment[1] + t * t * v;
        } else if (size === 6) {
          px = a * a * a * x + 3 * a * a * t * segment[0] + 3 * a * t * t * segment[2] + t * t * t * u;
          py = a * a * a * y + 3 * a * a * t * segment[1] + 3 * a * t * t * segment[3] + t * t * t * v;
        }
        out.push([px + scratch() * rough, py + scratch() * rough]);
      }
      out.push([u, v]);
      x = u; y = v;
    }
    return out;
  }
  const trace = (pts, closed) => {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    if (closed) ctx.closePath();
  };

  // Inking is one scribe's hand: shapes are inked in the order they are drawn, each taking time in proportion to how
  // long its edge is (on the edge clock) or how big its fill is (on the fill clock), measured on the page.
  const toVirtual = (x, y) => { const m = ctx.getTransform(); return [(m.a * x + m.c * y + m.e) / base, (m.b * x + m.d * y + m.f) / base]; };
  const scaleNow = () => { const m = ctx.getTransform(); return Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) / base; };
  const lengthOf = (pts) => { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return l * scaleNow(); };
  let wE = [], wF = []; // weights recorded by the count pass
  const progress = (i, clock, w, c) => {
    if (!rv) return 1;
    const [a, b] = rv[clock], u = clamp((rv.u - a) / (b - a)), x = u * rv[clock === 'lines' ? 'TE' : 'TF'];
    const wi = w[i] || 0, ci = c[i] || 0;
    return wi > 0 ? clamp((x - ci) / wi) : x >= ci ? 1 : 0;
  };
  // one clock (written lines): each shape inks its edge, then its fill, before the next begins
  const oneOf = (i, part) => {
    const x = clamp(rv.u) * rv.T1, c = rv.c1[i], a = rv.wE[i] || 0, b = rv.wF[i] || 0;
    if (part === 'e') return a > 0 ? clamp((x - c) / a) : x >= c ? 1 : 0;
    return b > 0 ? clamp((x - c - a) / b) : x >= c + a ? 1 : 0;
  };
  const edgeOf = (i) => (rv?.one ? oneOf(i, 'e') : progress(i, 'lines', rv?.wE, rv?.cE));
  const fillOf = (i) => (rv?.one ? oneOf(i, 'f') : progress(i, 'fills', rv?.wF, rv?.cF));

  // The pigment arrives along the pencil's diagonal (lower left → upper right) with a ragged front.
  function wipeClip(pts, f, idx) {
    const dx = 0.62, dy = -0.78, px = -dy, py = dx;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity, cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x; cy += y; }
    cx /= pts.length; cy /= pts.length;
    for (const [x, y] of pts) {
      const u = (x - cx) * dx + (y - cy) * dy, v = (x - cx) * px + (y - cy) * py;
      if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
    }
    const jag = (v) => Math.sin(v * 0.31 + idx * 1.7) * 2.2 + Math.sin(v * 0.83 + idx) * 1.1;
    const th = u0 - 4 + (u1 - u0 + 8) * f, back = u0 - 50;
    const P = (u, v) => [cx + u * dx + v * px, cy + u * dy + v * py];
    ctx.beginPath();
    let p = P(back, v0 - 6); ctx.moveTo(p[0], p[1]);
    for (let v = v0 - 6; v <= v1 + 6; v += 3) { p = P(th + (f < 1 ? jag(v) : 50), v); ctx.lineTo(p[0], p[1]); }
    p = P(back, v1 + 6); ctx.lineTo(p[0], p[1]);
    ctx.closePath();
    ctx.clip();
    if (f < 1) { const m = P(th, (v0 + v1) / 2 + (v1 - v0) * 0.3 * Math.sin(f * 9 + idx)), w = toVirtual(m[0], m[1]); return { x: w[0], y: w[1], a: -0.9, i: idx }; }
    return null;
  }

  function shape(path, fill, edge = INK, width = 1.54, rough = 0.53, opacity = 1) {
    const start = grain;
    grain = (start + 441) | 0;
    const pts = points(path, rough);
    grain = (Math.imul(start, 73829) + 2345) | 0;
    const idx = k++;
    if (mode === 'count') { const l = lengthOf(pts); wE[idx] = edge && width > 0 ? l : 0; wF[idx] = fill ? l * 0.8 : 0; return; }
    if (mode !== 'draw') return;
    const e = edge && width > 0 ? edgeOf(idx) : 0, f = fill ? fillOf(idx) : 0;
    if (e <= 0 && f <= 0) return;
    const before = ctx.globalAlpha;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalAlpha = before * opacity;
    try {
      if (fill && f > 0) {
        ctx.save();
        if (f < 1) { const front = wipeClip(pts, f, idx); if (front) tip = front; }
        trace(pts, true);
        ctx.fillStyle = paint(fill);
        ctx.fill();
        ctx.restore();
      }
      if (edge && width > 0 && e > 0) {
        ctx.lineWidth = width;
        ctx.strokeStyle = paint(edge);
        if (e >= 1) { trace(pts, !!fill); ctx.stroke(); }
        else {
          const all = fill ? [...pts, pts[0]] : pts, m = Math.max(2, Math.ceil(all.length * e));
          const part = all.slice(0, m);
          trace(part, false); ctx.stroke();
          const a = part[m - 1], b = part[Math.max(0, m - 2)];
          tip = { x: toVirtual(a[0], a[1])[0], y: toVirtual(a[0], a[1])[1], i: idx };
          const q = toVirtual(b[0], b[1]); tip.a = Math.atan2(tip.y - q[1], tip.x - q[0]);
        }
      }
    } finally { ctx.globalAlpha = before; }
  }

  function line(path, color = INK, width = 1.25, opacity = 1, rough = 0.46) { shape(path, null, color, width, rough, opacity); }

  function oval(x, y, rx, ry, fill, edge = INK, width = 1.43, rough = 0.39) {
    shape([
      x + rx, y,
      [x + rx * 1.04, y + ry * 0.61, x + rx * 0.48, y + ry, x, y + ry],
      [x - rx * 0.6, y + ry, x - rx, y + ry * 0.45, x - rx, y],
      [x - rx, y - ry * 0.6, x - rx * 0.54, y - ry, x, y - ry],
      [x + rx * 0.44, y - ry, x + rx, y - ry * 0.56, x + rx, y],
    ], fill, edge, width, rough);
  }

  function dot(x, y, rx, ry = rx, color = INK) { oval(x, y, rx, ry, color, null, 0, Math.min(0.31, rx * 0.16)); }

  function at(x, y, angle, draw, sx = 1, sy = sx) {
    if (Math.min(Math.abs(sx), Math.abs(sy)) < 0.005) return;
    ctx.save();
    try { ctx.translate(x, y); ctx.rotate(angle); ctx.scale(sx, sy); draw(); } finally { ctx.restore(); }
  }

  function band(x, y, u, v, width, color, edge = INK) {
    const a = Math.atan2(v - y, u - x);
    const dx = Math.sin(a) * width * 0.5, dy = -Math.cos(a) * width * 0.5;
    shape([x + dx, y + dy, u + dx * 0.83, v + dy * 0.83, u - dx * 0.81, v - dy * 0.81, x - dx, y - dy], color, edge, 1.32, 0.41);
  }

  function hatch(x, y, count, length, spacing, lean, color = INK, opacity = 0.67, width = 0.72) {
    for (let i = 0; i < count; i++) {
      const s = x + spacing * i;
      line([s, y + Math.sin(i), s + lean, y + length + Math.cos(i * 4) * 1.47], color, width, opacity, 0.36);
    }
  }

  // Text inks left to right as one stroke (the nib rides its front). font: a CSS font string.
  function text(str, x, y, { font = '600 28px "Folio Serif"', color = INK, align = 'left', opacity = 1 } = {}) {
    const idx = k++;
    if (mode === 'measure') return 0;
    ctx.save();
    ctx.font = font; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
    const w = ctx.measureText(str).width, x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    if (mode === 'count') { wE[idx] = w * 2.2 * scaleNow(); wF[idx] = 0; ctx.restore(); return w; }
    const e = edgeOf(idx);
    if (e > 0) {
      const size = parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] || 28);
      if (e < 1) {
        ctx.beginPath(); ctx.rect(x0 - 4, y - size * 1.3, w * e + 4, size * 1.8); ctx.clip();
        const [vx, vy] = toVirtual(x0 + w * e, y - size * 0.32); tip = { x: vx, y: vy, a: 0, i: idx };
      }
      ctx.globalAlpha *= opacity;
      ctx.fillStyle = paint(color);
      ctx.fillText(str, x, y);
      if (e >= 1) { const a = toVirtual(x0, y - size), b = toVirtual(x0 + w, y + size * 0.3); extents.push({ str, x0: a[0], y0: a[1], x1: b[0], y1: b[1] }); }
    }
    ctx.restore();
    return w;
  }

  // A large letter: inked outline first (wiped on), then the pigment, then one broken light stroke.
  function glyph(ch, x, y, { font = '700 200px "Folio Serif"', fill = 'ochre', edge = INK, width = 4, light = IVORY } = {}) {
    const ie = k++, iff = k++;
    if (mode === 'measure') return;
    ctx.save();
    ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const m = ctx.measureText(ch), w = m.width, h = (m.actualBoundingBoxAscent || 100) + (m.actualBoundingBoxDescent || 0);
    if (mode === 'count') { const l = (w + h) * 3 * scaleNow(); wE[ie] = l; wF[ie] = 0; wE[iff] = 0; wF[iff] = l; ctx.restore(); return; }
    const box = [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]];
    const f = fillOf(iff), e = edgeOf(ie);
    if (f > 0) {
      ctx.save(); if (f < 1) { const front = wipeClip(box, f, iff); if (front) tip = front; }
      ctx.fillStyle = paint(fill); ctx.fillText(ch, x, y);
      if (light) { ctx.globalAlpha = 0.85 * clamp(f * 2 - 1); ctx.lineWidth = width * 0.55; ctx.strokeStyle = light; ctx.setLineDash([w * 0.22, w * 0.09, w * 0.05, w * 0.6]); ctx.strokeText(ch, x - width * 0.9, y - width * 0.9); }
      ctx.restore();
    }
    if (e > 0) {
      ctx.save(); if (e < 1) { wipeClip(box, e, ie); const [vx, vy] = toVirtual(x - w / 2 + w * e, y + h / 2 - h * e); tip = { x: vx, y: vy, a: -0.9, i: ie }; }
      ctx.lineJoin = 'round'; ctx.lineWidth = width; ctx.strokeStyle = paint(edge); ctx.strokeText(ch, x, y);
      ctx.restore();
    }
    ctx.restore();
  }

  // A named point, read through the current transform (virtual px). Works in every mode.
  function mark(name, x = 0, y = 0) { marks[name] = toVirtual(x, y); }

  // Ink one layer at progress u. `id` seeds its grain so the drawing is the same at every u.
  // opts: { lines: [a, b], fills: [a, b] } — where in 0..1 the edges and the pigment are laid; or { one: true }: each
// shape's edge then its fill, one after another (written lines, so a line filler follows its line).
  function ink(id, u, draw, { lines = [0, 0.7], fills = [0.3, 1], one = false } = {}) {
    if (u <= 0) return;
    if (u >= 1) { rv = null; seed(id); k = 0; draw(); return; }
    const was = mode;
    wE = []; wF = [];
    mode = 'count'; k = 0; seed(id);
    try { draw(); } finally { mode = was; }
    const n = k, cE = [], cF = [], c1 = [];
    let TE = 0, TF = 0, T1 = 0;
    for (let i = 0; i < n; i++) { cE[i] = TE; TE += wE[i] || 0; cF[i] = TF; TF += wF[i] || 0; c1[i] = T1; T1 += (wE[i] || 0) + (wF[i] || 0); }
    k = 0; seed(id);
    rv = { u, n, lines, fills, one, wE, wF, cE, cF, c1, TE: TE || 1, TF: TF || 1, T1: T1 || 1 };
    try { draw(); } finally { rv = null; }
  }

  // Run draw() for its marks only (nothing is painted).
  function measure(draw) { const was = mode; mode = 'measure'; try { draw(); } finally { mode = was; } return { ...marks }; }

  return {
    ctx, paint, seed, shape, line, oval, dot, at, band, hatch, text, glyph, mark, ink, measure, marks, extents,
    get tip() { return tip; }, clearTip() { tip = null; },
  };
}
