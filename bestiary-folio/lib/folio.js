// bestiary-folio · folio.js — what a folio is made of: the ruled frame and its gold band, thorny vines that run the
// border with leaves, roses, irises, bells and daisies, the illuminated initial, the rubric and the written lines, a
// pointed or round arch for the vignette, the moon disk, ground slabs, water, reeds, a far spire, stars, ripples and
// ink bursts. Every function draws with a quill (lib/quill.js) in virtual px (the page is 1920 × 1080).
// spark, leaf, rose, the disk and the spire are adapted from Inkloop Rune's illustration and site art
// (MIT © 2026 Inkloop contributors — lib/rune/LICENSE); the rest is this skill's.
import { INK, IVORY } from './rune/pigment.js';
import { seeded } from './rune/random.js';

export { INK, IVORY };
export const FONT = '"Folio Serif", "Source Serif 4", Georgia, serif';
const TAU = Math.PI * 2;
export const FAR = '#8a6c52'; // thin brown line for far things (Rune: distant landmarks thinner, brown or blue-grey)

// ---------- small ornaments (Rune) ----------
export function spark(q, x, y, r, fill = 'ochre', angle = 0.1) {
  q.at(x, y, angle, () => {
    q.shape([0, -14, 3, -3, 10, 0, 3, 2, 0, 14, -2, 3, -10, 0, -3, -2], fill, INK, 1.5, 0.35);
    q.line([-1, -6, 0, -1], IVORY, 1.6);
  }, r / 14);
}

export function leaf(q, x, y, angle, size = 1, fill = 'alga', shade = 'pine', vein = 'flax') {
  q.at(x, y, angle, () => {
    q.shape([0, 0, [-18, -8, -11, -20], -13, -25, -7, -24, -1, -38, 6, -26, 11, -28, 10, -21, [20, -10, 0, 0]], fill, INK, 2.1);
    q.shape([0, -1, 1, -25, 5, -17, 8, -21, 6, -6], shade, null);
    q.line([0, -3, -1, -17, 0, -29], vein, 1.7);
    q.line([-8, -16, -1, -10, 7, -17], vein, 1.31);
  }, size);
}

export function rose(q, x, y, size, { petal = 'crimson', face = 'red', light = 'blush' } = {}) {
  q.at(x, y, 0.17, () => {
    for (let j = 0; j < 5; j++)
      q.at(0, 0, j * Math.PI * 0.4, () => {
        q.shape([-13, -2, -18, -15, -13, -21, -6, -22, 1, -26, 11, -23, 14, -15, 11, -2], petal, INK, 1.98);
        q.shape([-13, -12, -12, -20, -2, -20, 2, -23, 10, -21, 10, -17, 2, -13], face, INK, 1.21);
        q.line([-11, -18, -4, -18, 0, -21], light, 1.6);
      });
    q.oval(0, 0, 15, 15, face, INK, 1.88);
    q.shape([-14, 0, -6, -11, 8, -10, 12, -4, 3, -7, -5, -6, -9, 0, -4, 7, 5, 8, 9, 4, 6, 11, -6, 11], petal, INK, 1.56);
    q.line([-5, 1, -1, -4, 6, -2, 5, 3, 0, 4, 0, 1], INK, 2.11);
    q.line([-4, -11, 3, -12], light, 1.64);
  }, size);
}

// ---------- flowers of this skill ----------
export function iris(q, x, y, size = 1, angle = 0, { fall = 'lapis', standard = 'lilac', beard = 'saffron' } = {}) {
  q.at(x, y, angle, () => {
    for (const s of [-1, 1]) q.at(0, 0, 0, () => {
      q.shape([0, -2, [10, 4, 22, 6, 26, 16], [27, 24, 20, 30, 14, 24], [10, 16, 6, 10, 0, 6]], fall, INK, 1.8);
      q.line([4, 3, [12, 8, 18, 14, 20, 22]], beard, 2.2);
      q.hatch(14, 14, 3, 6, 2.6, 2, INK, 0.6, 0.7);
    }, s, 1);
    q.shape([-7, -2, [-12, -16, -6, -30, 0, -36], [6, -30, 12, -16, 7, -2]], standard, INK, 1.7);
    q.shape([-3, -6, [-5, -18, -2, -26, 0, -30], [1, -22, 2, -12, 2, -5]], fall, null);
    q.line([-2, -10, 0, -26], IVORY, 1.2);
    q.shape([-6, 2, 0, -4, 6, 2, 0, 9], 'brass', INK, 1.3);
  }, size);
}

