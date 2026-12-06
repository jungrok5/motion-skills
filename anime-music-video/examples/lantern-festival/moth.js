// The Soot Moth — the antagonist of 灯せ · Light It (an original creature). A body of ink and wings of soot with red
// eye-spots; it beats its wings with weight (a slow lift, a fast downstroke), sheds soot, and burns from the edges in.
//   moth(ctx, x, y, size, t, { flap: period s, open: extra raise, hurt: 0..1 recoil, burn: 0..1, eyes: glow })
import { clamp, lerp, ease, hash, noise2, smoothPath, trace, rgba, mix, TAU } from '../../lib/core.js';
import { taper, cel, glow, INK, ring } from '../../lib/ink.js';
import { flame, GOLDFIRE, FIRE, embers } from '../../lib/fx.js';

const FORE = [[0, -.02], [.25, -.2], [.62, -.38], [.98, -.44], [1.1, -.3], [.98, -.12], [.7, .02], [.35, .07]];
const HIND = [[0, .04], [.36, .1], [.66, .3], [.6, .55], [.36, .66], [.12, .44]];
const tw = t => Math.floor(t * 12 + 1e-6) / 12, twS = tw;

// wingbeat with weight: raise slowly (anticipation), slam down fast, a little overshoot
export function wingAt(t, period = 1.1) { const ph = ((t / period) % 1 + 1) % 1; return ph < .62 ? ease.io(ph / .62) : 1 - ease.out(clamp((ph - .62) / .3)) * 1.08 + (ph > .92 ? (ph - .92) / .08 * .08 : 0); }

