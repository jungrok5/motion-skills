// painted-cinemagraph · paint.js — the brush. Everything in a layer is painted once, at load, from the seed: flat
// shapes laid in, then lit by the scene's lights, then worked over with short directional strokes (two-tone bristle,
// jittered hue / value), with broken edges. Deterministic: no Math.random, no time.
//
// A layer's paint(p, kit) function gets `p` (this painter) in scene pixels (the film's size, e.g. 1920×1080).
//   shapes ...... p.rect, p.poly, p.ellipse, p.fill(path, box, o)       o: color, to (gradient end), dir, spread,
//                                                                        brush, density, jitter, alpha, rough, lit
//   lines ....... p.line(points, o)  (poles, wires, frames — a painted line, width breathing along it)
//   light ....... p.light(id, o)  registers a light: tints everything painted after it (this layer and nearer) and
//                 glows / flickers per frame. p.glow, p.pool (static light), p.shade (static shadow)
//   detail ...... p.dabs (goods on shelves, lit signs), p.snowcap (lumpy snow on a ledge), p.windows (a grid; some
//                 become live windows that switch; big ones get a room: curtain, lamp, frame), p.reflect (a light
//                 pulled down into wet ground), p.mound (a snowbank, a drift), p.haze (atmosphere)
//   registers ... p.ledge (where a snow clump can slide off), p.steam (a rising plume), p.ground (rain ripples land)
//   random ...... p.r(), p.rr(a, b), p.pick(list), p.noise(x, y)

// ── random, deterministic ──
export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export const hash = (a, b = 0, c = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2246822519); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise2(x, y, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const h = (i, j) => hash(i, j, seed);
  return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
}

// ── colour ──
export function rgb(c) {
  if (Array.isArray(c)) return c;
  if (typeof c !== 'string') return [128, 128, 128];
  if (c[0] === '#') { let h = c.slice(1); if (h.length === 3) h = h.split('').map(x => x + x).join(''); const n = parseInt(h.slice(0, 6), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  const m = c.match(/[\d.]+/g); return m ? m.slice(0, 3).map(Number) : [128, 128, 128];
}
export const css = (c, a = 1) => { const [r, g, b] = rgb(c); return a >= 1 ? `rgb(${r | 0},${g | 0},${b | 0})` : `rgba(${r | 0},${g | 0},${b | 0},${a})`; };
export const mix = (a, b, u) => { a = rgb(a); b = rgb(b); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; };
export function toHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
  if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
  return [h, s, l];
}
export function fromHsl([h, s, l]) {
  h = ((h % 360) + 360) % 360 / 360; s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l));
  if (!s) return [l * 255, l * 255, l * 255];
  const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q, f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}
// light added the way paint lights a surface: screen, by amount f (0..1+)
export const screen = (c, l, f) => { c = rgb(c); l = rgb(l); return c.map((v, i) => 255 - (255 - v) * (1 - Math.min(1, l[i] / 255 * f))); };
const lum = c => (.2126 * c[0] + .7152 * c[1] + .0722 * c[2]) / 255;
// light falling on a painted surface: the surface takes the light's hue at a little more than its own value
export const shine = (c, l, f) => { c = rgb(c); l = rgb(l); const k = Math.min(1.6, (Math.min(.97, lum(c) + .16)) / Math.max(.05, lum(l))), t = l.map(v => Math.min(255, v * k)); return mix(c, t, Math.min(1, f)); };

