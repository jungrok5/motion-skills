// painted-cinemagraph · kits.js — things painted in the style, built only from the brush (paint.js). They are examples
// of the style's hand, not a catalogue: a topic that needs a laundromat, a pojangmacha, a lighthouse or a tram draws its
// own with p.rect / p.poly / p.line / p.dabs / p.snowcap / p.light in the same way (references/LOOK.md "Drawing your own").
// Every kit takes the painter first and scene pixels; colours are suggestions the topic overrides.
import { rgb, mix } from './paint.js';

// the night sky: a vertical gradient laid with broad, slow strokes
export function sky(p, o = {}) {
  const top = o.top || '#1a2550', bottom = o.bottom || '#5a6aa0';
  p.rect(-p.W * .2, -p.H * .2, p.W * 1.4, p.H * 1.4, { color: top, to: bottom, grad: [0, 0, 0, p.H * (o.horizon ?? .75)], brush: o.brush ?? 46, dir: o.dir ?? -8, spread: 10, density: .9, alpha: [.12, .3], jitter: { h: 8, s: .1, l: .035 }, lit: 0 });
  if (o.glow) p.glow(o.glow[0], o.glow[1], o.glow[2] || 600, o.glowColor || '#8b7fb8', o.glowA ?? .35, (o.glow[2] || 600) * .5);
}

// an apartment slab: a front face and a darker side face, a window grid (some lit, some live), a roof line
//   x, base (y of its foot), w, h, side (px of side face, + right / − left), color, sideColor, cols, rows, lit, live,
//   warm, dark, snow (roof snow), haze [colour, a]
export function tower(p, o) {
  const { x, base, w, h } = o, side = o.side ?? w * .18, top = base - h, col = o.color || '#4a5888', sc = o.sideColor || mix(col, '#141a33', .4);
  if (side) {
    const sx = side > 0 ? x + w : x + side, sw = Math.abs(side);
    p.poly(side > 0 ? [[x + w, top], [x + w + sw, top + sw * .18], [x + w + sw, base], [x + w, base]] : [[x, top], [x - sw, top + sw * .18], [x - sw, base], [x, base]],
      { color: sc, to: mix(sc, '#0d1226', .3), brush: o.brush ?? 12, dir: 90, spread: 6, alpha: [.18, .4], rough: .25 });
    if (o.sideWindows !== 0) p.windows(sx + sw * .12, top + h * .06, sw * .76, h * .86, { cols: Math.max(1, Math.round((o.cols ?? 6) * sw / w)), rows: o.rows ?? 12, lit: (o.lit ?? .3) * .7, dark: mix(sc, '#0b1022', .35), warm: o.warm, gx: .5, gy: .5 });
  }
  p.rect(x, top, w, h, { color: col, to: mix(col, '#151b36', .35), brush: o.brush ?? 12, dir: 90, spread: 5, alpha: [.16, .38], rough: .3 });
  p.windows(x + w * .06, top + h * .05, w * .88, h * .88, { cols: o.cols ?? 6, rows: o.rows ?? 12, lit: o.lit ?? .3, live: o.live ?? 2, warm: o.warm, dark: o.dark || mix(col, '#0b1022', .45), gx: o.gx ?? .42, gy: o.gy ?? .5, skip: o.skip });
  if (o.snow !== 0) p.snowcap(x - 2, x + w + Math.max(0, side), top, { h: o.snowH ?? 8, over: 3, color: o.snowColor || '#c9d3ee' });
  if (o.haze) p.haze(o.haze[0], o.haze[1], top, base);
}

// the ground: a band from y to the bottom, laid with long flat strokes (snow, wet asphalt, earth); paths and drifts
export function ground(p, o = {}) {
  const y = o.y ?? p.H * .72, col = o.color || '#c3cdea', far = o.far || mix(col, '#7f8fc2', .45);
  p.rect(-p.W * .2, y, p.W * 1.4, p.H * 1.3 - y + p.H * .1, { color: far, to: col, grad: [0, y, 0, p.H], brush: o.brush ?? 22, dir: 0, spread: 5, density: 1.1, alpha: [.2, .45], jitter: { h: 6, s: .12, l: .05 }, rough: .6 });
  for (const d of o.drifts || []) p.mound(d[0] - d[2], d[0] + d[2], d[1], d[3] ?? 26, { color: o.drift || mix(col, '#ffffff', .35), to: col, depth: 30, brush: 12 });
  for (const t of o.tracks || []) p.line(t, { width: o.trackW ?? 5, color: o.trackColor || mix(far, '#4a5a90', .35), alpha: .45 });
}

