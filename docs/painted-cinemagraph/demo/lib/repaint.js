// painted-cinemagraph · repaint.js — turns a cleanly painted layer into a gouache painting. The layer is the
// reference; a new canvas is laid with opaque dabs sampled from it, big brush first everywhere, then smaller brushes
// only where the painting still differs from the reference (edges, windows, goods) — the way an illustrator blocks in
// with a big flat brush and refines only what matters. Dabs follow the edges they sit on (along, not across), elsewhere
// the layer's direction; each takes the reference colour with a slight hue / value shift. Edges break, small things
// melt into colour notes, far layers stay loose. Deterministic (seeded).
import { rng } from './paint.js';

// brushes: radii in scene px, big → small; follow: dabs turn along edges (off for far blocks: vertical dabs keep
// windows as soft upright notes).
export function repaint(src, { scale = 1, brushes = [16, 7, 3], seed = 1, dir = 0, spread = 28, threshold = 26, alpha = .92, jitter = 1, follow = true, aspect = 2.2, vary = 24, broken = .16 } = {}) {
  const W = src.width, H = src.height, sx = src.getContext('2d', { willReadFrequently: true });
  const ref = sx.getImageData(0, 0, W, H).data;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const c = out.getContext('2d', { willReadFrequently: true });
  const R = rng(seed * 977 + 31), d0 = dir * Math.PI / 180, sp = spread * Math.PI / 180;
  const at = (x, y) => (Math.max(0, Math.min(H - 1, y | 0)) * W + Math.max(0, Math.min(W - 1, x | 0))) * 4;
  const lum = i => .2126 * ref[i] + .7152 * ref[i + 1] + .0722 * ref[i + 2];
  let dabs = 0;
  brushes.forEach((rad, pass) => {
    const r = rad * scale, g = Math.max(1.5, r * .62), cols = Math.ceil(W / g), rows = Math.ceil(H / g);
    const cur = pass ? c.getImageData(0, 0, W, H).data : null;
    // cells in a shuffled order, so no row or column shows
    const cells = new Uint32Array(cols * rows); for (let i = 0; i < cells.length; i++) cells[i] = i;
    for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)), t = cells[i]; cells[i] = cells[j]; cells[j] = t; }
    for (let k = 0; k < cells.length; k++) {
      const ci = cells[k], cx = (ci % cols + .5) * g, cy = (Math.floor(ci / cols) + .5) * g;
      const x = cx + (R() - .5) * g * jitter, y = cy + (R() - .5) * g * jitter, i = at(x, y), a = ref[i + 3] / 255;
      if (a < .04) { if (pass) continue; else continue; }
      if (pass) {                                   // refine only where the painting is still wrong
        let e = 0; for (const [ox, oy] of [[0, 0], [-g / 2, 0], [g / 2, 0], [0, -g / 2], [0, g / 2]]) { const j = at(x + ox, y + oy); e += Math.abs(ref[j] - cur[j]) + Math.abs(ref[j + 1] - cur[j + 1]) + Math.abs(ref[j + 2] - cur[j + 2]) + Math.abs(ref[j + 3] - cur[j + 3]) * .5; }
        if (e / 5 < threshold) continue;
      }
      // direction: along an edge if there is one, else the layer's direction
      const q = Math.max(1, r * .6), gx = lum(at(x + q, y)) - lum(at(x - q, y)), gy = lum(at(x, y + q)) - lum(at(x, y - q)), gm = Math.hypot(gx, gy);
      const ang = follow && gm > 18 ? Math.atan2(gy, gx) + Math.PI / 2 + (R() - .5) * .25 : d0 + (R() - .5) * 2 * sp;
      // broken colour: every dab its own value, some pushed warm or cool — neighbours differ, the surface reads rough
      const v = (R() - .5) * vary, w = (R() - .5) * vary * .6 + (R() < broken ? (R() < .5 ? 1 : -1) * vary * .9 : 0);
      const rr = Math.max(0, Math.min(255, ref[i] + v + w)), gg = Math.max(0, Math.min(255, ref[i + 1] + v)), bb = Math.max(0, Math.min(255, ref[i + 2] + v - w));
      c.globalAlpha = alpha * Math.min(1, a * 1.1); c.fillStyle = `rgb(${rr | 0},${gg | 0},${bb | 0})`;
      const T = r * (.45 + R() * .4), L = Math.max(T, T * (aspect * (.75 + R() * .5)));   /* aspect: dab length / width */
      // a flat, hard-edged mark: a squarish blade with a slightly ragged outline (a gouache brush laid down and lifted)
      const ca = Math.cos(ang), sa = Math.sin(ang), nk = 5 + (R() * 3 | 0);
      c.beginPath();
      for (let j = 0; j < nk; j++) { const t = j / nk * 6.2832, ex = Math.cos(t), ey = Math.sin(t), sq = 1 / Math.max(Math.abs(ex), Math.abs(ey)) * .85 + .15, jr = .82 + R() * .3;
        const px = ex * sq * L * jr, py = ey * sq * T * jr; c.lineTo(x + px * ca - py * sa, y + px * sa + py * ca); }
      c.closePath(); c.fill(); dabs++;
    }
  });
  c.globalAlpha = 1;
  out.dabs = dabs;
  return out;
}