export function bell(q, x, y, size = 1, angle = 0, fill = 'cobalt') {
  q.at(x, y, angle, () => {
    q.line([0, -6, 0, 2], INK, 1.4);
    q.shape([-9, 2, [-11, 14, -12, 22, -15, 26], -8, 24, -4, 28, 0, 24, 4, 28, 8, 24, 15, 26, [12, 22, 11, 14, 9, 2], [3, -2, -3, -2, -9, 2]], fill, INK, 1.6);
    q.line([-5, 5, -6, 18], IVORY, 1.3);
  }, size);
}

export function daisy(q, x, y, size = 1, petal = 'chalk', heart = 'saffron') {
  q.at(x, y, 0.2, () => {
    for (let i = 0; i < 9; i++) q.at(0, 0, (i * TAU) / 9, () => q.shape([-3, -3, -4, -15, 0, -20, 4, -15, 3, -3], petal, INK, 1.3));
    q.oval(0, 0, 6.5, 6.2, heart, INK, 1.5);
    q.dot(-2, -2, 1.6, 1.4, IVORY);
  }, size);
}

const FLOWERS = { rose: (q, x, y, s) => rose(q, x, y, s * 0.9), iris: (q, x, y, s, a) => iris(q, x, y, s, a), bell: (q, x, y, s, a) => bell(q, x, y, s, a), daisy: (q, x, y, s) => daisy(q, x, y, s * 0.9) };

// ---------- the vine: a gold stem cased in ink, leaves, thorns, flowers ----------
// pts: the line it follows ([[x, y], …]); options choose the wave, the spacing and what grows on it.
export function vine(q, pts, { seed = 'vine', amp = 9, wave = 120, stem = 'brass', leafEvery = 64, leafSize = 0.62, leafFill = 'alga', leafShade = 'pine', flowers = ['rose'], flowerEvery = 300, flowerSize = 0.7, thorns = true, offset = 0 } = {}) {
  const roll = seeded(seed);
  const segs = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(l); total += l; }
  const along = (s) => {
    let i = 0; while (i < segs.length - 1 && s > segs[i]) { s -= segs[i]; i++; }
    const a = pts[i], b = pts[i + 1], u = Math.min(1, s / segs[i]), dx = (b[0] - a[0]) / segs[i], dy = (b[1] - a[1]) / segs[i];
    return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, nx: -dy, ny: dx, a: Math.atan2(dy, dx) };
  };
  const at = (s) => { const p = along(s), w = Math.sin(((s + offset) / wave) * TAU) * amp; return { ...p, x: p.x + p.nx * w, y: p.y + p.ny * w }; };
  // the stem in pieces of ~half a wave, so it inks along its length
  const step = wave / 2;
  for (let s = 0; s < total - 1; s += step) {
    const e = Math.min(total, s + step), a = at(s), b = at(s + (e - s) / 3), c = at(s + (2 * (e - s)) / 3), d = at(e);
    const path = [a.x, a.y, [b.x, b.y, c.x, c.y, d.x, d.y]];
    q.line(path, INK, 7.2, 1, 0.8);
    q.line(path, stem, 3.4, 1, 0.6);
  }
  let side = 1, fi = 0;
  for (let s = leafEvery * 0.6; s < total - 10; s += leafEvery * (0.85 + roll() * 0.3)) {
    const p = at(s);
    if (flowers.length && s % flowerEvery < leafEvery && s > flowerEvery * 0.5) {
      const kind = flowers[fi++ % flowers.length];
      FLOWERS[kind](q, p.x + p.nx * 4 * side, p.y + p.ny * 4 * side, flowerSize * (0.85 + roll() * 0.3), p.a + (side > 0 ? -0.3 : 0.3));
    } else {
      leaf(q, p.x, p.y, p.a + side * (Math.PI / 2 + 0.35 + roll() * 0.3) + Math.PI / 2 * 0, leafSize * (0.8 + roll() * 0.4), leafFill, leafShade);
    }
    if (thorns) {
      const t = at(s + leafEvery * 0.45), o = -side;
      q.shape([t.x + t.nx * 2 * o - Math.cos(t.a) * 3, t.y + t.ny * 2 * o - Math.sin(t.a) * 3, t.x + t.nx * 11 * o + Math.cos(t.a) * 4, t.y + t.ny * 11 * o + Math.sin(t.a) * 4, t.x + t.nx * 2 * o + Math.cos(t.a) * 4, t.y + t.ny * 2 * o + Math.sin(t.a) * 4], 'bronze', INK, 1.2);
    }
    side = -side;
  }
}

