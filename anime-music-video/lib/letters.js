// anime-music-video · letters.js — letters drawn by a brush, never typeset: kanji / kana as brush skeletons in stroke order,
// written by a simulated bristle brush (sumi) that remembers WHEN each pixel was first touched, so the same writing can be
// shown at any moment of being written (write-on by threshold); and hand-lettered katakana sound effects (ドン, ゴゴゴ).
//
//   const W = writing(['灯'], 620, { seed: 3 });        // precomputed once (≈ 50 ms): brush ink + time-of-touch
//   W.draw(ctx, x, y, k, { col: '#120c10' });            // k 0..1 how far it is written (stroke order, speed, pauses)
//   sfx(ctx, 'ドン', x, y, size, { rot: -.15, t })        // shaking, outlined sound lettering
// GLYPHS holds the skeletons; add your own the same way (1000 em, y down; points [x, y, half width]).
import { clamp, lerp, rng, noise2, hash, lengths, along, smoothPath, TAU, rgba } from './core.js';
import { taper, INK } from './ink.js';

export const GLYPHS = {
  // 灯 (lamp, light): 火 on the left, 丁 on the right
  '灯': [
    [[150, 330, 26], [175, 400, 40], [205, 470, 34]],
    [[420, 285, 24], [395, 360, 36], [355, 430, 22]],
    [[300, 140, 34], [304, 330, 46], [298, 560, 44], [240, 730, 30], [110, 880, 10]],
    [[312, 640, 22], [370, 720, 40], [430, 800, 34]],
    [[495, 262, 34], [700, 250, 42], [905, 232, 38]],
    [[700, 255, 46], [704, 520, 50], [700, 800, 44], [690, 860, 30], [630, 805, 16]],
  ],
  // 火 (fire)
  '火': [
    [[230, 330, 28], [270, 440, 42], [300, 520, 32]],
    [[770, 300, 26], [720, 420, 38], [660, 510, 22]],
    [[500, 120, 38], [505, 380, 50], [470, 620, 44], [330, 800, 26], [140, 900, 10]],
    [[520, 560, 30], [640, 720, 48], [870, 880, 40]],
  ],
  // 光 (light)
  '光': [
    [[500, 90, 40], [502, 300, 48], [500, 420, 40]],
    [[240, 180, 26], [290, 280, 40], [330, 380, 30]],
    [[780, 170, 26], [730, 280, 38], [680, 370, 22]],
    [[120, 470, 36], [500, 455, 44], [890, 445, 38]],
    [[400, 480, 42], [395, 650, 40], [330, 790, 26], [160, 900, 10]],
    [[610, 480, 42], [612, 760, 44], [660, 860, 40], [880, 860, 36], [900, 760, 22]],
  ],
  // 夜 (night) — simplified in eight strokes
  '夜': [
    [[500, 70, 30], [520, 150, 40]],
    [[110, 220, 32], [500, 210, 42], [900, 200, 36]],
    [[330, 240, 38], [250, 470, 36], [120, 640, 16]],
    [[250, 430, 34], [252, 900, 40]],
    [[520, 300, 32], [800, 290, 40], [640, 520, 36], [430, 760, 22]],
    [[510, 470, 28], [650, 640, 42], [900, 880, 38]],
    [[560, 380, 24], [610, 440, 36]],
  ],
  // katakana for sound lettering
  'ド': [[[300, 140, 50], [302, 500, 56], [300, 880, 46]], [[310, 420, 40], [430, 470, 50], [560, 560, 34]], [[600, 140, 24], [650, 270, 30]], [[730, 110, 24], [780, 240, 30]]],
  'ン': [[[170, 250, 34], [280, 310, 50], [360, 380, 30]], [[200, 820, 30], [480, 720, 54], [700, 520, 50], [840, 260, 26]]],
  'ゴ': [[[180, 300, 44], [720, 300, 54], [740, 560, 52], [720, 820, 46]], [[180, 820, 44], [740, 820, 52]], [[790, 120, 24], [830, 240, 30]], [[900, 100, 24], [940, 220, 30]]],
  'バ': [[[330, 260, 36], [280, 520, 50], [140, 800, 18]], [[600, 260, 36], [720, 520, 52], [860, 800, 30]], [[760, 90, 22], [800, 210, 28]], [[880, 70, 22], [920, 190, 28]]],
  'キ': [[[200, 320, 40], [500, 300, 50], [800, 280, 40]], [[160, 560, 40], [500, 540, 52], [840, 520, 42]], [[460, 120, 46], [500, 500, 54], [540, 900, 44]]],
  'ッ': [[[200, 360, 26], [250, 470, 36]], [[420, 320, 26], [470, 430, 36]], [[760, 300, 26], [700, 560, 44], [480, 860, 20]]],
  '!': [[[500, 100, 60], [500, 500, 50], [500, 700, 30]], [[500, 820, 50], [500, 880, 50]]],
};

// a stroke of two points becomes several (so a dakuten or a dot keeps its body through smoothing and tapering)
const dense = s => s.length > 2 ? s : Array.from({ length: 5 }, (_, i) => { const k = i / 4; return s[0].map((v, j) => v + (s[1][j] - v) * k); });
// time plan: each stroke takes time proportional to its length; a short lift between strokes
function plan(strokes) {
  const lens = strokes.map(s => { let L = 0; for (let i = 1; i < s.length; i++) L += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); return L + 80; });
  const total = lens.reduce((a, b) => a + b, 0) + 120 * (strokes.length - 1); let t = 0;
  return strokes.map((s, i) => { const a = t / total, b = (t + lens[i]) / total; t += lens[i] + 120; return [a, b]; });
}