// a utility pole with a crossarm, insulators and snow on the arm; returns the arm's ends for wires
export function pole(p, o) {
  const { x, base, h } = o, w = o.w ?? 10, col = o.color || '#1d2238', top = base - h;
  p.poly([[x - w * .5, top], [x + w * .5, top], [x + w * .65, base], [x - w * .65, base]], { color: col, to: mix(col, '#0d1020', .3), brush: 5, dir: 90, spread: 4, alpha: [.3, .6], rough: .4 });
  const arm = o.arm ?? 80, ay = top + 22;
  p.rect(x - arm / 2, ay, arm, 7, { color: col, brush: 4, dir: 0, alpha: [.3, .6] });
  if (o.snow !== 0) { p.snowcap(x - arm / 2, x + arm / 2, ay, { h: 6, over: 3, shadow: 0 }); p.snowcap(x - w * .5, x + w * .5, top, { h: 7, over: 3, shadow: 0 }); }
  for (const u of [-.42, -.14, .14, .42]) p.rect(x + arm * u - 2, ay - 7, 4, 7, { color: '#2c3350', brush: 2, alpha: [.4, .7], lit: .4 });
  if (o.lamp) lamp(p, { x: x + (o.lamp.dx ?? 0), y: ay + 40, id: o.lamp.id || 'pole-lamp', ...o.lamp });
  return { left: [x - arm * .42, ay - 7], right: [x + arm * .42, ay - 7], top: [x, top] };
}

// a street lamp head (on a pole or a wall) and its light — registers a light (id) that glows and can flicker
export function lamp(p, o) {
  const { x, y } = o, col = o.color || '#ffd9a0', w = o.w ?? 26;
  if (o.post) { p.line([[x - (o.reachX ?? 0), o.post], [x - (o.reachX ?? 0), y - 20], [x, y - 8]], { width: o.postW ?? 8, color: o.postColor || '#1b2036' }); }
  const L = p.light(o.id || 'lamp', { x, y: y + 4, r: o.r ?? 120, color: col, a: o.a ?? .5, kind: o.kind || 'steady', reach: o.reach ?? 420, k: o.k ?? .55, sy: o.sy ?? 1.1, pool: o.pool });
  p.poly([[x - w / 2, y], [x + w / 2, y], [x + w * .32, y - 10], [x - w * .32, y - 10]], { color: o.headColor || '#2a2f48', brush: 3, alpha: [.4, .7], lit: .4 });
  p.ellipse(x, y + 3, w * .4, 4, { color: mix(col, '#ffffff', .6), brush: 2, alpha: [.6, .9], lit: 0 });
  return L;
}

// a vending machine: box, lit panel of drinks (dabs), buttons, a slot; registers its light
export function vending(p, o) {
  const { x, base } = o, w = o.w ?? 70, h = o.h ?? 150, top = base - h, col = o.color || '#e8a6b8', panel = o.panel || '#fff4e0';
  p.rect(x, top, w, h, { color: col, to: mix(col, '#8a5f86', .25), brush: 5, dir: 90, spread: 6, alpha: [.2, .45], rough: .3 });
  p.rect(x + w * .08, top + h * .07, w * .84, h * .46, { color: panel, to: mix(panel, '#ffd9b0', .5), brush: 4, dir: 0, alpha: [.15, .3], lit: .2 });
  p.dabs(x + w * .12, top + h * .09, w * .76, h * .42, { rows: o.rows ?? 4, colors: o.goods || ['#d94f4f', '#4d8fd6', '#f2c14e', '#6dbb73', '#ffffff', '#f08bb0'], size: w * .1, shelf: '#ffffff' });
  p.rect(x + w * .12, top + h * .6, w * .76, h * .06, { color: mix(col, '#3a2c4a', .5), brush: 3, alpha: [.3, .5] });
  p.rect(x + w * .25, top + h * .78, w * .5, h * .1, { color: mix(col, '#2a2236', .65), brush: 3, alpha: [.3, .5] });
  if (o.snow !== 0) p.snowcap(x, x + w, top, { h: o.snowH ?? 10, over: 4 });
  return p.light(o.id || 'vending', { x: x + w / 2, y: top + h * .3, r: o.r ?? w * 1.6, color: o.light || '#ffe8cf', a: o.a ?? .38, kind: o.kind || 'neon', reach: o.reach ?? w * 3.2, k: o.k ?? .45, sy: .7, area: [x + w * .08, top + h * .07, w * .84, h * .46] });
}