// ---------- the ruled frame ----------
export function frame(q, { x = 46, y = 46, w = 1828, h = 988, band = 'brass', jewel = 'lapis', inset = 13 } = {}) {
  const sides = (o) => [[x + o, y + o, x + w - o, y + o], [x + w - o, y + o, x + w - o, y + h - o], [x + w - o, y + h - o, x + o, y + h - o], [x + o, y + h - o, x + o, y + o]];
  for (const [a, b, c, d] of sides(0)) q.line([a, b, c, d], INK, 2.6, 1, 0.9);
  // the gold band, as four tapered strips
  for (const [a, b, c, d] of sides(inset / 2)) {
    const n = Math.max(1, Math.round(Math.hypot(c - a, d - b) / 300));
    for (let i = 0; i < n; i++) {
      const u0 = i / n, u1 = (i + 1) / n;
      q.band(a + (c - a) * u0, b + (d - b) * u0, a + (c - a) * u1, b + (d - b) * u1, inset - 2, band, null);
    }
  }
  for (const [a, b, c, d] of sides(inset)) q.line([a, b, c, d], INK, 1.6, 1, 0.7);
  for (const [cx, cy] of [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]) {
    q.at(cx, cy, Math.PI / 4, () => { q.shape([-13, -13, 13, -13, 13, 13, -13, 13], 'brass', INK, 2); q.shape([-8, -8, 8, -8, 8, 8, -8, 8], jewel, INK, 1.4); q.dot(-3, -3, 2.2, 2, IVORY); });
  }
}

// ---------- the illuminated initial ----------
// A chamfered square of gold, a jewel ring and a jewel ground, a chain of diamonds, sparks in the field, the letter
// in gold with an ink casing and one broken light stroke. size = the outer side in px.
export function initial(q, { x, y, size = 230, letter = 'A', ring = 'crimson', ground = 'navy', gold = 'ochre', bandGold = 'brass', chain = ['ochre', 'celadon'], sparks = 6, seed = 'initial' } = {}) {
  const s = size / 256;
  q.at(x, y, 0, () => {
    for (const [r, fill] of [[128, bandGold], [120, gold], [116, ring], [105, bandGold], [101, ground]]) {
      q.shape([-r + 12, -r, r - 13, -r, r, -r + 12, r, r - 15, r - 15, r, -r + 14, r, -r, r - 14, -r, -r + 12], fill, INK, 2.06, 0.92);
    }
    for (let i = 0; i < 4; i++) q.at(0, 0, (i * Math.PI) / 2, () => {
      for (let j = -6; j <= 6; j++) { const xx = j * 16; q.shape([xx - 6, -110, xx, -114, xx + 6, -110, xx, -107], j % 3 ? chain[0] : chain[1], INK, 1.19); }
      q.line([-89, -95, 83, -95], 'flax', 1.3);
    });
    const roll = seeded(seed);
    for (let i = 0; i < sparks; i++) {
      const a = roll(0, TAU), r = roll(62, 86);
      spark(q, Math.cos(a) * r, Math.sin(a) * r, roll(5, 10));
    }
    q.glyph(letter, 2, 8, { font: `700 ${Math.round(190)}px ${FONT}`, fill: gold, width: 5.5 });
  }, s);
}