// precompute a written line of glyphs at pixel size `size` (per glyph) → { draw(ctx, x, y, k, o) }
export function writing(text, size = 600, o = {}) {
  const chars = [...(Array.isArray(text) ? text.join('') : text)].filter(c => GLYPHS[c]);
  const gap = size * (o.gap ?? .02), vertical = o.vertical, n = chars.length;
  const W = Math.ceil(vertical ? size : size * n + gap * (n - 1)), H = Math.ceil(vertical ? size * n + gap * (n - 1) : size);
  const T = new Float32Array(W * H).fill(2), A = new Float32Array(W * H), R = rng(o.seed || 7), sc = size / 1000;
  const hairs = Array.from({ length: o.hairs || 70 }, () => { const a = R() * TAU, r = Math.sqrt(R()); return { o: Math.cos(a) * r, f: Math.sin(a) * r * .35, load: .75 + R() * .5, dry: R() }; });
  // order of all strokes of all glyphs, timed over 0..1
  const all = []; chars.forEach((c, gi) => GLYPHS[c].forEach(s => all.push({ s, ox: vertical ? 0 : gi * (size + gap), oy: vertical ? gi * (size + gap) : 0 })));
  const P = plan(all.map(a => a.s));
  all.forEach(({ s, ox, oy }, si) => {
    const sd = dense(s), raw = smoothPath(sd.map(p => [p[0] * sc + ox, p[1] * sc + oy]), 10), wr = smoothPath(sd.map((p, i) => [i, p[2] * sc]), 10).map(q => q[1]), LL = lengths(raw), nn = Math.max(8, Math.ceil(LL[LL.length - 1] / Math.max(1.2, sc * 8))), pts = [], ws = [];
    for (let i = 0; i < nn; i++) { const a = along(raw, i / (nn - 1), LL), j = Math.min(wr.length - 1, Math.round(i / (nn - 1) * (wr.length - 1))); pts.push(a.p); ws.push(wr[j]); }
    const L = lengths(pts), tot = L[L.length - 1] || 1, [ta, tb] = P[si];
    for (const h of hairs) {
      let load = h.load;
      for (let i = 0; i < pts.length; i++) {
        const u = L[i] / tot, a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
        const w = ws[Math.min(ws.length - 1, i)] * (1 + .15 * (noise2(u * 6, si) - .5)), x = pts[i][0] - dy / d * h.o * w + dx / d * h.f * w, y = pts[i][1] + dx / d * h.o * w + dy / d * h.f * w;
        load -= .0009 * (1 + h.dry); const ink = load * (1.15 - .5 * Math.abs(h.o)) - (o.dry ?? .35) * h.dry * u;
        if (ink < .18) continue;
        const tt = lerp(ta, tb, u), r = Math.max(.8, w * .09 * (1 + h.load * .5)), x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(W - 1, Math.ceil(x + r)), y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(H - 1, Math.ceil(y + r));
        for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
          const dd = Math.hypot(xx - x, yy - y); if (dd > r) continue;
          const j = yy * W + xx, tooth = noise2(xx * .45, yy * .45) * .35; const dep = clamp((ink - tooth) * 1.6) * (1 - dd / r * .5);
          if (dep <= 0) continue; if (tt < T[j]) T[j] = tt; A[j] = Math.min(1, A[j] + dep * .55);
        }
      }
    }
  });
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d'), img = cx.createImageData(W, H);
  let lastK = -1, lastCol = '';
  return {
    W, H, size,
    draw(ctx, x, y, k, d = {}) {
      const col = d.col || '#120c10';
      if (k !== lastK || col !== lastCol) {
        const [r, g, b] = hexRGB(col), D = img.data;
        for (let j = 0; j < W * H; j++) { const on = T[j] <= k ? A[j] : 0, i = j * 4; D[i] = r; D[i + 1] = g; D[i + 2] = b; D[i + 3] = Math.round(255 * clamp(on * 1.15)); }
        cx.putImageData(img, 0, 0); lastK = k; lastCol = col;
      }
      const s = d.scale || 1; ctx.save(); ctx.globalAlpha = d.a ?? 1; ctx.drawImage(cv, x - W * s / 2, y - H * s / 2, W * s, H * s); ctx.restore();
    },
  };
}
const hexRGB = h => { let s = h.replace('#', ''); if (s.length === 3) s = [...s].map(c => c + c).join(''); const n = parseInt(s, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };

// hand-lettered sound effect: thick strokes, white (or colour) fill, heavy ink edge, slanted, shaking on twos
export function sfx(ctx, text, x, y, size, o = {}) {
  const chars = [...text].filter(c => GLYPHS[c]), sc = size / 1000, t = Math.floor((o.t || 0) * 12) / 12, n = chars.length;
  ctx.save(); ctx.translate(x, y); ctx.rotate(o.rot || 0); ctx.transform(1, 0, o.skew ?? -.18, 1, 0, 0);
  const pass = (col, extra) => chars.forEach((c, i) => {
    const sh = o.shake ? [(hash(i, t * 12) - .5) * o.shake, (hash(i, t * 12, 1) - .5) * o.shake] : [0, 0], gx = (i - (n - 1) / 2) * size * (o.track ?? .82) + sh[0], gs = 1 + (o.grow ? o.grow * i : 0);
    for (const s of GLYPHS[c].map(dense)) taper(ctx, smoothPath(s.map(p => [gx + (p[0] - 500) * sc * gs, sh[1] + (p[1] - 500) * sc * gs]), 6), (s.reduce((m, p) => Math.max(m, p[2]), 0) * sc * gs * 1.1) + extra, col, { head: .95, sharp: .25 });
  });
  pass(o.edge || INK, size * .045);
  pass(o.col || '#ffffff', 0);
  ctx.restore();
}