// a small kiosk / shop: body, an awning-roof with snow, a lit opening with shelves of goods, a sign band, light pooling
// out onto the ground. Registers the interior light (id) and a ledge on the roof ('<id>-roof').
export function kiosk(p, o) {
  const { x, base } = o, w = o.w ?? 300, h = o.h ?? 150, top = base - h, body = o.body || '#f0c9c9', roof = o.roof || '#e0b54a', inside = o.inside || '#ffe4c2', id = o.id || 'kiosk';
  const L = p.light(id, { x: x + w * .5, y: top + h * .45, r: o.r ?? w * .9, color: o.light || '#ffd9b0', a: o.a ?? .45, kind: o.kind || 'fluo', reach: o.reach ?? w * 1.9, k: o.k ?? .7, sx: 1.5, sy: .75, area: [x + w * .06, top + h * .18, w * .88, h * .76] });
  p.rect(x, top, w, h, { color: body, to: mix(body, '#8d6f8e', .2), brush: 6, dir: 90, spread: 6, alpha: [.2, .42], rough: .35 });
  p.rect(x + w * .06, top + h * .18, w * .88, h * .78, { color: inside, to: mix(inside, '#ffc58f', .5), brush: 6, dir: 0, alpha: [.15, .3] });
  p.dabs(x + w * .1, top + h * .22, w * .36, h * .7, { rows: o.rows ?? 5, colors: o.goods, size: Math.min(14, w * .035) });
  p.dabs(x + w * .54, top + h * .22, w * .36, h * .7, { rows: o.rows ?? 5, colors: o.goods, size: Math.min(14, w * .035) });
  for (const u of [.06, .5, .94]) p.rect(x + w * u - 3, top + h * .18, 6, h * .82, { color: mix(body, '#6b5470', .35), brush: 3, dir: 90, alpha: [.3, .5] });
  const rh = o.roofH ?? h * .2;
  p.poly([[x - w * .06, top - rh * .1], [x + w * 1.06, top - rh * .1], [x + w * 1.04, top + rh * .9], [x - w * .04, top + rh * .9]], { color: roof, to: mix(roof, '#9a6a3a', .25), brush: 6, dir: 0, spread: 6, alpha: [.2, .45], rough: .4 });
  if (o.sign) p.rect(x + w * .3, top + rh * .15, w * .4, rh * .6, { color: o.sign, brush: 3, alpha: [.2, .4], lit: .3 });
  const cap = p.snowcap(x - w * .07, x + w * 1.07, top - rh * .1, { h: o.snowH ?? 26, over: 10 });
  p.ledge(id + '-roof', x - w * .05, x + w * 1.05, top - rh * .1 - cap.h * .3, { ground: base + 8 });
  p.pool(x + w * .5, base + 22, w * 1.1, 70, o.light || '#ffd9b0', o.poolA ?? .55);
  return L;
}

// a bus shelter: a roof on two posts, a back pane (glass, faintly lit), a bench, a lit ad panel at one end
export function shelter(p, o) {
  const { x, base } = o, w = o.w ?? 340, h = o.h ?? 190, top = base - h, frame = o.frame || '#2a3150', glass = o.glass || '#5d6c9e', ad = o.ad || '#f6e7c8', id = o.id || 'shelter-ad';
  const adW = w * .22, adX = o.adSide === 'left' ? x + w * .02 : x + w * .76;
  const L = p.light(id, { x: adX + adW / 2, y: top + h * .45, r: o.r ?? adW * 1.8, color: o.light || '#ffeccc', a: o.a ?? .5, kind: o.kind || 'fluo', reach: o.reach ?? adW * 4.5, k: o.k ?? .65, sx: 1.2, sy: .9, area: [adX, top + h * .12, adW, h * .7] });
  p.rect(x, top + h * .12, w, h * .7, { color: glass, to: mix(glass, '#2c355a', .4), brush: 8, dir: 90, spread: 4, alpha: [.12, .25], rough: .2 });
  p.rect(adX, top + h * .12, adW, h * .7, { color: ad, to: mix(ad, '#ffd2a6', .5), brush: 5, dir: 90, alpha: [.15, .3], lit: .2 });
  if (o.poster) o.poster(p, adX, top + h * .12, adW, h * .7);
  for (const px of [x, x + w - 8]) p.rect(px, top, 8, h, { color: frame, brush: 3, dir: 90, alpha: [.35, .6] });
  p.rect(x + w * .08, top + h * .62, w * .62, 10, { color: o.bench || '#8a5b3c', brush: 3, dir: 0, alpha: [.3, .6] });
  for (const u of [.12, .62]) p.rect(x + w * u, top + h * .62, 6, h * .38, { color: frame, brush: 2, alpha: [.3, .6] });
  p.poly([[x - w * .05, top - 10], [x + w * 1.05, top - 18], [x + w * 1.05, top + 4], [x - w * .05, top + 8]], { color: o.roof || '#3a4266', brush: 5, dir: 0, alpha: [.25, .5], rough: .3 });
  const cap = p.snowcap(x - w * .06, x + w * 1.06, top - 14, { h: o.snowH ?? 22, over: 8 });
  p.ledge(o.ledge || 'shelter-roof', x - w * .04, x + w * 1.04, top - 14 - cap.h * .3, { ground: base + 6 });
  p.pool(adX + adW / 2, base + 20, adW * 3, 70, o.light || '#ffeccc', o.poolA ?? .5);
  return L;
}