// ---------- words ----------
// The rubric (red heading), an italic line under it and body lines with ruling, ¶ marks and line fillers.
export function rubric(q, str, x, y, { size = 66, color = 'carmine', align = 'left' } = {}) {
  return q.text(str, x, y, { font: `700 ${size}px ${FONT}`, color, align });
}
export function subtitle(q, str, x, y, { size = 32, color = INK, align = 'left' } = {}) {
  return q.text(str, x, y, { font: `italic 500 ${size}px ${FONT}`, color, align });
}
export function ruling(q, x, y, w, rows, lead) {
  for (let i = 0; i < rows; i++) q.line([x, y + i * lead + 7, x + w, y + i * lead + 7], FAR, 0.6, 0.3, 0.25);
}
export function lines(q, list, x, y, { size = 27, lead = 42, width = 640, color = INK, mark = 'carmine', filler = 'ochre', marks = [0] } = {}) {
  list.forEach((str, i) => {
    const yy = y + i * lead, pil = marks.includes(i);
    const off = pil ? q.text('¶', x, yy, { font: `700 ${size}px ${FONT}`, color: mark }) + 6 : 0;
    const w = q.text(str, x + off, yy, { font: `400 ${size}px ${FONT}`, color });
    const end = x + off + w + 12;
    if (i < list.length - 1 && end < x + width - 40) {
      // a line filler: a gold bar with ink dots to the margin
      q.shape([end, yy - 10, x + width, yy - 11, x + width, yy - 4, end, yy - 5], filler, INK, 1, 0.4);
      for (let d = end + 16; d < x + width - 6; d += 26) q.dot(d, yy - 7.5, 1.6, 1.6, INK);
    }
  });
}

// ---------- the vignette's arch ----------
// A pointed (gothic) or round arch standing on (x, y), w wide, h tall; drawn as ink + gold band + ink.
export function arch(q, { x, y, w, h, kind = 'pointed', band = 'brass', pillar = 'chalk' } = {}) {
  const r = w / 2;
  // the true curve, sampled: a pointed arch is two arcs of radius `w` (an equilateral arch) from each springer; a round
  // one is a half circle. Below the springline the jambs are straight.
  const path = (o) => {
    const xl = x - r + o, xr = x + r - o, n = 18, pts = [[xl, y]];
    if (kind === 'round') {
      const R = r - o, ys = y - h + o + R;
      pts.push([xl, ys]);
      for (let i = 1; i < 2 * n; i++) { const a = Math.PI - (i / (2 * n)) * Math.PI; pts.push([x + Math.cos(a) * R, ys - Math.sin(a) * R]); }
      pts.push([xr, ys]);
    } else {
      const R = w - o, cL = xl + R, cR = xr - R, pa = Math.acos((cL - x) / R), ys = y - h + o * 1.2 + R * Math.sin(pa);
      pts.push([xl, ys]);
      for (let i = 1; i <= n; i++) { const f = (i / n) * pa; pts.push([cL - R * Math.cos(f), ys - R * Math.sin(f)]); }
      for (let i = n - 1; i >= 0; i--) { const f = (i / n) * pa; pts.push([cR + R * Math.cos(f), ys - R * Math.sin(f)]); }
    }
    pts.push([xr, y]);
    return pts.flat();
  };
  q.line(path(0), INK, 3, 1, 0.9);
  q.line(path(7), INK, 12, 1, 0.6);
  q.line(path(7), band, 8, 1, 0.5);
  q.line(path(14), INK, 1.6, 1, 0.6);
  for (const s of [-1, 1]) q.shape([x + s * r - 18, y, x + s * r + 18, y, x + s * r + 14, y - 16, x + s * r - 14, y - 16], pillar, INK, 1.6);
}

