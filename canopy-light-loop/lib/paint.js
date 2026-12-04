// canopy-light-loop · paint.js — every picture the wood needs, drawn in code at load (Canvas 2D, seeded).
// Nothing is loaded from a file: a species brings a leaf shape and a bark kind (or its own painters), and these turn
// them into textures. Colour is applied in the shaders (seasons recolour the same picture), so the leaf atlas holds
// values and masks, not colours:
//   leaf atlas  R = the leaf's value (veins, mottle)   G = twig mask   B = the bare winter twig   A = leaves + twig
//   bark        RGB = the bark's colour (sRGB), A = relief (for a little bump)
//   feather     R = vane value (bars, dark tip)   G = translucency (how much sun gets through)   A = shape
//
//   leafAtlas(species, seed)   → canvas 512×512 (2×2 variants)
//   barkTexture(species, seed) → canvas 256×512, tiles both ways
//   litterTexture(cfg, seed)   → canvas 512×512, tiles both ways (the forest floor)
//   featherTexture(seed, bars) → canvas 256×64
//   LEAF_SHAPES                the built-in leaf outlines; a species may pass its own shape(ctx, length, width, R)
import { rng } from './grow.js';

const TAU = Math.PI * 2;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// A leaf outline along +x from the stalk (0,0) to the tip (len,0). Each draws a closed path (no fill/stroke).
export const LEAF_SHAPES = {
  ovate(c, l, w) { c.moveTo(0, 0); c.bezierCurveTo(l * .25, -w * .95, l * .75, -w * .7, l, 0); c.bezierCurveTo(l * .75, w * .7, l * .25, w * .95, 0, 0); },
  birch(c, l, w, R) { // triangular-ovate, doubly serrate, a drawn-out tip
    const n = 16, e = i => { const u = i / n; return w * (u < .3 ? Math.sqrt(u / .3) : Math.pow((1 - u) / .7, 1.25)) * (i % 2 ? 1 : .86) * (1 + (R() - .5) * .08); };
    c.moveTo(0, 0);
    for (let i = 1; i <= n; i++) c.lineTo(l * i / n, -e(i));
    for (let i = n - 1; i >= 0; i--) c.lineTo(l * i / n, e(i));
  },
  palmate(c, l, w) { // five lobes (maple)
    c.moveTo(0, 0);
    const lobes = [[-70, .62], [-35, .9], [0, 1], [35, .9], [70, .62]];
    for (let i = 0; i < lobes.length; i++) {
      const [a, r] = lobes[i], ar = a * Math.PI / 180, tip = [Math.cos(ar) * l * r, Math.sin(ar) * l * r];
      const prev = i ? lobes[i - 1][0] : -100, mid = (a + prev) / 2 * Math.PI / 180;
      c.lineTo(Math.cos(mid) * l * .32, Math.sin(mid) * l * .32);
      c.quadraticCurveTo(Math.cos(ar - .25) * l * r * .8, Math.sin(ar - .25) * l * r * .8, tip[0], tip[1]);
      c.quadraticCurveTo(Math.cos(ar + .25) * l * r * .8, Math.sin(ar + .25) * l * r * .8, Math.cos(ar + .3) * l * .4, Math.sin(ar + .3) * l * .4);
    }
    c.lineTo(0, 0); void w;
  },
  fan(c, l, w) { c.moveTo(0, 0); c.lineTo(l * .55, -w * .25); c.quadraticCurveTo(l * 1.05, -w * 1.1, l * 1.02, 0); c.quadraticCurveTo(l * 1.05, w * 1.1, l * .55, w * .25); c.closePath(); },
  heart(c, l, w) { c.moveTo(0, 0); c.bezierCurveTo(-l * .1, -w * 1.1, l * .7, -w * 1.0, l, 0); c.bezierCurveTo(l * .7, w * 1.0, -l * .1, w * 1.1, 0, 0); },
  lance(c, l, w) { c.moveTo(0, 0); c.quadraticCurveTo(l * .4, -w * .6, l, 0); c.quadraticCurveTo(l * .4, w * .6, 0, 0); },
  needles: null, // drawn as a tuft of strokes, not a filled outline (pines)
};