// a tree: 'bare' (branches, snow along the tops) or 'pine' (stacked tiers with snow)
export function tree(p, o) {
  const { x, base, h } = o, col = o.color || '#1f2640', snow = o.snow !== 0;
  if ((o.kind || 'bare') === 'pine') {
    const tiers = o.tiers ?? 5, w = o.w ?? h * .45;
    p.rect(x - 5, base - h * .15, 10, h * .15, { color: '#2a2030', brush: 3, dir: 90 });
    for (let k = 0; k < tiers; k++) { const u = k / tiers, ty = base - h * .12 - h * .85 * u, tw = w * (1 - u * .8), th = h * .32;
      p.poly([[x - tw / 2, ty], [x + tw / 2, ty], [x + tw * .08, ty - th], [x - tw * .08, ty - th]], { color: o.leaf || '#1e3a3c', to: mix(o.leaf || '#1e3a3c', '#0e1c22', .4), brush: 6, dir: -20, spread: 30, alpha: [.25, .5], rough: .8 });
      if (snow) p.snowcap(x - tw * .42, x + tw * .42, ty - th * .18, { h: 8, over: 2, shadow: 0 }); }
    return;
  }
  const R = p.r, branch = (x0, y0, a, len, w, d) => {
    const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len, mx = (x0 + x1) / 2 + (R() - .5) * len * .2, my = (y0 + y1) / 2 + (R() - .5) * len * .2;
    p.line([[x0, y0], [mx, my], [x1, y1]], { width: w, color: col, alpha: .95 });
    if (snow && w > 2.2 && Math.abs(Math.cos(a)) > .25) p.line([[x0, y0 - w * .6], [mx, my - w * .6], [x1, y1 - w * .5]], { width: Math.max(1.5, w * .5), color: o.snowColor || '#e7ecf8', alpha: .85 });
    if (d > 0) { const n = 2 + (R() < .5 ? 1 : 0); for (let k = 0; k < n; k++) branch(x1, y1, a + (R() - .5) * 1.3, len * (.55 + R() * .2), w * .62, d - 1); }
  };
  branch(x, base, -Math.PI / 2 + (R() - .5) * .1, h * .42, o.w ?? 9, o.depth ?? 4);
}

// ───────────── the style's camera (lib/persp.js): things standing in the snow, seen low and at 3/4 ─────────────
// A box `b = box(cam, {...})` from persp.js; each kit below paints its visible faces far → near with the brush.
import { box } from './persp.js';
export { box };
export { view } from "./persp.js";

// the light of an opening in a face (u0..u1 along its bottom) on the snow in front: p.spill's light map — a drift with
// height, lit by facing × falloff, quantised to core / rose / middle / ambient. `cap` < .62 keeps only the middle step
// (a weak source: a vending machine); `reach` (× the opening's height) sets how far it goes.
export function spill(p, cam, face, o = {}) {
  const u0 = o.u0 ?? .05, u1 = o.u1 ?? .95, [nx, nz] = face.n, A = face.world(u0, 0), B = face.world(u1, 0);
  const P0 = cam.P(A[0] + nx * .03, 0, A[2] + nz * .03), P1 = cam.P(B[0] + nx * .03, 0, B[2] + nz * .03);
  const H0 = Math.abs(face.at(.5, o.v1 ?? 1)[1] - face.at(.5, 0)[1]);           // the opening's height on screen
  p.keep(q => q.spill(P0, P1, H0, { ...o, scale: cam.s(face.depth) / 120 }));   // painted in order (things in front still cover it), kept flat through the repaint
  return [P0, P1];
}