// ---------- the moon (or sun) disk with its ticked ring (adapted from Rune's site art) ----------
export function disk(q, x, y, r, { fill = 'apricot', line = FAR, foil = 'ochre', seed = 'disk' } = {}) {
  q.at(x, y, 0, () => {
    q.oval(0, 0, r, r * 0.98, fill, line, 1.8, 0.87);
    q.oval(1, -1, r * 1.035, r * 1.02, null, line, 0.94, 0.8);
    for (let i = 0; i < 72; i++) q.at(0, 0, (i * Math.PI) / 36, () => {
      if (i % 9 === 0) { q.shape([0, -r * 1.03, r * 0.034, -r * 1.1, 0, -r * 1.2, -r * 0.028, -r * 1.1], foil, line, 1.15); }
      else q.line([0, -r * 1.03, 0, i % 3 ? -r * 1.07 : -r * 1.13], line, i % 3 ? 0.8 : 1.4);
    });
    const d = seeded(seed);
    for (let j = 0; j < Math.round(r * 1.3); j++) {
      const yy = d(-r * 0.9, r * 0.9), w = Math.sqrt(Math.max(0, (r * 0.94) ** 2 - yy * yy)), xx = d(-w, w);
      q.line([xx, yy, Math.min(w, xx + d(4, r * 0.4)), yy - d(-1, 4)], d() < 0.68 ? IVORY : line, d(0.38, 2.18), d(0.14, 0.55), 0.57);
    }
  });
}

// ---------- the far bank: a hill line and a spire (adapted from Rune's site art) ----------
export function spire(q, x, y, size = 1, { stone = 'flax', roof = 'smoke', flag = 'carmine', seed = 'spire' } = {}) {
  q.at(x, y, 0, () => {
    q.seed(seed);
    q.shape([-17, 0, -13, -83, 14, -83, 19, 1], IVORY, FAR, 1.6, 0.73);
    q.shape([4, -80, 14, -80, 19, -4, 5, -1], stone, FAR, 0.85, 0.57, 0.6);
    q.shape([-18, -78, -16, -96, 13, -96, 19, -79], stone, FAR, 1.13);
    q.shape([-22, -91, -11, -108, 0, -146, 10, -112, 23, -91, 0, -88], roof, FAR, 1.9, 0.58, 0.88);
    for (let j = 0; j < 5; j++) q.line([-4 - j * 2, -122 + j * 7, 1, -121 + j * 7, j * 2 + 4, -122 + j * 7], stone, 1.3);
    q.line([0, -146, 0, -170], FAR, 1.2);
    q.shape([0, -170, 18, -165, 0, -159], flag, FAR, 1);
    q.shape([-4, -56, 0, -64, 4, -56, 4, -44, -4, -44], INK, null);
  }, size);
}

export function hills(q, x0, x1, y, { height = 40, seed = 'hills' } = {}) {
  const r = seeded(seed), path = [x0, y];
  for (let x = x0 + 60; x < x1; x += 90) path.push([x - 45, y - r(0.2, 1) * height, x, y - r(0.1, 0.7) * height]);
  path.push(x1, y);
  q.line(path, FAR, 1.2, 0.85, 0.7);
  for (let x = x0 + 20; x < x1 - 20; x += r(40, 80)) q.hatch(x, y - r(4, 14), 3, 6, 3, 2, FAR, 0.4, 0.7);
}

// ---------- ground ----------
// A ledge of stone slabs at y, from x0 to x1, with a broken contact shadow and tufts.
export function slabs(q, x0, x1, y, { seed = 'slabs', fills = ['ash', 'iron', 'chalk'], depth = 26, tufts = 'alga' } = {}) {
  const r = seeded(seed);
  for (let x = x0; x < x1;) {
    const w = r(46, 96), top = y - r(2, 8), f = fills[Math.floor(r(0, fills.length))];
    q.shape([x, top + r(-2, 2), x + w * 0.3, top - r(1, 5), x + w, top + r(-2, 2), x + w - r(2, 8), y + depth, x + r(2, 8), y + depth], f, INK, 1.8, 0.7);
    q.line([x + w * 0.25, top + 6, x + w * 0.45, top + 13, x + w * 0.4, top + 20], INK, 0.8, 0.7);
    q.hatch(x + w * 0.55, y + 6, 4, depth - 10, 4, -3, INK, 0.5, 0.8);
    x += w - 4;
  }
  for (let x = x0 + 30; x < x1 - 20; x += r(60, 140)) {
    for (let j = 0; j < 5; j++) q.line([x + j * 3, y - 4, x + j * 3 + r(-8, 8), y - r(12, 26)], tufts, 1.6, 1, 0.4);
  }
}