// one variant of a spray: a twig from the hub (bottom middle, 17.5% up) with leaves along it
function spray(sp, R, S) {
  const leafC = mk(S, S), twigC = mk(S, S), bareC = mk(S, S);
  const lc = leafC.getContext('2d'), tc = twigC.getContext('2d'), bc = bareC.getContext('2d');
  const L = sp.leaf || {}, shapeName = L.shape || 'ovate', shape = typeof L.draw === 'function' ? L.draw : LEAF_SHAPES[shapeName];
  const hub = [S / 2, S * (1 - .175)], top = [S / 2 + (R() - .5) * S * .25, S * .1];
  const twigPath = (c, w, wig) => {
    c.beginPath(); c.moveTo(...hub);
    const m1 = [hub[0] + (R() - .5) * S * wig, S * .55];
    c.quadraticCurveTo(m1[0], m1[1], top[0], top[1]); c.lineWidth = w; c.lineCap = 'round'; c.stroke();
    return t => { const u = 1 - t; return [u * u * hub[0] + 2 * u * t * m1[0] + t * t * top[0], u * u * hub[1] + 2 * u * t * m1[1] + t * t * top[1]]; };
  };
  tc.strokeStyle = '#fff'; const along = twigPath(tc, S * .012, .3);
  // winter: a bare zigzag shoot with side twiglets and long buds, drawn on its own channel
  bc.strokeStyle = '#fff'; bc.fillStyle = '#fff'; bc.lineCap = 'round';
  {
    let p = [...hub]; const n = 6;
    for (let i = 0; i < n; i++) {
      const q = [p[0] + (i % 2 ? 1 : -1) * S * .035 + (R() - .5) * S * .02, p[1] - S * .72 / n];
      bc.lineWidth = S * .011 * (1 - i / n * .6); bc.beginPath(); bc.moveTo(...p); bc.lineTo(...q); bc.stroke();
      // side twiglet + bud
      const s = i % 2 ? -1 : 1, e = [q[0] + s * S * R.range(.08, .16), q[1] - S * R.range(.03, .09)];
      bc.lineWidth = S * .005; bc.beginPath(); bc.moveTo(...q); bc.lineTo(...e); bc.stroke();
      bc.save(); bc.translate(...e); bc.rotate(Math.atan2(e[1] - q[1], e[0] - q[0])); bc.beginPath(); bc.ellipse(S * .012, 0, S * .016, S * .005, 0, 0, TAU); bc.fill(); bc.restore();
      p = q;
    }
  }
  // leaves
  const n = L.count ?? (shapeName === 'needles' ? 9 : 5);
  const lenM = L.length ?? .42, widM = L.width ?? .45;
  for (let i = 0; i < n; i++) {
    const t = .2 + .8 * (i + .3 + R() * .4) / n, [x, y] = along(Math.min(1, t));
    const side = i % 2 ? 1 : -1, a = -Math.PI / 2 + side * (L.angle ?? 55) * Math.PI / 180 * R.range(.7, 1.2) + (t > .95 ? -side * .9 : 0);
    const l = S * lenM * R.range(.8, 1.1) * (1 - .25 * (1 - t)), w = l * widM * .5;
    lc.save(); lc.translate(x, y); lc.rotate(a);
    if (shapeName === 'needles') {
      // a tuft: thin needles fanning from the shoot, two shades
      for (let k = 0; k < 26; k++) {
        const aa = (R() - .5) * 1.3, ll = l * R.range(.65, 1.05), v = R.range(.55, 1);
        lc.strokeStyle = `rgb(${255 * v},${255 * v},${255 * v})`; lc.lineWidth = S * .0065;
        lc.beginPath(); lc.moveTo(0, 0); lc.quadraticCurveTo(ll * .5 * Math.cos(aa), ll * .5 * Math.sin(aa) + l * .03, ll * Math.cos(aa), ll * Math.sin(aa)); lc.stroke();
      }
    } else {
      lc.beginPath(); shape(lc, l, w, R); lc.closePath();
      // base value with a mottle; veins darker, straight from the midrib (a pleated beech, a birch)
      const g = lc.createLinearGradient(0, -w, 0, w); const v0 = R.range(.72, .92);
      g.addColorStop(0, `rgb(${255 * v0 * .9},0,0)`); g.addColorStop(.5, `rgb(${255 * v0},0,0)`); g.addColorStop(1, `rgb(${255 * v0 * .82},0,0)`);
      lc.fillStyle = g; lc.fill();
      lc.save(); lc.clip();
      for (let k = 0; k < 7; k++) { lc.fillStyle = `rgba(255,0,0,${R.range(.04, .12)})`; lc.beginPath(); lc.arc(R() * l, (R() - .5) * w * 2, R.range(.05, .2) * l, 0, TAU); lc.fill(); }
      lc.strokeStyle = 'rgba(0,0,0,.28)'; lc.lineWidth = S * .004; lc.beginPath(); lc.moveTo(0, 0); lc.lineTo(l, 0); lc.stroke();
      const veins = L.veins ?? 7; lc.lineWidth = S * .0025;
      for (let k = 1; k <= veins; k++) { const u = k / (veins + 1) * l; for (const s of [-1, 1]) { lc.beginPath(); lc.moveTo(u, 0); lc.lineTo(u + w * .7, s * w * .95); lc.stroke(); } }
      lc.restore();
    }
    lc.restore();
    // a stalk to the twig
    tc.lineWidth = S * .005; tc.beginPath(); tc.moveTo(x, y); tc.lineTo(x + Math.cos(a) * S * .02, y + Math.sin(a) * S * .02); tc.stroke();
  }
  return { leafC, twigC, bareC };
}