// the ground under a lit roof (a shelter, an awning, a stall): its footprint lit, brightest of all, running into the
// spill's bank in front so the light is unbroken from the base out
export function litFloor(p, b, o = {}) {
  const q = [b.front.at(0, 0), b.front.at(1, 0), b.back.at(0, 0), b.back.at(1, 0)], ys = q.map(v => v[1]);
  p.poly(q, { color: o.far || '#f2c4b4', to: o.color || '#f9d8c8', grad: [0, Math.min(...ys), 0, Math.max(...ys)], brush: 6, dir: 0, spread: 8, alpha: [.4, .7], rough: .8, lit: 0 });
}

// a warm bright line along an edge that faces a light (the rim the source puts on every shelf and machine edge)
export function rim(p, a, b, o = {}) { p.line([a, b], { width: o.width ?? 3, color: o.color || '#fff0dc', alpha: o.alpha ?? .85, lit: 0 }); p.glow((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(b[0] - a[0], b[1] - a[1]) * .6, o.color || '#ffe6cc', .18, (o.width ?? 3) * 6); }

// paint a box's visible faces: colors { front, back, left, right, top, bottom } (missing → side = front darkened)
export function solid(p, b, o = {}) {
  const base = o.color || '#8a8fb8', side = o.side || mix(base, '#2a2f55', .28), top = o.top || mix(base, '#ffffff', .35);
  const col = f => o[f.name] || (f.name === 'front' || f.name === 'back' ? base : f.name === 'top' ? top : f.name === 'bottom' ? mix(base, '#1c2040', .4) : side);
  for (const f of b.visible) p.poly(f.quad(0, 0, 1, 1), { color: col(f), to: o.to ? mix(col(f), o.to, .5) : undefined, brush: o.brush ?? 6, dir: f.name === 'top' || f.name === 'bottom' ? 0 : (o.dir ?? 90), spread: 10, alpha: o.alpha || [.25, .5], rough: o.rough ?? .3, lit: o.lit });
  return b;
}

// the snow field from the horizon down: far lavender → near pale, laid in flat strokes, with soft drifts and tracks
export function snowfield(p, cam, o = {}) {
  const near = o.color || '#dfe4f6', far = o.far || '#a9b2dc', y0 = cam.hy - 6;
  p.rect(-p.W * .2, y0, p.W * 1.4, p.H * 1.3 - y0, { color: far, to: near, grad: [0, y0, 0, p.H], brush: o.brush ?? 18, dir: 0, spread: 6, density: 1.2, alpha: [.3, .6], jitter: { h: 8, s: .14, l: .06 }, rough: .6, lit: o.lit ?? .15 });   // the field barely takes the scene's light: light on snow is the spill's
  for (const t of o.tracks || []) p.line(t.map(([x, z]) => cam.P(x, 0, z)), { width: o.trackW ?? 7, color: o.trackColor || mix(far, '#6f78b4', .3), alpha: .35 });
  // the crust: bright wind-packed dabs and cool hollows, denser and bigger toward the eye
  const R = p.r; for (let i = 0; i < (o.crust ?? 420); i++) { const v = Math.pow(R(), .7), y = y0 + 8 + v * (p.H - y0 + 40), sc = .3 + v * 1.4, x = -100 + R() * (p.W + 200), bright = R() < .55;
    const w = 22 * sc * (1 + R()); p.blot(x, y, w, w * (.3 + R() * .2), (R() - .5) * .2, bright ? mix(near, '#ffffff', .2 + R() * .2) : mix(far, '#566c9c', .15 + R() * .2), bright ? .4 : .35); }   // broad soft lumps, not ripples
  for (const [x, z, w, h] of o.drifts || []) { const [sx, sy] = cam.P(x, 0, z), s = cam.s(z); p.mound(sx - w * s / 2, sx + w * s / 2, sy, h * s, { color: o.drift || mix(near, '#ffffff', .3), to: near, depth: 20, brush: Math.max(6, s * .12) }); }
}

// an apartment block: front and side faces, a dense window grid on each (2.8 m floors), some lit warm, some live
export function block(p, cam, o) {
  const b = box(cam, { x: o.x, z: o.z, w: o.w ?? 30, d: o.d ?? 14, h: o.h ?? 50, yaw: o.yaw ?? 0 });
  const col = o.color || '#7c8bc2', side = o.side || mix(col, '#384274', .3);
  for (const f of b.visible) { if (f.name === 'top' || f.name === 'bottom') continue;
    p.poly(f.quad(0, 0, 1, 1), { color: f.name === 'front' || f.name === 'back' ? col : side, to: mix(f.name === 'front' ? col : side, '#4a5488', .25), brush: o.brush ?? 10, dir: 90, spread: 6, alpha: [.25, .45], rough: .3 });
    const floors = Math.max(2, Math.round(f.h / (o.floor ?? 2.8))), cols = Math.max(1, Math.round(f.w / (o.bay ?? 3.2)));
    p.faceWindows(f, { cols, rows: floors, lit: o.lit ?? .3, live: f.name === 'front' ? (o.live ?? 2) : 0, gx: o.gx ?? .45, gy: o.gy ?? .42, mu: [.04, .04], mv: [.02, .02], dark: o.dark || mix(col, '#2e3866', .4), warm: o.warm, skip: o.skip });
    // structure: every other bay a shade darker (the wall between window columns), so the slab reads as a building
    for (let k = 0; k < cols; k += 2) p.poly(f.quad(k / cols, 0, (k + .35) / cols, 1), { color: mix(f.name === 'front' ? col : side, '#2c3863', .18), brush: o.brush ?? 10, dir: 90, spread: 4, alpha: [.2, .35], lit: 0 });
    if (o.bands !== 0) for (let k = 1; k < floors; k++) p.line([f.at(0, k / floors), f.at(1, k / floors)], { width: Math.max(1, cam.s(f.depth) * .12), color: mix(col, '#ffffff', .25), alpha: .35, lit: 0 });
  }
  return b;
}

// a post (lamp / utility): a tapered pole from the ground, a crossarm, optional wires out of frame and a lamp
// (registers light `o.lamp.id`)
export function post(p, cam, o) {
  const { x, z } = o, h = o.h ?? 7.5, s = cam.s(z), base = cam.P(x, 0, z), top = cam.P(x, h, z), col = o.color || '#2a2e48';
  p.poly([[top[0] - s * .05, top[1]], [top[0] + s * .05, top[1]], [base[0] + s * .08, base[1]], [base[0] - s * .08, base[1]]], { color: col, to: mix(col, '#151830', .3), brush: Math.max(3, s * .06), dir: 90, alpha: [.4, .7], rough: .3 });
  if (o.arm !== 0) { const a0 = cam.P(x - .7, h - .5, z), a1 = cam.P(x + .7, h - .5, z); p.line([a0, a1], { width: s * .09, color: col }); p.snowline([a0, a1], { h: s * .1, taper: 6 }); }
  for (const w of o.wires || []) p.wire(cam.P(x + (w[0] ?? 0), h - .5, z), w[1], w[2] ?? 40, { color: mix(col, '#8f9ad0', .35), width: Math.max(1.5, s * .018), alpha: .7 });
  let L = null;
  if (o.lamp) { const lx = x + (o.lamp.dx ?? -1.1), ly = h - (o.lamp.dy ?? .9), hp = cam.P(lx, ly, z);
    p.line([cam.P(x, ly + .35, z), cam.P(lx + .25, ly + .3, z), hp], { width: s * .06, color: col });
    L = p.light(o.lamp.id || 'lamp', { x: hp[0], y: hp[1] + s * .08, r: o.lamp.r ?? s * 1.3, color: o.lamp.color || '#ffc98a', a: o.lamp.a ?? .5, kind: o.lamp.kind || 'steady', reach: o.lamp.reach ?? s * 4, k: o.lamp.k ?? .55, sy: 1.4 });
    p.ellipse(hp[0], hp[1] + s * .04, s * .22, s * .07, { color: mix(o.lamp.color || '#ffc98a', '#ffffff', .6), brush: 2, lit: 0, alpha: [.7, .95] }); }
  if (o.snow !== 0) p.snowline([cam.P(x - .12, h, z), cam.P(x + .12, h, z)], { h: s * .12, taper: 4 });
  return L;
}

// a vending machine as a box: body, lit panel of drinks on its front, slot, snow on top; registers its light
export function vend(p, cam, o) {
  const b = box(cam, { x: o.x, z: o.z, w: o.w ?? .95, d: o.d ?? .8, h: o.h ?? 1.85, yaw: o.yaw ?? 0 }), col = o.color || '#f0a6c0';
  solid(p, b, { color: col, side: mix(col, '#7d5a8e', .3), brush: Math.max(3, cam.s(o.z) * .05), top: '#eef2fb' });
  const f = b.front, s = cam.s(o.z), panel = f.quad(.1, .45, .9, .92), xs = panel.map(q => q[0]), ys = panel.map(q => q[1]);
  p.poly(panel, { color: o.panel || '#fff5e8', brush: 3, alpha: [.2, .4], lit: .2 });
  p.dabs(Math.min(...xs) + 2, Math.min(...ys) + 2, Math.max(...xs) - Math.min(...xs) - 4, Math.max(...ys) - Math.min(...ys) - 4, { rows: 4, colors: o.goods || ['#e2574f', '#4a86d6', '#f2c14e', '#6dbb73', '#ffffff', '#f07fa8'], size: s * .07, shelf: '#ffffff', lit: 0 });
  p.face(f, .2, .12, .8, .22, { color: mix(col, '#3a2c4a', .55), brush: 2, alpha: [.4, .6] });
  p.face(f, .62, .3, .82, .4, { color: mix(col, '#3a2c4a', .4), brush: 2, alpha: [.4, .6] });
  p.snowline([b.front.at(0, 1), b.front.at(1, 1), b.right.vis ? b.right.at(1, 1) : b.front.at(1, 1)], { h: s * .13, taper: 4 });
  if (o.rim !== false) rim(p, f.at(0, .02), f.at(0, .98), { width: s * .03, color: '#ffe8dc', alpha: .7 });
  if (o.spill !== false) spill(p, cam, f, { u0: .02, u1: .98, v1: .5, cap: .55, reach: .3 });
  p.late(q => q.contact(f.at(0, 0), f.at(1, 0), { width: Math.max(2, s * .025) }));
  const c = f.at(.5, .7);
  return p.light(o.id || 'vend', { x: c[0], y: c[1], r: o.r ?? s * 1.2, color: o.light || '#fff0e4', a: o.a ?? .14, kind: o.kind || 'neon', reach: o.reach ?? s * 3, k: o.k ?? .45, sy: .8, area: [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)] });
}