export function moth(ctx, x, y, s, t, o = {}) {
  const tt = tw(t), up = o.wing ?? wingAt(tt, o.flap || 1.1), hurt = o.hurt || 0, burn = clamp(o.burn || 0), lw = Math.max(1, s * .012);
  const soot = '#1d1722', sootSh = '#0b080e', rimC = '#6a4a7a';
  ctx.save(); ctx.translate(x, y); ctx.rotate((o.rot || 0) + hurt * .25 * Math.sin(twS(t) * 30)); ctx.scale(s, s);
  const shapes = [];
  const wing = (pts, sd, raise, k) => {
    const a = -(raise) * sd, sx = .62 + .38 * Math.cos(raise * 1.3), ca = Math.cos(a), sa = Math.sin(a);
    const P = pts.map(([px, py], i) => { const e = i ? 1 + (noise2(i * 1.7 + tt * 2, sd * 3 + k) - .5) * .16 : 1; const qx = px * sx * e * sd, qy = py * e; return [qx * ca - qy * sa, qx * sa + qy * ca]; });
    // ragged soot edge: extra jagged points between the smooth ones; burning eats the outer edge
    const sm = smoothPath(P, 6, true), out = sm.map((q, i) => { const r = Math.hypot(q[0], q[1]), j = 1 + (hash(i, k, Math.floor(tt * 12)) - .5) * .05 - (i % 3 === 0 ? .025 : 0), b = 1 - burn * .55 * clamp(r * 1.2); return [q[0] * j * b, q[1] * j * b]; });
    return out;
  };
  const raise = lerp(-.35, .75, up) + (o.open || 0) + hurt * .4;
  const wings = [];
  for (const sd of [-1, 1]) { wings.push({ P: wing(HIND, sd, raise * .8, 2 + sd), sd, hind: true }); wings.push({ P: wing(FORE, sd, raise, 5 + sd), sd }); }
  // wings: ink edge, two-tone soot cel, a rim of dull violet, the eye-spots
  for (const w of wings) {
    ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = lw * 2 / s; trace(ctx, w.P); ctx.stroke();
    cel(ctx, w.P, soot, sootSh, [-.5, -.8], .05);
    ctx.save(); trace(ctx, w.P); ctx.clip();
    // vein strokes from the root
    for (let i = 1; i < w.P.length; i += Math.max(1, Math.floor(w.P.length / 6))) taper(ctx, [[0, 0], [w.P[i][0] * .5, w.P[i][1] * .5], [w.P[i][0] * .92, w.P[i][1] * .92]], .006, rgba(rimC, .55), { head: .2, min: 0 });
    if (!w.hind) { const c = w.P[Math.floor(w.P.length * .32)], ex = c[0] * .62, ey = c[1] * .62, rr = .13 * (1 - burn * .5);
      for (const [r, col] of [[1, '#2c1418'], [.82, '#b3221c'], [.55, '#f0962a'], [.3, '#1a0c10']]) { ctx.fillStyle = col; trace(ctx, ring(ex, ey, rr * r, .08, 3 + w.sd, 18)); ctx.fill(); }
      glow(ctx, ex, ey, rr * 1.4, '#ff3a20', .35 * (o.eyes ?? 1)); }
    ctx.restore();
    shapes.push(w.P);
  }
  // the burning edge: points on the outer rim, kept in the outer coordinates (fire is drawn after the restore, at stage scale)
  const rot = (o.rot || 0) + hurt * .25 * Math.sin(tt * 30), cr = Math.cos(rot), sr = Math.sin(rot), out = q => [x + s * (cr * q[0] - sr * q[1]), y + s * (sr * q[0] + cr * q[1])];
  const fireAt = [];
  if (burn > .02) for (const w of wings) for (let i = 0; i < w.P.length; i += 4) { const q = w.P[i]; if (Math.hypot(q[0], q[1]) > .35 && hash(i, w.sd) < .55) fireAt.push(out(q)); }
  // body: abdomen segments, furred thorax, head, eyes, feathered antennae
  const body = [[0, -.14, .07, .09], [0, .02, .085, .12], [0, .2, .065, .13], [0, .36, .045, .09]];
  for (const [bx, by, rx, ry] of body) { const p = ring(bx, by, rx, .1, Math.floor(by * 10) + 4, 18, ry); ctx.strokeStyle = INK; ctx.lineWidth = lw * 2 / s; trace(ctx, p); ctx.stroke(); cel(ctx, p, '#2a2030', '#120c16', [-.5, -.8], .04); }
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i - 4.5) * .3, r = .1; taper(ctx, smoothPath([[Math.cos(a) * r * .8, -.02 + Math.sin(a) * r * .9], [Math.cos(a) * r * 1.02, -.02 + Math.sin(a) * r * 1.05], [Math.cos(a) * r * 1.25, -.02 + Math.sin(a) * r * 1.2]], 3), .012, '#3a2c44', { min: 0 }); }
  const hy = -.25; ctx.fillStyle = '#18111c'; ctx.beginPath(); ctx.ellipse(0, hy, .06, .05, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = lw / s; ctx.stroke();
  for (const sd of [-1, 1]) {
    const ex = sd * .032, eg = (o.eyes ?? 1) * (1 - burn);
    glow(ctx, ex, hy - .005, .05, '#ff2a1a', .8 * eg); ctx.fillStyle = mix('#5a0c0c', '#ff5a3a', eg); ctx.beginPath(); ctx.ellipse(ex, hy - .005, .016, .012, sd * .3, 0, TAU); ctx.fill();
    const sw = Math.sin(tt * 3 + sd) * .04, A = [[sd * .02, hy - .045], [sd * .12, hy - .2 + sw * .5], [sd * .26 + sw, hy - .28 + sw]];
    taper(ctx, A, .008, INK, { head: .2, min: 0 });
    const sm = smoothPath(A, 4); for (let i = 2; i < sm.length - 1; i++) { const q = sm[i]; for (const k of [-1, 1]) taper(ctx, [q, [q[0] + k * .01 + sd * .008, q[1] - .015], [q[0] + k * .02 + sd * .015, q[1] - .03]], .004, INK, { min: 0 }); }
  }
  ctx.restore();
  fireAt.forEach((q, i) => { const h = s * .2 * (1 - burn * .4); flame(ctx, [q, [q[0] + (hash(i, 1) - .5) * h * .3, q[1] - h * .5], [q[0] + (hash(i, 2) - .5) * h * .5, q[1] - h]], s * .035, t + i * .1, { pal: burn > .5 ? GOLDFIRE : FIRE, light: false, seed: i + 7 }); });
  // soot falling from the wings (drifts down, on twos)
  if (!o.noSoot) for (let i = 0; i < 26; i++) {
    const ph = (hash(i, 1) + tt * (.25 + hash(i, 2) * .3)) % 1, px = x + (hash(i, 3) - .5) * s * 1.9 + Math.sin(tt * 2 + i) * s * .04, py = y + s * .1 + ph * s * 1.1, r = s * .012 * (1 - ph) * (.5 + hash(i, 4));
    ctx.fillStyle = rgba('#140f18', .8 * (1 - ph)); ctx.beginPath(); ctx.arc(px, py, Math.max(.5, r), 0, TAU); ctx.fill();
  }
  if (burn > .4) embers(ctx, [x - s, y - s * .6, s * 2, s * 1.2], t, { n: Math.round(60 * burn), size: s * .006, seed: 5 });
  return { wings: shapes };
}