// Still water between x0 and x1 from the far shore y down to yb: mostly paper — a band of pigment strokes under the far
// shore, broken ink lines that thin out toward the viewer, ivory glints, and the moon's broken reflection if `glow` is
// given ([x, width]). It is never a filled block (the page stays pale).
export function water(q, x0, x1, y, yb, { fill = 'sea', deep = 'cobalt', seed = 'water', glow = null } = {}) {
  const r = seeded(seed);
  q.line([x0, y, [x0 + (x1 - x0) * 0.3, y - 2, x0 + (x1 - x0) * 0.7, y + 2, x1, y]], INK, 1.8, 1, 0.6);
  for (let yy = y + 4; yy < y + 34; yy += 5) q.line([x0 + r(0, 30), yy, x1 - r(0, 30), yy + r(-1, 1)], fill, r(3, 5), r(0.55, 0.85), 0.6);
  for (let yy = y + 40; yy < yb - 6; yy += r(11, 19)) {
    const depth = (yy - y) / (yb - y);
    for (let x = x0 + r(0, 60); x < x1 - 30; x += r(70, 150) * (1 + depth * 0.6)) {
      const w = r(30, 110) * (1 - depth * 0.4), k = r();
      q.line([x, yy, Math.min(x1 - 8, x + w), yy + r(-1.5, 1.5)], k < 0.45 ? fill : k < 0.6 ? deep : k < 0.82 ? INK : IVORY, k < 0.6 ? r(2.4, 4.2) : r(0.8, 1.6), r(0.4, 0.8), 0.5);
    }
  }
  if (glow) {
    const [gx, gw] = glow;
    for (let yy = y + 8, i = 0; yy < yb - 20; yy += 12, i++) {
      const w = gw * (1 - i * 0.07) * r(0.5, 1); if (w < 8) break;
      const cx = gx + r(-14, 14);
      q.line([cx - w / 2, yy, cx + w / 2, yy + r(-1, 1)], 'saffron', r(2, 3.6), 0.75, 0.5);
    }
  }
}

// A reed or a grass blade from (x, y), h tall, leaning by `lean` radians (sway it with t in the caller).
export function reed(q, x, y, h, lean = 0, { fill = 'alga', edge = INK, width = 7, seed = 0 } = {}) {
  const bend = lean * h, tx = x + bend, ty = y - h;
  q.shape([x - width / 2, y, [x - width * 0.4 + bend * 0.3, y - h * 0.5, tx - 1, ty + h * 0.1, tx, ty], [tx + 1, ty + h * 0.12, x + width * 0.45 + bend * 0.32, y - h * 0.48, x + width / 2, y]], fill, edge, 1.3, 0.45);
  q.line([x, y - 4, [x + bend * 0.3, y - h * 0.5, tx, ty + 6]], 'pine', 1, 0.7);
}

export function cattail(q, x, y, h, lean = 0, { head = 'wood' } = {}) {
  const tx = x + lean * h, ty = y - h;
  q.line([x, y, [x + lean * h * 0.3, y - h * 0.5, tx, ty]], INK, 2.6);
  q.line([x, y, [x + lean * h * 0.3, y - h * 0.5, tx, ty]], 'moss', 1.4);
  q.at(tx, ty + 14, Math.atan2(lean * h, h), () => { q.oval(0, 0, 6, 17, head, INK, 1.6); q.line([-2, -12, -2, 8], 'tawny', 1.2); });
}

// ---------- live marks ----------
// A four-point star whose size breathes with t (each its own phase; nothing pops).
export function star(q, x, y, size, fill = 'ochre', t = 0, phase = 0) {
  const s = size * (0.82 + 0.18 * Math.sin(t * 2.1 + phase * 7.3) ** 2);
  q.at(x, y, 0.13, () => {
    q.shape([0, -17, 3, -4, 11, 0, 3, 3, 0, 17, -3, 3, -11, 0, -3, -4], fill, INK, 1.44);
    q.line([-1, -9, 1, 3], IVORY, 1);
  }, s);
}