export function leafAtlas(sp, seed = 1) {
  const S = 256, R = rng(seed * 31 + 5), out = mk(S * 2, S * 2), o = out.getContext('2d');
  const img = o.createImageData(S * 2, S * 2);
  for (let v = 0; v < 4; v++) {
    const { leafC, twigC, bareC } = spray(sp, R, S);
    const ld = leafC.getContext('2d').getImageData(0, 0, S, S).data, td = twigC.getContext('2d').getImageData(0, 0, S, S).data, bd = bareC.getContext('2d').getImageData(0, 0, S, S).data;
    const ox = (v % 2) * S, oy = Math.floor(v / 2) * S;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4, j = ((oy + y) * S * 2 + ox + x) * 4;
      const la = ld[i + 3] / 255, ta = td[i + 3] / 255;
      const a = Math.max(la, ta);
      img.data[j] = a > 0 ? Math.round(ld[i] * la + 150 * (1 - la)) : 0;   // value (twig parts read as a mid value)
      img.data[j + 1] = Math.round(255 * ta * (1 - la));                     // twig mask (twig not under a leaf)
      img.data[j + 2] = bd[i + 3];                                           // bare winter twig
      img.data[j + 3] = Math.round(255 * a);
    }
  }
  o.putImageData(img, 0, 0);
  return out;
}

// draw f(ctx) nine times so a shape crossing an edge comes back on the other side
const wrap = (c, W, H, f) => { for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) { c.save(); c.translate(dx, dy); f(); c.restore(); } };