// a bus shelter at 3/4: four posts, a roof slab (registers ledge 'shelter-roof'), a lit back panel, a lightbox ad at
// one end (registers light 'shelter-ad'), a bench; a tube under the roof floods it (light 'shelter-tube', fluo)
export function shelter3(p, cam, o) {
  const { x, z } = o, yaw = o.yaw ?? -18, w = o.w ?? 5.2, d = o.d ?? 1.7, h = o.h ?? 2.45, s = cam.s(z);
  const frame = o.frame || '#3a3f63', roofC = o.roof || '#d9764e', glass = o.glass || '#ffe6df';
  const B = (lx, lz, bw, bd, bh, y0 = 0) => { const a = yaw * Math.PI / 180; return box(cam, { x: x + lx * Math.cos(a) - lz * Math.sin(a), z: z + lx * Math.sin(a) + lz * Math.cos(a), w: bw, d: bd, h: bh, y0, yaw }); };
  const inside = B(0, 0, w, d, h), c0 = inside.front.at(.5, .55);
  const tube = p.light('shelter-tube', { x: c0[0], y: c0[1], r: s * w * .8, color: o.light || '#ffe2d8', a: .1, kind: 'fluo', reach: s * 4.2, k: o.k ?? .85, sx: 1.6, sy: .7, area: (() => { const q = inside.front.quad(0, 0, 1, 1), xs = q.map(v => v[0]), ys = q.map(v => v[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]; })() });
  const adB = B(w / 2 - .7, .05, 1.25, .28, 2.0, .1), ac = adB.front.at(.5, .88);   // the lightbox's white top, above the poster
  const ad = p.light('shelter-ad', { x: ac[0], y: ac[1], r: s * 1.2, color: o.adLight || '#fff1e6', a: .16, kind: 'fluo', reach: s * 3.6, k: .75, sy: .9 });
  // back panel (lit glass), bench, posts behind; the ad box; the roof; the front posts
  litFloor(p, inside, { color: o.floor || '#fde4d8' });                              // the lit ground under the roof first
  // the back panel is the lamp: hot under the tube at the top, peach, then pink toward the floor
  const back = solid(p, B(-.6, d / 2 - .06, w - 1.5, .08, 2.0, .25), { color: o.lampTop || '#ffefb8', to: o.lampLow || '#e59a92', side: '#d9a6a8', brush: Math.max(3, s * .06), dir: 90, lit: 0 });   // the lamp itself takes no light
  p.face(back.front, 0, .3, 1, .7, { color: '#f6c09e', brush: Math.max(3, s * .06), dir: 90, alpha: [.3, .5], lit: 0 });
  // what shows through the lit glass: a route map, a timetable, the frame between panes, a bin
  p.face(back.front, .08, .42, .34, .86, { color: '#f6d9c6', brush: 3, alpha: [.3, .5], lit: .3 });
  for (let k = 0; k < 5; k++) p.face(back.front, .1, .5 + k * .07, .3, .53 + k * .07, { color: ['#5b77b8', '#e06a5d', '#62a07a', '#f0b84e', '#5b77b8'][k], brush: 2, alpha: [.5, .7], lit: .2 });
  p.face(back.front, .42, .5, .6, .82, { color: '#fff3df', brush: 2, alpha: [.4, .6], lit: .2 });
  for (const u of [.37, .66]) p.face(back.front, u, 0, u + .012, 1, { color: '#f6dcc8', brush: 2, alpha: [.6, .85], lit: 0 });   // cream pane frames, lost in the glow
  p.late(q => q.contact(back.front.at(0, 0), back.front.at(1, 0), { width: Math.max(2, s * .025) }));
  solid(p, B(-w / 2 + .5, d / 2 - .45, .4, .4, .7), { color: '#b98a96', top: '#f4e2d8', brush: 3 });
  solid(p, B(-.6, d / 2 - .35, w - 2, .42, .1, .45), { color: o.bench || '#9b5f3d', brush: 3, dir: 0 });
  const post = (lx, lz, rimU) => { const b = solid(p, B(lx, lz, .1, .1, h), { color: o.post || '#7a6378', brush: 2, dir: 90 }); rim(p, b.front.at(rimU, .02), b.front.at(rimU, .98), { width: Math.max(1, s * .012), color: '#f2c6b8', alpha: .8 }); p.late(q => q.contact(b.front.at(-.5, 0), b.front.at(1.5, 0), { width: Math.max(2, s * .02) })); };
  post(-w / 2 + .1, d / 2 - .1, .9); post(w / 2 - .1, d / 2 - .1, .1);
  solid(p, adB, { color: o.post || '#7a6378', front: o.ad || '#fff3dc', brush: Math.max(3, s * .05), dir: 90 });
  for (const [u0, v0, u1, v1] of [[0, 0, .05, 1], [.95, 0, 1, 1], [0, 0, 1, .03], [0, .97, 1, 1]]) p.face(adB.front, u0, v0, u1, v1, { color: '#f0c4bc', brush: 2, alpha: [.6, .85], lit: 0 });
  p.late(q => q.contact(adB.front.at(0, 0), adB.front.at(1, 0), { width: Math.max(2, s * .025) }));
  if (o.poster) o.poster(p, adB.front);
  const roof = B(0, 0, w + .9, d + .8, o.roofH ?? .42, h);
  // the roof's outward faces are a DIM ochre the light does not reach (sponged), so the opening under it blazes
  solid(p, roof, { color: roofC, top: '#eef2fb', side: mix(roofC, '#5a4030', .3), bottom: o.under || '#f2c9ac', brush: Math.max(3, s * .05), dir: 0 });
  for (const f2 of [roof.front, roof.right, roof.left]) if (f2.vis) for (let k = 0; k < 60; k++) { const q = f2.at(p.r(), p.r()); p.ctx.globalCompositeOperation = 'multiply'; p.blot(q[0], q[1], s * p.rr(.04, .1), s * p.rr(.02, .05), p.r() * 3, '#c9b48e', .35); p.ctx.globalCompositeOperation = 'source-over'; }
  post(-w / 2 + .1, -d / 2 + .1, .9); post(w / 2 - .1, -d / 2 + .1, .1);
  // snow heaped on the roof: along the front top edge and the near end
  const fe = [roof.front.at(0, 1), roof.front.at(1, 1)], cap = p.snowline(roof.right.vis ? [...fe, roof.right.at(1, 1)] : fe, { h: s * (o.snowH ?? .34), taper: 2.2 });
  const [l0, l1] = fe; p.ledge('shelter-roof', l0[0], l1[0], (l0[1] + l1[1]) / 2 - s * .1, { ground: cam.ground(z - d / 2 - .6) });
  // the canopy lip: one hard bright line along the opening, fading to lilac at the ends
  const lip = (u0, u1, c, wd, q = p) => q.line([roof.front.at(u0, .02), roof.front.at(u1, .02)], { width: wd, color: c, alpha: .95, lit: 0 });
  p.late(q => { lip(.12, .88, '#fbd4cd', Math.max(2, s * .045), q); lip(.02, .12, '#d0c1d2', Math.max(1.5, s * .03), q); lip(.88, .98, '#d0c1d2', Math.max(1.5, s * .03), q); });
  // halation: the lit interior eats its frames a little, then stops
  { const q = inside.front.quad(0, 0, 1, 1), xs = q.map(v => v[0]), ys = q.map(v => v[1]); p.late(q2 => q2.halate([Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)], { blur: s * h * .025, grow: s * h * .04, alpha: .28 })); }
  // the light on the snow in front: the light map
  spill(p, cam, inside.front, { u0: -.02, u1: 1.04 });
  return { tube, ad, inside, roof, cap };
}