// Broken rings that spread from (x, y) and thin out; k = 0 … 1 by the clock of what made them.
export function ripple(q, x, y, k, { rx = 120, ry = 22, rings = 3, color = INK } = {}) {
  if (k <= 0 || k >= 1) return;
  for (let i = 0; i < rings; i++) {
    const kk = k * (1 + i * 0.35) - i * 0.18; if (kk <= 0 || kk >= 1) continue;
    const a = (1 - kk) ** 1.4, R = 0.15 + kk * 0.85;
    for (let j = 0; j < 6; j++) {
      const a0 = (j / 6) * TAU + i, a1 = a0 + TAU / 6 * 0.62;
      q.line([x + Math.cos(a0) * rx * R, y + Math.sin(a0) * ry * R, [x + Math.cos((a0 + a1) / 2) * rx * R * 1.02, y + Math.sin((a0 + a1) / 2) * ry * R * 1.02, x + Math.cos(a1) * rx * R, y + Math.sin(a1) * ry * R]], j % 2 ? IVORY : color, 1.6 * a + 0.4, a, 0.4);
    }
  }
}

// Tapered ink marks thrown in the direction of an impact (Rune: "burst a few tapered ink marks in the impulse
// direction"); k = 0 … 1 since the impact; every mark its own length, angle and moment.
export function burst(q, x, y, angle, k, { count = 9, spread = 1.1, reach = 90, color = INK, drop = 'sea', seed = 'burst' } = {}) {
  if (k <= 0 || k >= 1) return;
  const r = seeded(seed);
  for (let i = 0; i < count; i++) {
    const a = angle + r(-spread / 2, spread / 2), d0 = r(0.15, 0.35), len = r(0.4, 1) * reach, lag = r(0, 0.25);
    const kk = Math.max(0, Math.min(1, (k - lag) / (1 - lag)));
    if (kk <= 0 || kk >= 1) continue;
    const out = 1 - (1 - kk) ** 3, fade = 1 - kk ** 2, d = d0 * reach + out * len, w = 2.6 * fade + 0.4;
    const fall = kk * kk * reach * 0.35;
    const hx = x + Math.cos(a) * d, hy = y + Math.sin(a) * d + fall, tx = x + Math.cos(a) * (d - 18 * fade - 6), ty = y + Math.sin(a) * (d - 18 * fade - 6) + fall * 0.8;
    const nx = -Math.sin(a) * w, ny = Math.cos(a) * w;
    q.shape([tx, ty, hx + nx, hy + ny, hx + Math.cos(a) * w * 1.6, hy + Math.sin(a) * w * 1.6, hx - nx, hy - ny], i % 3 ? color : drop, color, 0.8, 0.2, fade);
    if (i % 2) q.dot(hx + Math.cos(a) * 10, hy + Math.sin(a) * 10 + fall * 0.3, 1.8 * fade + 0.6, 1.8 * fade + 0.6, color);
  }
}

// ---------- the nib ----------
// The quill that rides the front of whatever is being written (text, the initial). Drawn last, untouched by inking.
export function nib(q, x, y, lean = 0.62) {
  q.seed('nib');
  q.at(x, y, lean, () => {
    q.shape([0, 0, 5, -14, 4, -46, -4, -46, -5, -14], 'iron', INK, 1.6, 0.3);
    q.line([0, -2, 0, -22], INK, 1, 1, 0.2);
    q.dot(0, -24, 2, 2, INK);
    q.shape([-5, -44, [-30, -120, -18, -230, 8, -300], [26, -220, 22, -120, 5, -44]], 'chalk', INK, 1.4, 0.4);
    q.line([0, -46, [-2, -140, 0, -220, 7, -296]], 'flax', 1.4, 1, 0.3);
    q.hatch(-16, -150, 4, 16, 5, 6, FAR, 0.5, 0.8);
  });
}