// ── the painter ──
// ctx: the layer canvas, already transformed so scene pixels draw in place. reg: the film's registry (lights, windows,
// ledges, steam, grounds), shared across layers so a light registered in one layer tints the nearer ones too.
export function painter(ctx, { seed = 1, layer = 0, W, H, reg }) {
  const R = rng(seed * 7919 + layer * 104729 + 13);
  const r = () => R(), rr = (a, b) => a + (b - a) * R(), pick = l => l[Math.floor(R() * l.length) % l.length];
  let strokes = 0;
  const p = { r, rr, pick, W, H, layer, ctx, noise: (x, y) => noise2(x, y, seed + layer * 31) };

  // the scene's static light: every light registered so far tints what is painted from now on
  // the film's dry pass collected every light (reg.allTints); without it, lights registered so far
  const tints = reg.allTints ? reg.allTints.filter(t => t.layer <= layer) : reg.tints;
  p.lit = (c, x, y, k = 1) => {
    let o = rgb(c);
    for (const L of tints) { const d = Math.hypot((x - L.x) / (L.sx || 1), (y - L.y) / (L.sy || 1)); if (d < L.reach) { const f = Math.pow(1 - d / L.reach, L.fall || 1.6) * L.k * k; o = shine(o, L.c, f); } }
    return o;
  };
  const jit = (c, j) => { const h = toHsl(rgb(c)); return fromHsl([h[0] + (r() - .5) * 2 * j.h, h[1] * (1 + (r() - .5) * 2 * j.s), h[2] + (r() - .5) * 2 * j.l]); };

  // one stroke: a slightly bent, round-ended mark with a thinner bristle line beside it
  p.stroke = (x, y, ang, len, wid, c, a = .5) => {
    const dx = Math.cos(ang) * len / 2, dy = Math.sin(ang) * len / 2, b = (r() - .5) * .5 * len, nx = -Math.sin(ang), ny = Math.cos(ang);
    ctx.globalAlpha = a; ctx.strokeStyle = css(c); ctx.lineWidth = wid; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - dx, y - dy); ctx.quadraticCurveTo(x + nx * b, y + ny * b, x + dx, y + dy); ctx.stroke();
    const h = toHsl(rgb(c)), c2 = fromHsl([h[0], h[1], h[2] + (r() < .5 ? .05 : -.05)]), o = wid * .3;
    ctx.globalAlpha = a * .55; ctx.strokeStyle = css(c2); ctx.lineWidth = Math.max(.6, wid * .33);
    ctx.beginPath(); ctx.moveTo(x - dx * .85 + nx * o, y - dy * .85 + ny * o); ctx.quadraticCurveTo(x + nx * (b + o), y + ny * (b + o), x + dx * .8 + nx * o, y + dy * .8 + ny * o); ctx.stroke();
    ctx.globalAlpha = 1; strokes++;
  };

  // fill a path (a function that traces it) inside box [x, y, w, h]
  //   color, to (gradient end colour), grad 'v' | 'h' | [x0,y0,x1,y1], dir (deg), spread (deg), brush (px), density,
  //   jitter {h, s, l}, alpha [lo, hi], rough (edge breakup 0..1), lit (0 = ignore the scene's lights), edge (points)
  p.fill = (trace, box, o = {}) => {
    const [bx, by, bw, bh] = box, col = rgb(o.color || '#888'), to = o.to ? rgb(o.to) : null;
    const g = o.grad || 'v', G = Array.isArray(g) ? g : g === 'h' ? [bx, 0, bx + bw, 0] : [0, by, 0, by + bh];
    const at = (x, y) => { if (!to) return col; const [x0, y0, x1, y1] = G, L2 = (x1 - x0) ** 2 + (y1 - y0) ** 2 || 1; const u = Math.max(0, Math.min(1, ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / L2)); return mix(col, to, u); };
    const litk = o.lit ?? 1, brush = o.brush ?? 14, j = { h: 5, s: .08, l: .045, ...(o.jitter || {}) }, al = o.alpha || [.22, .5];
    ctx.save(); ctx.beginPath(); trace(ctx);
    if (to) { const gr = ctx.createLinearGradient(...G); gr.addColorStop(0, css(col)); gr.addColorStop(1, css(to)); ctx.fillStyle = gr; } else ctx.fillStyle = css(col);
    ctx.fill(); ctx.clip();
    if (litk > 0) for (const L of tints) {           // light falling on the base coat
      if (L.x + L.reach * (L.sx || 1) < bx || L.x - L.reach * (L.sx || 1) > bx + bw || L.y + L.reach * (L.sy || 1) < by || L.y - L.reach * (L.sy || 1) > by + bh) continue;
      ctx.save(); ctx.translate(L.x, L.y); ctx.scale(L.sx || 1, L.sy || 1);
      const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, L.reach);
      const lc = shine(col, L.c, 1); for (let i = 0; i <= 6; i++) { const u = i / 6; gr.addColorStop(u, css(lc, Math.min(1, Math.pow(1 - u, L.fall || 1.6) * L.k * litk * .8))); }
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = gr; ctx.fillRect(-L.reach, -L.reach, L.reach * 2, L.reach * 2); ctx.restore();
    }
    const dens = o.density ?? 1, n = Math.min(9000, Math.round(bw * bh / (brush * brush * .9) * dens));
    const dir = (o.dir ?? 0) * Math.PI / 180, spr = (o.spread ?? 14) * Math.PI / 180;
    for (let i = 0; i < n; i++) {
      const x = bx + r() * bw, y = by + r() * bh;
      let c = jit(at(x, y), j); if (litk > 0) c = p.lit(c, x, y, litk * .6);
      p.stroke(x, y, dir + (r() - .5) * 2 * spr, brush * rr(.9, 2.4), brush * rr(.35, .8), c, rr(al[0], al[1]));
    }
    ctx.restore();
    if (o.rough && o.edge) {                         // broken edges: strokes laid along the outline, half outside
      const E = o.edge;
      for (let k = 0; k < E.length - (o.open ? 1 : 0); k++) {
        const [ax, ay] = E[k], [cx, cy] = E[(k + 1) % E.length], L = Math.hypot(cx - ax, cy - ay), a = Math.atan2(cy - ay, cx - ax), m = Math.max(1, Math.floor(L / (brush * .9)));
        for (let i = 0; i < m; i++) { const u = (i + r()) / m, x = ax + (cx - ax) * u, y = ay + (cy - ay) * u, off = (r() - .5) * brush * .5 * o.rough;
          let c = jit(at(x, y), j); if (litk > 0) c = p.lit(c, x, y, litk * .6);
          p.stroke(x - Math.sin(a) * off, y + Math.cos(a) * off, a + (r() - .5) * .25, brush * rr(.8, 1.8), brush * rr(.3, .55), c, rr(.35, .7) * o.rough); }
      }
    }
  };
  p.rect = (x, y, w, h, o = {}) => p.fill(c => c.rect(x, y, w, h), [x, y, w, h], { ...o, edge: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] });
  p.poly = (pts, o = {}) => {
    const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys);
    p.fill(c => { c.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) c.lineTo(q[0], q[1]); c.closePath(); }, [x0, y0, Math.max(...xs) - x0, Math.max(...ys) - y0], { ...o, edge: pts });
  };
  p.ellipse = (cx, cy, rx, ry, o = {}) => {
    const e = Array.from({ length: 24 }, (_, i) => [cx + Math.cos(i / 24 * Math.PI * 2) * rx, cy + Math.sin(i / 24 * Math.PI * 2) * ry]);
    p.fill(c => c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2), [cx - rx, cy - ry, rx * 2, ry * 2], { ...o, edge: e });
  };
  // a painted line through points (poles, wires, frames): segments of strokes whose width breathes
  p.line = (pts, o = {}) => {
    const w = o.width ?? 6, c0 = rgb(o.color || '#222'), a = o.alpha ?? .9;
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, ay] = pts[k], [bx, by] = pts[k + 1], L = Math.hypot(bx - ax, by - ay), ang = Math.atan2(by - ay, bx - ax), step = Math.max(2, w * 1.4), m = Math.max(1, Math.ceil(L / step));
      for (let i = 0; i < m; i++) { const u = (i + .5) / m, x = ax + (bx - ax) * u, y = ay + (by - ay) * u; let c = jit(c0, { h: 3, s: .05, l: .03 }); if (o.lit !== 0) c = p.lit(c, x, y, .5);
        p.stroke(x, y, ang + (r() - .5) * .06, step * 1.7, w * rr(.8, 1.1), c, a * rr(.75, 1)); }
    }
  };
  // a catenary between two points (wires)
  p.wire = (a, b, sag = 30, o = {}) => p.line(Array.from({ length: 13 }, (_, i) => { const u = i / 12; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + sag * 4 * u * (1 - u)]; }), { width: 2, ...o });

  // static light and shadow
  const radial = (x, y, rx, ry, c, a, op, stops = 6, fall = 1.6) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    for (let i = 0; i <= stops; i++) { const u = i / stops; gr.addColorStop(u, css(c, a * Math.pow(1 - u, fall))); }
    ctx.globalCompositeOperation = op; ctx.fillStyle = gr; ctx.fillRect(-rx, -rx, rx * 2, rx * 2); ctx.restore();
  };
  p.glow = (x, y, rad, c, a = .6, ry) => radial(x, y, rad, ry ?? rad, c, a, 'screen');
  p.pool = (x, y, rx, ry, c, a = .5) => radial(x, y, rx, ry, c, a, 'source-over', 8, 1.3);   // light lying on the ground (mixes toward its hue)
  p.shade = (x, y, rx, ry, c = '#1b2440', a = .45) => radial(x, y, rx, ry, c, a, 'multiply', 6, 1.2);

  // lights: tint (static) + registered for the film's per-frame glow and flicker
  //   x, y, r (glow radius), color, a (glow strength), reach (how far it tints paint, default 3.2 r), k (tint 0..1),
  //   sx / sy (stretch of the tint), kind 'steady' | 'fluo' | 'neon' | 'flame', area [x, y, w, h] (dims with it), id
  p.light = (id, o) => {
    const L = { id, layer, x: o.x, y: o.y, r: o.r ?? 60, color: rgb(o.color || '#ffd9a0'), a: o.a ?? .55, kind: o.kind || 'steady', area: o.area || null, seed: hash(id.length, layer, o.x | 0) * 1000 | 0, pool: o.pool || null, core: o.core ?? .7 };
    reg.lights.push(L);
    if (o.k !== 0 && !reg.allTints) tints.push({ x: o.x, y: o.y, reach: o.reach ?? L.r * 3.2, c: L.color, k: o.k ?? .55, sx: o.sx || 1, sy: o.sy || 1, fall: o.fall });
    return L;
  };

  // goods / lit dabs in rows inside a box (a shop's shelves, a lit panel)
  p.dabs = (x, y, w, h, o = {}) => {
    const rows = o.rows ?? 4, cols = o.colors || ['#e25a4f', '#f2c14e', '#5fa3d9', '#7cc47a', '#f08bb0', '#ffffff'], s = o.size ?? Math.min(14, h / rows * .55);
    for (let k = 0; k < rows; k++) {
      const yy = y + (k + .72) * h / rows; let xx = x + rr(0, s * .4);
      if (o.shelf !== 0) { ctx.globalAlpha = .55; ctx.fillStyle = css(p.lit(o.shelf || '#ffffff', x + w / 2, yy, .5)); ctx.fillRect(x, yy + 1, w, Math.max(1.5, s * .16)); ctx.globalAlpha = 1; }
      while (xx < x + w - s * .4) {
        const ww = s * rr(.45, 1), hh = s * rr(.6, 1.35); let c = jit(pick(cols), { h: 6, s: .1, l: .06 }); if (o.lit !== 0) c = p.lit(c, xx, yy, .5);
        ctx.globalAlpha = rr(.75, 1); ctx.fillStyle = css(c);
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(xx, yy - hh, ww, hh, Math.min(ww, hh) * .3) : ctx.rect(xx, yy - hh, ww, hh); ctx.fill();
        xx += ww + s * rr(.05, .35); strokes++;
      }
      ctx.globalAlpha = 1;
    }
  };

  // lumpy snow lying on a ledge from x0 to x1 at y (its top edge); h thickness, over = overhang
  p.snowcap = (x0, x1, y, o = {}) => {
    const h = o.h ?? 14, over = o.over ?? h * .6, col = o.color || '#eef2fb', n = Math.max(6, Math.round((x1 - x0 + 2 * over) / 7)), top = [], bot = [];
    const s0 = r() * 100;
    for (let i = 0; i <= n; i++) { const u = i / n, x = x0 - over + (x1 - x0 + 2 * over) * u, e = Math.pow(Math.sin(Math.PI * Math.min(1, Math.min(u, 1 - u) * 2.6 + .02)), .6);
      top.push([x, y - h * e * (.62 + .38 * noise2(s0 + i * .35, 0)) ]); bot.push([x, y + (o.drip ?? h * .28) * e * noise2(s0 + i * .9, 7) ]); }
    const pts = [...top, ...bot.reverse()];
    if (o.shadow !== 0) p.shade((x0 + x1) / 2, y + h * .55, (x1 - x0) * .55, h * .55, o.shadowColor || '#26345e', .28);
    p.poly(pts, { color: col, to: o.under || mix(col, '#9fb0d8', .45), brush: o.brush ?? Math.max(4, h * .45), dir: 0, spread: 8, rough: .5, jitter: { h: 4, s: .1, l: .03 }, alpha: [.25, .55] });
    return { x0, x1, y, h };
  };

  // a grid of windows; returns their boxes. Lit windows warm, dark ones cool; `live` of them are registered so the
  // film can switch them on / off (painted dark here, the film lays the lit pane over them).
  p.windows = (x, y, w, h, o = {}) => {
    const cols = o.cols ?? 6, rows = o.rows ?? 10, gx = o.gx ?? .45, gy = o.gy ?? .5, cw = w / cols, chh = h / rows;
    const warm = o.warm || ['#ffcf73', '#ffb35c', '#ffd99b', '#f7a27a', '#ffe6b0'], dark = rgb(o.dark || '#2a3352'), out = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      if (o.skip && r() < o.skip) continue;
      const wx = x + i * cw + cw * gx / 2 + rr(-1, 1) * cw * .04, wy = y + j * chh + chh * gy / 2, ww = cw * (1 - gx), wh = chh * (1 - gy);
      out.push({ x: wx, y: wy, w: ww, h: wh, on: r() < (o.lit ?? .3), c: rgb(pick(warm)), i, j });
    }
    // a big window gets a room: a curtain on one side, sometimes a lamp shade or a plant, a frame and a sill
    const frame = rgb(o.frame || '#1c2236');
    const roomIn = (b, lit) => {
      if (lit) { const side = r() < .5, cw = b.w * rr(.18, .38); ctx.globalAlpha = .8; ctx.fillStyle = css(mix(b.c, pick(['#c0605a', '#6a8fb0', '#d9b46a', '#8a6aa8']), .55));
        ctx.fillRect(side ? b.x : b.x + b.w - cw, b.y, cw, b.h);
        if (r() < .45) { ctx.fillStyle = css(mix(b.c, '#4a2a20', .55)); ctx.beginPath(); ctx.ellipse(b.x + b.w * rr(.4, .7), b.y + b.h * .86, b.w * .1, b.h * .12, 0, 0, 6.283); ctx.fill(); }
        if (r() < .35) { const lx = b.x + b.w * rr(.35, .7); ctx.fillStyle = css(mix(b.c, '#ffffff', .6)); ctx.beginPath(); ctx.moveTo(lx - b.w * .07, b.y + b.h * .45); ctx.lineTo(lx + b.w * .07, b.y + b.h * .45); ctx.lineTo(lx + b.w * .04, b.y + b.h * .32); ctx.lineTo(lx - b.w * .04, b.y + b.h * .32); ctx.fill(); }
        ctx.globalAlpha = 1; }
      ctx.globalAlpha = .9; ctx.fillStyle = css(frame); const fw = Math.max(2, b.w * .045);
      ctx.fillRect(b.x + b.w / 2 - fw / 2, b.y, fw, b.h); ctx.fillRect(b.x, b.y + b.h * .38, b.w, fw * .8);
      ctx.strokeStyle = css(frame); ctx.lineWidth = fw; ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = css(mix(frame, '#9aa6c8', .4)); ctx.fillRect(b.x - fw, b.y + b.h, b.w + fw * 2, fw * 1.4); ctx.globalAlpha = 1;
    };
    const live = new Set(); const nLive = Math.min(o.live ?? 0, out.length); while (live.size < nLive) live.add(Math.floor(r() * out.length));
    out.forEach((b, k) => {
      const isLive = live.has(k);
      if (b.on && !isLive) {
        const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h); g.addColorStop(0, css(mix(b.c, '#ffffff', .25))); g.addColorStop(1, css(mix(b.c, '#a0603a', .18)));
        ctx.fillStyle = g; ctx.globalAlpha = rr(.82, 1); ctx.fillRect(b.x, b.y, b.w, b.h); ctx.globalAlpha = 1;
        if (b.w > 36) roomIn(b, true);
        else { ctx.fillStyle = css(mix(b.c, '#ffffff', .35)); ctx.globalAlpha = .35; ctx.fillRect(b.x + b.w * .1, b.y + b.h * .12, b.w * .5, b.h * .35); ctx.globalAlpha = 1; }
        if (o.glow !== 0) p.glow(b.x + b.w / 2, b.y + b.h / 2, Math.max(b.w, b.h) * 1.4, b.c, .22);
      } else { ctx.fillStyle = css(jit(dark, { h: 6, s: .1, l: .03 })); ctx.globalAlpha = rr(.75, 1); ctx.fillRect(b.x, b.y, b.w, b.h); ctx.globalAlpha = 1; if (b.w > 36) roomIn(b, false); }
      if (isLive) reg.windows.push({ layer, ...b, id: reg.windows.length });
      strokes++;
    });
    return out;
  };

  // a mound (a snowbank, a drift, a bush line): a lumpy top from x0 to x1 standing h over y, filled down to y + depth
  p.mound = (x0, x1, y, h, o = {}) => {
    const n = Math.max(8, Math.round((x1 - x0) / 9)), s0 = r() * 50, top = [];
    for (let i = 0; i <= n; i++) { const u = i / n, e = Math.pow(Math.sin(Math.PI * u), o.round ?? .45); top.push([x0 + (x1 - x0) * u, y - h * e * (.55 + .45 * noise2(s0 + i * (o.lump ?? .22), 3))]); }
    const pts = [...top, [x1, y + (o.depth ?? 400)], [x0, y + (o.depth ?? 400)]], col = o.color || '#e3e8f8';
    p.poly(pts, { color: col, to: o.to || mix(col, '#8f9ccc', .55), grad: [0, y - h, 0, y + (o.toAt ?? h * 1.6)], brush: o.brush ?? 16, dir: 0, spread: 7, alpha: [.25, .5], rough: .7, jitter: { h: 5, s: .12, l: .04 } });
    return top;
  };
  // wet ground: a light pulled down into it — broad soft vertical smears (screened), broken by ripple bands
  p.reflect = (x, y, w, h, c, a = .35, o = {}) => {
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    const n = Math.max(3, Math.round(w / 5));
    for (let i = 0; i < n; i++) { const xx = x + r() * w, L = h * rr(.5, 1), f = 1 - Math.pow(Math.abs(xx - x - w / 2) / (w / 2), 2) * .7;
      const g = ctx.createLinearGradient(0, y, 0, y + L); g.addColorStop(0, css(c, a * f * rr(.2, .42))); g.addColorStop(.6, css(c, a * f * .08)); g.addColorStop(1, css(c, 0));
      ctx.strokeStyle = g; ctx.lineCap = 'butt'; ctx.lineWidth = rr(4, 13); ctx.beginPath(); ctx.moveTo(xx, y + 4); ctx.lineTo(xx + rr(-3, 3), y + L); ctx.stroke(); strokes++; }
    ctx.restore();
    const rip = Math.round(h / 14);                                   // the surface breaks it into bands
    for (let i = 0; i < rip; i++) { const yy = y + 10 + r() * h, ww = w * rr(.2, .7), xx = x + r() * (w - ww);
      p.stroke(xx + ww / 2, yy, (r() - .5) * .04, ww, rr(2, 5), rgb(o.ground || '#1e243a'), rr(.18, .4)); }
  };
  // atmosphere over what this layer holds so far (only where paint is)
  // a = strength at y0, a1 at y1 (default: thicker towards the ground, the way snow and mist sit)
  p.haze = (c, a = .25, y0 = 0, y1 = H, a1) => {
    ctx.save(); ctx.globalCompositeOperation = 'source-atop'; const gr = ctx.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, css(c, a * .45)); gr.addColorStop(1, css(c, a1 ?? a)); ctx.fillStyle = gr; ctx.fillRect(-W, -H, W * 3, H * 3); ctx.restore();
  };

  // ── perspective (lib/persp.js): paint on a face of a box in its own (u, v) units ──
  p.face = (face, u0, v0, u1, v1, o = {}) => p.poly(face.quad(u0, v0, u1, v1), o);
  // a lumpy snow band lying along a screen polyline (a roof edge seen at an angle): h px thick, rising above the line
  p.snowline = (pts, o = {}) => {
    const h = o.h ?? 14, col = o.color || '#eef2fb', top = [], bot = [], s0 = r() * 60; let L = 0;
    const seg = []; for (let k = 0; k < pts.length - 1; k++) { const d = Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]); seg.push(d); L += d; }
    const n = Math.max(8, Math.round(L / 7));
    const along = u => { let d = u * L, k = 0; while (k < seg.length - 1 && d > seg[k]) { d -= seg[k]; k++; } const t = seg[k] ? d / seg[k] : 0; return [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * t, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * t]; };
    for (let i = 0; i <= n; i++) { const u = i / n, [x, y] = along(u), e = Math.pow(Math.sin(Math.PI * Math.min(1, Math.min(u, 1 - u) * (o.taper ?? 3) + .02)), .5), hh = h * (o.hk ? o.hk(u) : 1);
      top.push([x, y - hh * e * (.6 + .4 * noise2(s0 + i * .33, 0))]); bot.push([x, y + (o.drip ?? hh * .25) * e * noise2(s0 + i * .8, 5)]); }
    p.poly([...top, ...bot.reverse()], { color: col, to: o.under || mix(col, '#a3aedb', .5), brush: o.brush ?? Math.max(4, h * .4), dir: 0, spread: 10, rough: .6, jitter: { h: 4, s: .1, l: .03 }, alpha: [.3, .6], lit: o.lit });
    return { top, bot };
  };
  // a grid of windows on a face (margins in u / v); lit warm or dark cool, `live` of them switch in the film; each is
  // a quad in perspective. Returns the quads.
  p.faceWindows = (face, o = {}) => {
    const cols = o.cols ?? 6, rows = o.rows ?? 10, [mu0, mu1] = o.mu || [.06, .06], [mv0, mv1] = o.mv || [.05, .06], gx = o.gx ?? .42, gy = o.gy ?? .45;
    const warm = o.warm || ['#ffd27a', '#ffb866', '#ffe2a6', '#f6a77e', '#ffc98f'], dark = rgb(o.dark || '#3d4a7c'), out = [];
    const cw = (1 - mu0 - mu1) / cols, ch = (1 - mv0 - mv1) / rows;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      if (o.skip && r() < o.skip) continue;
      const u0 = mu0 + (i + gx / 2) * cw, v0 = mv0 + (j + gy / 2) * ch, u1 = u0 + cw * (1 - gx), v1 = v0 + ch * (1 - gy);
      out.push({ q: face.quad(u0, v0, u1, v1), on: r() < (o.lit ?? .3), c: rgb(pick(warm)) });
    }
    const live = new Set(); const nLive = Math.min(o.live ?? 0, out.length); while (live.size < nLive) live.add(Math.floor(r() * out.length));
    out.forEach((b, k) => {
      const isLive = live.has(k), xs = b.q.map(q => q[0]), ys = b.q.map(q => q[1]), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y;
      ctx.beginPath(); ctx.moveTo(...b.q[0]); for (const q of b.q.slice(1)) ctx.lineTo(...q); ctx.closePath();
      if (b.on && !isLive) { ctx.fillStyle = css(mix(b.c, '#ffffff', r() * .3)); ctx.globalAlpha = rr(.85, 1); ctx.fill(); ctx.globalAlpha = 1; if (o.glow !== 0) p.glow(x + w / 2, y + h / 2, Math.max(w, h) * 1.6, b.c, .2); }
      else { ctx.fillStyle = css(jit(dark, { h: 8, s: .12, l: .04 })); ctx.globalAlpha = rr(.7, .95); ctx.fill(); ctx.globalAlpha = 1; }
      if (isLive) reg.windows.push({ layer, x, y, w, h, q: b.q, on: b.on, c: b.c, id: reg.windows.length });
      strokes++;
    });
    return out;
  };
  // text on a face (a sign), mapped by the face's affine frame at (u0, v0)–(u1, v1)
  p.faceText = (face, u0, v0, u1, v1, txt, o = {}) => {
    const A = face.at(u0, v1), B = face.at(u1, v1), C = face.at(u0, v0), w = 1000, h = 1000 * (o.aspect ?? .22);   /* top-left, top-right, bottom-left: canvas y runs down */
    ctx.save(); ctx.transform((B[0] - A[0]) / w, (B[1] - A[1]) / w, (C[0] - A[0]) / h, (C[1] - A[1]) / h, A[0], A[1]);
    ctx.font = o.font || `600 ${h * .62}px PCSerif, Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = css(o.color || '#fff');
    if (o.glow) { ctx.shadowColor = css(o.glow); ctx.shadowBlur = o.blur ?? 30; }
    ctx.fillText(txt, w / 2, h / 2, w * .94); ctx.restore();
  };

  const blot = (x, y, w, h, ang, c, a) => { ctx.globalAlpha = a; ctx.fillStyle = css(c); ctx.beginPath(); const k = 6 + (r() * 3 | 0), ca = Math.cos(ang), sa = Math.sin(ang);
    for (let j = 0; j < k; j++) { const t = j / k * 6.2832, jr = .7 + r() * .45, px = Math.cos(t) * w * jr, py = Math.sin(t) * h * jr; ctx.lineTo(x + px * ca - py * sa, y + px * sa + py * ca); }
    ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1; strokes++; };
  p.blot = blot;
  // the light at an opening, the way the source paints it: the snow is banked against the base and has height, so
  // the light lands on the bank's top (cream at the threshold, peach at the crest), the crest is the brightest line,
  // just under it the light glows through the snow's lip (pink-orange, soft: the snow is translucent), and the bank's
  // front falls at once into lilac shadow. Beyond it the ground stays cool; only a few lumps close by catch a little
  // light on their tops. The light does not travel far. A–B: the threshold on screen; out: down from it, its length is
  // the bank's depth on screen.
  p.spill = (A, B, out, o = {}) => {
    const hot = rgb(o.hot || '#fff3e6'), crestC = rgb(o.crest || '#ffe6d2'), lip = rgb(o.color || '#f2a99b'), shadow = rgb(o.cool || '#9a9bd0'), ground = rgb(o.ground || '#93a5c9');
    const sc = o.scale ?? 1, ax = B[0] - A[0], ay = B[1] - A[1], L = Math.hypot(ax, ay) || 1, ux = ax / L, uy = ay / L;
    const dl = Math.hypot(out[0], out[1]) || 1, nx = out[0] / dl, ny = out[1] / dl, s0 = r() * 60;
    const over = o.over ?? .06;                                                  // the bank runs a little past the opening
    const taper = u => Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u + over) / (1 + 2 * over))))), .8);
    // the bank is a run of drifts, not a board: big rolls and small lumps along it
    const roll = u => .5 * noise2(s0 + u * 4, 1) + .35 * noise2(s0 + u * 11, 4) + .15 * noise2(s0 + u * 27, 7);
    const crest = u => dl * .46 * (.35 + 1.1 * roll(u)) * taper(u);                // depth of the lit top, below the threshold
    const foot = u => crest(u) + dl * .5 * (.6 + .8 * noise2(s0 + u * 6, 9)) * taper(u);
    const frame = (x, y) => { const dx = x - A[0], dy = y - A[1]; return [(dx * ux + dy * uy) / L, dx * nx + dy * ny]; };
    const xs = [A[0], B[0], A[0] + out[0] * 2.2, B[0] + out[0] * 2.2], ys = [A[1], B[1], A[1] + out[1] * 2.2, B[1] + out[1] * 2.2];
    const x0 = Math.min(...xs) - L * over - 20, x1 = Math.max(...xs) + L * over + 20, y0 = Math.min(...ys) - 10, y1 = Math.max(...ys) + 10;
    const n = Math.round((x1 - x0) * (y1 - y0) / (34 * sc * sc)), front = [], top = [], beyond = [];
    for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), [u, t] = frame(x, y); if (u < -over || u > 1 + over || t < -2) continue;
      const c = crest(u), f = foot(u); if (c <= 1) continue;
      if (t < c) top.push([x, y, t / c]); else if (t < f) front.push([x, y, (t - c) / Math.max(1, f - c)]); else if (t < f + dl * 1.1) beyond.push([x, y, (t - f) / (dl * 1.1)]); }
    // the two surfaces as smooth gradient planes first (the modelling), then broad strokes over them (the hand)
    const line = (fn, k) => { const o2 = []; for (let i = 0; i <= 60; i++) { const u = -over + (1 + 2 * over) * i / 60, d = fn(u) * k; o2.push([A[0] + ux * L * u + nx * d, A[1] + uy * L * u + ny * d]); } return o2; };
    const zero = () => 0, cTop = line(crest, 1), fBot = line(foot, 1), thr = line(zero, 1);
    const plane = (upper, lower, stops) => { ctx.save(); ctx.beginPath(); ctx.moveTo(...upper[0]); for (const q of upper.slice(1)) ctx.lineTo(...q); for (const q of [...lower].reverse()) ctx.lineTo(...q); ctx.closePath();
      const mxp = (A[0] + B[0]) / 2, myp = (A[1] + B[1]) / 2, d0 = (upper.reduce((t, q) => t + (q[0] - mxp) * nx + (q[1] - myp) * ny, 0)) / upper.length, d1 = (lower.reduce((t, q) => t + (q[0] - mxp) * nx + (q[1] - myp) * ny, 0)) / lower.length;
      const g = ctx.createLinearGradient(mxp + nx * d0, myp + ny * d0, mxp + nx * d1, myp + ny * d1); for (const [u, c, a] of stops) g.addColorStop(u, css(c, a)); ctx.fillStyle = g; ctx.fill(); ctx.restore(); };
    // three steps, wide and blended (the source's light): cream at the threshold → a broad warm peach-pink middle that
    // runs over the crest and down the lip → a light lilac that sinks into the ground. No step is narrow, none is dark.
    const s1 = hot, s2 = mix(lip, hot, .22), s3 = mix(mix(lip, shadow, .62), ground, .15);                                    // cream · peach-pink · mauve
    plane(thr, cTop, [[0, s1, .95], [.35, s1, .95], [1, mix(s1, s2, .75), .95]]);                                                // the lit top
    plane(cTop, fBot, [[0, mix(s1, s2, .85), .95], [.4, s2, .93], [.75, s3, .88], [1, mix(s3, ground, .5), 0]]);                  // the lip and the front
    const mk = (pts, size, col, al, keep = 1) => { for (const [x, y, k] of pts) { if (r() > keep) continue; const w = size * sc * (.7 + r() * .8); blot(x, y, w, w * (.22 + r() * .14), (r() - .5) * .18, col(k), al(k)); } };
    // broad strokes that straddle the steps, so each one melts into the next
    mk(top, 18, k => mix(s1, s2, Math.min(1, k * .9 + (r() - .5) * .35)), k => .5, .35);
    mk(front, 18, k => k < .5 ? mix(s2, s3, Math.max(0, k * 2 + (r() - .5) * .5)) : mix(s3, ground, Math.min(1, (k - .5) * 2 + (r() - .5) * .3)), k => .5 * (1 - k * .5), .4);
    for (let i = 0; i < 90; i++) { const u = -over + (1 + 2 * over) * r(), c = crest(u); if (c < 3) continue; const d = c * (.55 + r() * .9), x = A[0] + ux * L * u + nx * d, y = A[1] + uy * L * u + ny * d, w = (14 + r() * 26) * sc;
      blot(x, y, w, w * .26, Math.atan2(uy, ux) + (r() - .5) * .2, mix(s1, s2, .35 + r() * .5), .45); }
    // each roll modelled: rising sides a touch lighter, dips a touch warmer
    for (let i = 0; i < 60; i++) { const u = -over + (1 + 2 * over) * r(), c = crest(u); if (c < 3) continue; const slope = crest(u + .01) - crest(u - .01);
      const d = c * (.2 + r() * .6), x = A[0] + ux * L * u + nx * d, y = A[1] + uy * L * u + ny * d, w = (12 + r() * 22) * sc;
      blot(x, y, w, w * .28, Math.atan2(uy, ux) + (r() - .5) * .2, slope < 0 ? mix(s1, '#ffffff', .4) : mix(s1, s2, .6), .4); }
    // the crest itself: the brightest line, lumpy
    const cr = []; for (let i = 0; i <= 60; i++) { const u = -over + (1 + 2 * over) * i / 60, c = crest(u); if (c <= 1) continue; cr.push([A[0] + ux * L * u + nx * c, A[1] + uy * L * u + ny * c]); }
    for (let i = 0; i < cr.length - 1; i++) blot((cr[i][0] + cr[i + 1][0]) / 2, (cr[i][1] + cr[i + 1][1]) / 2, Math.hypot(cr[i + 1][0] - cr[i][0], cr[i + 1][1] - cr[i][1]) * .7, 2.2 * sc, Math.atan2(cr[i + 1][1] - cr[i][1], cr[i + 1][0] - cr[i][0]), mix(s1, '#ffffff', .5), .35);
    // beyond the bank: a few lumps close by catch a little light on top, with their shadow under
    for (const [x, y, k] of beyond) { if (r() > .22 * (1 - k)) continue; const w = (6 + r() * 10) * sc, q = (1 - k) * (1 - k);
      blot(x, y + w * .22, w, w * .22, 0, mix(ground, shadow, .35), .6); blot(x, y - w * .05, w * .85, w * .2, 0, mix(ground, crestC, .25 + .5 * q), .85); }
  };

  // registers (the film animates these)
  p.ledge = (id, x0, x1, y, o = {}) => { reg.ledges[id] = { id, layer, x0, x1, y, ground: o.ground ?? y + 120, color: rgb(o.color || '#eef2fb') }; };
  p.steam = (o) => { reg.steam.push({ layer, x: o.x, y: o.y, rate: o.rate ?? 2.2, rise: o.rise ?? 46, spread: o.spread ?? 24, size: o.size ?? 26, life: o.life ?? 3.2, color: rgb(o.color || '#dfe6f5'), a: o.a ?? .22, seed: reg.steam.length + 1 }); };
  p.ground = (x, y, w, h, o = {}) => { reg.grounds.push({ layer, x, y, w, h, color: rgb(o.color || '#cfd8f0') }); };

  p.count = () => strokes;
  return p;
}