export function barkTexture(sp, seed = 1) {
  const W = 256, H = 512, R = rng(seed * 13 + 1), cv = mk(W, H), c = cv.getContext('2d');
  const B = sp.bark || {}, kind = B.kind || 'smooth', base = B.color || '#8d8a80', dark = B.dark || '#3a352e', light = B.light || '#c9c4b5', accent = B.accent || '#9aa37a';
  if (typeof B.draw === 'function') { B.draw(c, W, H, R); return cv; }
  c.fillStyle = base; c.fillRect(0, 0, W, H);
  // a soft mottle everywhere
  for (let i = 0; i < 260; i++) { const x = R() * W, y = R() * H, r = R.range(6, 30); wrap(c, W, H, () => { c.fillStyle = R() < .5 ? light : dark; c.globalAlpha = R.range(.03, .09); c.beginPath(); c.ellipse(x, y, r, r * R.range(.6, 2.2), 0, 0, TAU); c.fill(); }); }
  c.globalAlpha = 1;
  if (kind === 'smooth') {               // beech: smooth grey, lenticels, a little lichen, branch scars
    for (let i = 0; i < 160; i++) { const x = R() * W, y = R() * H; wrap(c, W, H, () => { c.fillStyle = dark; c.globalAlpha = .25; c.fillRect(x, y, R.range(3, 9), 1.2); }); }
    for (let i = 0; i < 22; i++) { const x = R() * W, y = R() * H, r = R.range(5, 16); wrap(c, W, H, () => { c.fillStyle = accent; c.globalAlpha = .25; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }); }
    for (let i = 0; i < 4; i++) { const x = R() * W, y = R() * H; wrap(c, W, H, () => { c.strokeStyle = dark; c.globalAlpha = .45; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 14, y + 6); c.quadraticCurveTo(x, y - 8, x + 14, y + 6); c.stroke(); }); }
  } else if (kind === 'birch') {         // white with dark horizontal lenticels and black diamonds below limbs
    c.fillStyle = light; c.globalAlpha = .6; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 230; i++) { const x = R() * W, y = R() * H, w = R.range(8, 40); wrap(c, W, H, () => { c.fillStyle = dark; c.globalAlpha = R.range(.35, .8); c.fillRect(x, y, w, R.range(1.2, 3.2)); }); }
    for (let i = 0; i < 7; i++) { const x = R() * W, y = R() * H, w = R.range(14, 34), h = R.range(10, 26); wrap(c, W, H, () => { c.fillStyle = dark; c.globalAlpha = .9; c.beginPath(); c.moveTo(x - w, y); c.lineTo(x, y - h * .4); c.lineTo(x + w, y); c.lineTo(x, y + h); c.closePath(); c.fill(); }); }
  } else if (kind === 'plated') {        // pine: plates of orange separated by dark fissures
    for (let i = 0; i < 150; i++) { const x = R() * W, y = R() * H, w = R.range(16, 46), h = R.range(24, 70); wrap(c, W, H, () => { c.fillStyle = R() < .5 ? light : base; c.globalAlpha = .85; c.beginPath(); c.ellipse(x, y, w / 2, h / 2, (R() - .5) * .3, 0, TAU); c.fill(); c.strokeStyle = dark; c.lineWidth = R.range(2, 5); c.globalAlpha = .9; c.stroke(); }); }
  } else if (kind === 'furrowed') {      // oak, chestnut: deep vertical furrows that braid
    for (let i = 0; i < 70; i++) { let x = R() * W; const y0 = R() * H, l = R.range(80, 260); wrap(c, W, H, () => { c.strokeStyle = dark; c.globalAlpha = .8; c.lineWidth = R.range(2, 6); c.beginPath(); c.moveTo(x, y0); for (let y = y0; y < y0 + l; y += 16) c.lineTo(x += (R() - .5) * 8, y); c.stroke(); }); }
  }
  c.globalAlpha = 1;
  return cv;
}

export function litterTexture(cfg = {}, seed = 1) {
  const S = 512, R = rng(seed * 17 + 9), cv = mk(S, S), c = cv.getContext('2d');
  c.fillStyle = cfg.color || '#4a3a28'; c.fillRect(0, 0, S, S);
  const cols = cfg.colors || ['#6b4a2b', '#7d5a33', '#3b2d1f', '#8a6a3e', '#55472c'];
  for (let i = 0; i < 1600; i++) {
    const x = R() * S, y = R() * S, l = R.range(6, 18), a = R() * TAU, col = R.pick(cols);
    wrap(c, S, S, () => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.globalAlpha = R.range(.5, .95); c.beginPath(); c.ellipse(0, 0, l, l * .45, 0, 0, TAU); c.fill(); c.restore(); });
  }
  return cv;
}

export function featherTexture(seed = 1, bars = 4) {
  const W = 256, H = 64, R = rng(seed * 7 + 2), cv = mk(W, H), c = cv.getContext('2d');
  const img = c.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = (y + .5) / H * 2 - 1;                       // u along the feather, v across (shaft at 0)
    const half = Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.05 + .02)), .35) * (u > .82 ? Math.sqrt(Math.max(0, 1 - (u - .82) / .2)) : 1);
    const inside = Math.abs(v) < half;
    const bar = .5 + .5 * Math.cos(TAU * (u * bars + v * .25 + (R() - .5) * .01));
    const tip = u > .86 ? .45 : 1, shaft = Math.abs(v) < .05 ? .55 : 1;
    const val = (.75 + .25 * Math.pow(bar, 3)) * tip * shaft;
    const tr = (.7 + .3 * Math.abs(v)) * (.72 + .28 * Math.pow(bar, 2)) * (u > .86 ? .55 : 1) * (Math.abs(v) < .05 ? .7 : 1);   // even through the vane; bars and the dark tip as soft shadows
    const i = (y * W + x) * 4;
    img.data[i] = 255 * val; img.data[i + 1] = 255 * tr; img.data[i + 2] = 0; img.data[i + 3] = inside ? 255 : 0;
  }
  c.putImageData(img, 0, 0);
  return cv;
}
