// anime-music-video · manga.js — the manga-page cut-in: tilted ink panels sliding onto a paper page, their contents
// re-drawn as manga (black ink, white paper, screentone for the greys). Any drawing function becomes a panel.
//
//   mangaPage(ctx, [{ quad: [x, y, w, h, rot], draw: (c, w, h) => { … }, at: 0 }, …], k, { paper: '#f4efe4' })
//   k = how far the page has come in (each panel slides in from its own side, `at` staggers them)
import { clamp, ease, rng, hash, TAU } from './core.js';

let _buf = null;
const buf = (w, h) => { if (!_buf) _buf = document.createElement('canvas'); if (_buf.width !== w || _buf.height !== h) { _buf.width = w; _buf.height = h; } return _buf; };
// turn whatever is in canvas c into manga: ink below lo, paper above hi, a 45° dot screen in between
export function toneify(c, o = {}) {
  const x = c.getContext('2d', { willReadFrequently: true }), d = x.getImageData(0, 0, c.width, c.height), a = d.data, cell = o.cell || 6, lo = o.lo ?? .22, hi = o.hi ?? .8, ink = o.ink || [16, 12, 16], paper = o.paper || [244, 239, 228];
  const k = Math.PI * 2 / cell;
  for (let y = 0, i = 0; y < c.height; y++) for (let xx = 0; xx < c.width; xx++, i += 4) {
    const v = (a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11) / 255;
    let on;
    if (v < lo) on = 1; else if (v > hi) on = 0;
    else { const u = (xx + y) * .7071, w = (xx - y) * .7071, s = .5 + .25 * (Math.cos(u * k) + Math.cos(w * k)), q = (v - lo) / (hi - lo); on = s > q ? 1 : 0; }
    const c0 = on ? ink : paper; a[i] = c0[0]; a[i + 1] = c0[1]; a[i + 2] = c0[2]; a[i + 3] = 255;
  }
  x.putImageData(d, 0, 0);
}
export function mangaPage(ctx, panels, k, o = {}) {
  const W = o.W || 1920, H = o.H || 1080, scale = o.res || .5;
  ctx.save(); ctx.fillStyle = o.paper || '#f4efe4'; ctx.globalAlpha = clamp(k * 3); ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  panels.forEach((p, i) => {
    const kk = ease.out(clamp((k - (p.at ?? i * .12)) / .35)); if (kk <= 0) return;
    const [x, y, w, h, rot = 0] = p.quad, from = p.from || [[-1, 0], [1, 0], [0, -1], [0, 1]][i % 4], off = (1 - kk) * 1400;
    const c = buf(Math.max(2, Math.round(w * scale)), Math.max(2, Math.round(h * scale))), cx = c.getContext('2d', { willReadFrequently: true });
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height); cx.setTransform(scale, 0, 0, scale, 0, 0);
    cx.save(); p.draw(cx, w, h); cx.restore();
    toneify(c, { cell: Math.max(3, Math.round(7 * scale)), ...(p.tone || {}) });
    ctx.save(); ctx.translate(x + w / 2 + from[0] * off, y + h / 2 + from[1] * off); ctx.rotate(rot);
    ctx.drawImage(c, -w / 2, -h / 2, w, h);
    ctx.lineWidth = o.border || 9; ctx.strokeStyle = '#100c10'; ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  });
  ctx.restore();
}
