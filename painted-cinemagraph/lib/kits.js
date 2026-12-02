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
