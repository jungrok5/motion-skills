// anime-music-video · head.js — a drawn anime head built in 3D. You author the face ONCE in front coordinates
// (x right as seen from the front, y up, eye line y = 0, chin y = -1, crown ≈ +1.15; z toward the viewer) and the head
// projects it to any yaw / pitch / roll with true foreshortening; the face and skull contours come from a head mesh,
// hair is 3D locks rooted on the skull. Then everything is inked as a TV-anime cel (ink.js).
//
//   const H = new Head(design.head).pose(cx, cy, s, yaw, pitch, roll);   // s = stage px from eye line to chin
//   drawHead(ctx, H, design, expr, light, t);                              // back hair → skull → ear → face → features → bangs
//   H.P(x, y)  a point on the face surface → [sx, sy]      H.P3([x, y, z]) any head-space point → [sx, sy]
//   H.facing(x, y)  cos between the surface normal and the view (< 0 = turned away)
// yaw > 0 turns the face toward picture right; pitch > 0 looks up; roll > 0 tilts clockwise on screen.
import { clamp, lerp, smoothPath, trace, rgba, mix, noise2, TAU } from './core.js';
import { taper, outline, cel, rim, INK, glow } from './ink.js';

// profile tables [y, value]: half width A, front depth F, back depth B (anime: big cranium, small pointed chin)
const DEF = {
  A: [[-1, .05], [-.93, .2], [-.8, .37], [-.64, .52], [-.46, .62], [-.25, .7], [0, .755], [.3, .785], [.6, .76], [.85, .63], [1.02, .42], [1.12, .2], [1.17, .02]],
  F: [[-1, .52], [-.86, .6], [-.6, .67], [-.3, .71], [0, .7], [.3, .73], [.6, .67], [.85, .52], [1.02, .32], [1.17, .02]],
  B: [[-.4, .25], [-.15, .58], [.15, .86], [.5, .97], [.8, .86], [1.02, .55], [1.17, .02]],
  p: 2.3, nose: .085, noseY: -.43, chin: 1, jaw: 1, ear: [.77, .06, -.34, -.12],
};
const tab = (T, y) => { if (y <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (y <= T[i][0]) { const a = T[i - 1], b = T[i], k = (y - a[0]) / (b[0] - a[0]), s = k * k * (3 - 2 * k); return a[1] + (b[1] - a[1]) * (.35 * k + .65 * s); } return T[T.length - 1][1]; };

export class Head {
  constructor(k = {}) {
    this.k = { ...DEF, ...k };
    const sc = (T, kx) => T.map(([y, v]) => [y, v * kx]);
    // shape knobs: w (width), chin (pointier < 1), jaw (wider > 1), crown (taller skull)
    const w = this.k.w || 1, jaw = this.k.jaw, cr = this.k.crown || 1;
    this.A = sc(DEF.A, w).map(([y, v]) => [y > .3 ? .3 + (y - .3) * cr : y, y < -.2 ? v * lerp(1, jaw, clamp((-.2 - y) / .6)) : v]);
    this.F = sc(DEF.F, 1).map(([y, v]) => [y > .3 ? .3 + (y - .3) * cr : y, v]); this.B = sc(DEF.B, 1).map(([y, v]) => [y > .3 ? .3 + (y - .3) * cr : y, v]);
    this.top = .3 + (1.17 - .3) * cr;
    this.pose(0, 0, 100);
  }
  pose(cx, cy, s, yaw = 0, pitch = 0, roll = 0, persp = .09) {
    Object.assign(this, { cx, cy, s, yaw, pitch, roll, persp, M: null });
    const a = yaw, b = pitch, c = Math.cos(-roll), sn = Math.sin(-roll);
    const Ry = [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]];
    const Rx = [[1, 0, 0], [0, Math.cos(b), Math.sin(b)], [0, -Math.sin(b), Math.cos(b)]];
    const Rz = [[c, -sn, 0], [sn, c, 0], [0, 0, 1]];
    this.R = mm(Rz, mm(Rx, Ry)); return this;
  }
  // pose from a full rotation matrix (rows = view axes: x right, y up, z toward viewer) — used by figure.js
  poseM(cx, cy, s, R, persp = .09) { Object.assign(this, { cx, cy, s, R, persp }); const f = this.rot([0, 0, 1]); this.yaw = Math.atan2(f[0], f[2]); this.pitch = Math.asin(clamp(f[1], -1, 1)); return this; }
  rot(p) { const R = this.R; return [R[0][0] * p[0] + R[0][1] * p[1] + R[0][2] * p[2], R[1][0] * p[0] + R[1][1] * p[1] + R[1][2] * p[2], R[2][0] * p[0] + R[2][1] * p[1] + R[2][2] * p[2]]; }
  P3(p) { const q = this.rot(p), f = 1 / (1 - clamp(q[2] * this.persp, -.5, .5)); return [this.cx + q[0] * f * this.s, this.cy - q[1] * f * this.s, q[2]]; }
  depth(p) { return this.rot(p)[2]; }
  hw(y) { return tab(this.A, y); }
  // face surface depth at (x, y), relief (nose, lips, chin, cheeks, sockets) included
  z(x, y) {
    const a = tab(this.A, y), f = tab(this.F, y), p = this.k.p, u = Math.min(.999, Math.abs(x) / Math.max(a, 1e-3));
    return f * Math.pow(1 - Math.pow(u, p), 1 / p) + this.relief(x, y);
  }
  relief(x, y) {
    const g = (y0, sy, sx, k, x0 = 0) => k * Math.exp(-(((y - y0) / sy) ** 2)) * Math.exp(-(((Math.abs(x) - x0) / sx) ** 2));
    const n = this.k.nose;
    return g(this.k.noseY, .07, .055, n) + g(this.k.noseY + .14, .12, .05, n * .35) + g(-.66, .035, .12, .02) + g(-.86, .06, .16, .02)
      + g(-.25, .14, .2, .03, .42) - g(.0, .1, .2, .03, .42) + g(.24, .08, .4, .015);
  }
  P(x, y, dz = 0) { return this.P3([x, y, this.z(x, y) + dz]); }
  normal(x, y) { const e = .01, nx = -(this.z(x + e, y) - this.z(x - e, y)) / (2 * e), ny = -(this.z(x, y + e) - this.z(x, y - e)) / (2 * e), l = Math.hypot(nx, ny, 1); return [nx / l, ny / l, 1 / l]; }
  facing(x, y) { return this.rot(this.normal(x, y))[2]; }
  // screen direction of the head's up axis and across axis
  axes() { const o = this.P3([0, 0, 0]), u = this.P3([0, 1, 0]); let ux = u[0] - o[0], uy = u[1] - o[1]; const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l; return { up: [ux, uy], across: [-uy, ux] }; }
  // silhouette of a stack of rings: for each ring the two extreme points across the head's screen axis
  _sil(y0, y1, phiMax, ny = 34, nphi = 44, back = true) {
    const { across } = this.axes(), L = [], Rr = [], p = this.k.p;
    for (let i = 0; i <= ny; i++) {
      const y = lerp(y0, y1, i / ny), a = tab(this.A, y), f = tab(this.F, y), b = back ? tab(this.B, y) : f;
      let mn = Infinity, mx = -Infinity, pm = null, px = null;
      for (let j = 0; j <= nphi; j++) {
        const ph = -phiMax + 2 * phiMax * j / nphi, sx = Math.sin(ph), cz = Math.cos(ph), r = Math.pow(Math.pow(Math.abs(sx), p) + Math.pow(Math.abs(cz), p), -1 / p);
        const X = a * sx * r, Z = (cz >= 0 ? f : b) * cz * r + (cz > 0 ? this.relief(X, y) * cz : 0), q = this.P3([X, y, Z]), d = q[0] * across[0] + q[1] * across[1];
        if (d < mn) { mn = d; pm = q; } if (d > mx) { mx = d; px = q; }
      }
      L.push(pm); Rr.push(px);
    }
    return Rr.concat(L.reverse()).map(q => [q[0], q[1]]);
  }
  // the face mask: front shell from the chin up to the hairline (y = top)
  face(top = .6) { return smoothPath(this._sil(-1, top, Math.PI / 2 + .3, 30, 46, false).filter((_, i) => i % 2 === 0), 3, true); }
  // the whole skull (above the jaw), back included
  skull() { return smoothPath(this._sil(-.36, this.top, Math.PI, 24, 48, true).filter((_, i) => i % 2 === 0), 3, true); }
  // the jaw under the ear, ear → chin, on one side (+1 = picture right in front view)
  jaw(side = 1) { const ys = [-.3, -.5, -.66, -.8, -.9, -.97, -1]; return ys.map(y => this.P(side * tab(this.A, y) * .97, y)); }
}
const mm = (A, B) => A.map((r, i) => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));

// ---------------------------------------------------------------- expressions
// eye: open 0..1.15 (0 = closed line), smile 0..1 (lower lid rises, closed eyes curve up ^), gaze [-1..1, -1..1]
// brow: inner / outer offsets (+ up), knit (inner ends pull together); mouth: shape ('line' | 'smile' | 'frown' | 'open' |
// 'shout' | 'grit' | 'o'), open 0..1, wide 0..1; blush 0..1, sweat, tears 0..1
export const EXPR = {
  neutral: { open: 1, gaze: [0, 0], brow: [0, 0], mouth: 'line' },
  smile: { open: .9, smile: .5, brow: [.04, 0], mouth: 'smile', wide: .6 },
  laugh: { open: 0, smile: 1, brow: [.08, .02], mouth: 'open', open2: .6, wide: .8, blush: .6 },
  calm: { open: .7, gaze: [0, -.2], brow: [.02, -.02], mouth: 'line' },
  sad: { open: .75, gaze: [0, -.4], brow: [.14, -.06], mouth: 'frown', tears: .0 },
  cry: { open: .55, gaze: [0, -.2], brow: [.16, -.08], mouth: 'open', open2: .35, wide: .4, tears: 1, blush: .4 },
  fear: { open: 1.15, pupil: .55, gaze: [0, 0], brow: [.16, .06], mouth: 'o', open2: .35, sweat: 1 },
  focus: { open: .8, gaze: [0, 0], brow: [-.08, .02], knit: .4, mouth: 'line' },
  angry: { open: .85, gaze: [0, 0], brow: [-.16, .06], knit: .7, mouth: 'grit', wide: .7 },
  shout: { open: 1.05, gaze: [0, 0], brow: [-.18, .08], knit: .8, mouth: 'shout', open2: 1, wide: 1 },
  shock: { open: 1.15, pupil: .4, gaze: [0, 0], brow: [.18, .1], mouth: 'open', open2: .55, wide: .5 },
  closed: { open: 0, smile: .2, brow: [.02, 0], mouth: 'line' },
  smirk: { open: .7, smile: .2, brow: [-.04, .04], mouth: 'smile', wide: .3, side: 1 },
};
export function expr(e = 'neutral', over = {}) { const b = typeof e === 'string' ? EXPR[e] || EXPR.neutral : e; return { open: 1, smile: 0, gaze: [0, 0], brow: [0, 0], knit: 0, mouth: 'line', open2: 0, wide: .5, blush: 0, sweat: 0, tears: 0, pupil: .5, ...b, ...over }; }
// blend two expressions (numbers lerp, shapes switch at the middle)
export function blendExpr(a, b, k) { const A = expr(a), B = expr(b), o = {}; for (const key of new Set([...Object.keys(A), ...Object.keys(B)])) { const x = A[key], y = B[key]; o[key] = typeof x === 'number' && typeof y === 'number' ? lerp(x, y, k) : Array.isArray(x) && Array.isArray(y) ? x.map((v, i) => lerp(v, y[i], k)) : k < .5 ? x : y; } return o; }

// ---------------------------------------------------------------- light → palette
// light = { dir: [x, y] screen direction TO the key light, key: '#hex' tint of lit colour, fill: tint of shadow, rim: colour | null,
//           rimDir: [x, y], amt: how far colours are pulled to the tints (0..1) }
export const LIGHTS = {
  day: { dir: [-.6, -.75], key: '#fff4e0', fill: '#6d6aa8', amt: .15, rim: null },
  dusk: { dir: [.8, -.4], key: '#ffc38a', fill: '#5a4a8a', amt: .3, rim: '#ffb36b', rimDir: [1, -.2] },
  night: { dir: [-.4, -.85], key: '#9fb6ff', fill: '#1f2250', amt: .45, rim: '#7fd8ff', rimDir: [.9, -.3] },
  fire: { dir: [.3, .9], key: '#ffb35a', fill: '#4a1020', amt: .5, rim: '#ff7a2a', rimDir: [.2, 1] },
  lantern: { dir: [.7, -.2], key: '#ffcf86', fill: '#2a2048', amt: .4, rim: '#ffd27a', rimDir: [1, 0] },
  rain: { dir: [-.3, -.9], key: '#c8d6e6', fill: '#2c3445', amt: .4, rim: '#e6f2ff', rimDir: [-.8, -.4] },
  snow: { dir: [-.5, -.8], key: '#f4f6ff', fill: '#8892b8', amt: .25, rim: null },
  void: { dir: [0, -1], key: '#ffffff', fill: '#08080c', amt: .2, rim: '#ffffff', rimDir: [-.7, -.7] },
};
export const lit = (light = 'day') => typeof light === 'string' ? LIGHTS[light] || LIGHTS.day : { ...LIGHTS.day, ...light };
// a design colour under a light: [lit, shadow]
export function tone2(base, shadow, L) { return [mix(base, L.key, L.amt * .6), mix(shadow, L.fill, L.amt)]; }

// ---------------------------------------------------------------- hair
// a lock: { at: [az, el] root on the skull (az 0 = front centre, + toward picture right in front view; el 0 = eye line,
// 1.5 = crown), dir: [x, y, z] first direction (head space), len, w (half width at the belly), droop (gravity 0..1),
// curl (bends the lock sideways, radians over its length), lift (stands off the skull), tip: bend of the last third }
// Locks hug the skull (pushed out of the head volume), so bangs lie on the forehead at any angle.
function lockLine(H, L, wind = [0, 0], t = 0, i = 0) {
  const n = 12, [az, el] = L.at, p = H.k.p;
  const y0 = lerp(-.1, H.top, clamp(el / 1.6)), a0 = tab(H.A, y0), f0 = az > Math.PI / 2 || az < -Math.PI / 2 ? tab(H.B, y0) : tab(H.F, y0);
  const sx = Math.sin(az), cz = Math.cos(az), r = Math.pow(Math.pow(Math.abs(sx), p) + Math.pow(Math.abs(cz), p), -1 / p);
  let P = [a0 * sx * r * 1.02, y0 + (el > 1.55 ? .04 : 0), f0 * cz * r * 1.02], d = L.dir.slice(); const seg = L.len / n, out = [P.slice()];
  const sway = (noise2(t * .9 + i * 1.7, i) - .5) * 2 * (L.sway ?? .12);
  for (let k = 1; k <= n; k++) {
    const u = k / n, g = (L.droop ?? .5) * .22, c = (L.curl || 0) / n + (u > .66 ? (L.tip || 0) / (n / 3) : 0);
    d = [d[0] + wind[0] * .06 * u + sway * .04 * u, d[1] - g + wind[1] * .06 * u, d[2]];
    const ca = Math.cos(c), sa = Math.sin(c); d = [d[0] * ca - d[2] * sa * .2 + (d[1] * sa) * .5, d[1] * ca - d[0] * sa * .5, d[2] + d[0] * sa * .2];
    const l = Math.hypot(d[0], d[1], d[2]) || 1; d = d.map(v => v / l);
    P = [P[0] + d[0] * seg, P[1] + d[1] * seg, P[2] + d[2] * seg];
    // stay outside the head (plus lift)
    const yy = clamp(P[1], -.95, H.top - .01), a = tab(H.A, yy), ff = P[2] >= 0 ? tab(H.F, yy) + (P[2] > 0 && Math.abs(P[0]) < a ? H.relief(P[0], yy) : 0) : tab(H.B, yy);
    if (P[1] > -.95 && P[1] < H.top) {
      const off = 1.035 + (L.lift || 0) * (1 - u) + .01 * u, rr = Math.pow(Math.pow(Math.abs(P[0] / a), p) + Math.pow(Math.abs(P[2] / ff), p), 1 / p);
      if (rr < off && rr > 1e-3) { P[0] *= off / rr; P[2] *= off / rr; }
    }
    out.push(P.slice());
  }
  return out;
}
// a lock → screen polygon (flame profile: full near the root, a sharp tip) and its mean depth
function lockPoly(H, L, wind, t, i) {
  const C = lockLine(H, L, wind, t, i), S = C.map(p => H.P3(p)), n = S.length, w = L.w * H.s, left = [], right = [];
  const prof = u => (L.prof || ((u) => (.55 + .45 * Math.sin(Math.PI * Math.min(1, u * 1.6))) * Math.pow(1 - u, .85)))(u);
  for (let k = 0; k < n; k++) {
    const a = S[Math.max(0, k - 1)], b = S[Math.min(n - 1, k + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, ww = w * prof(k / (n - 1));
    left.push([S[k][0] - dy / d * ww, S[k][1] + dx / d * ww]); right.push([S[k][0] + dy / d * ww, S[k][1] - dx / d * ww]);
  }
  const poly = smoothPath(left.concat(right.reverse()), 3, true);
  return { poly, z: S.reduce((s, q) => s + q[2], 0) / n, tip: S[n - 1], root: S[0], line: S };
}

// draw a set of locks as ONE inked mass: outline under, fills over (so only the union edge stays inked), cel shadow,
// a shine band, and a few inner lines that start at a tip
function hairMass(ctx, H, locks, pal, L, lw, o = {}) {
  if (!locks.length) return;
  const [base, sh] = tone2(pal.hair, pal.hairSh || mix(pal.hair, '#1a1430', .45), L);
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = pal.line || INK; ctx.lineWidth = lw * 2;
  for (const k of locks) { trace(ctx, k.poly); ctx.stroke(); }
  if (o.capPoly) { trace(ctx, o.capPoly); ctx.stroke(); }
  const shapes = locks.map(k => k.poly).concat(o.capPoly ? [o.capPoly] : []);
  cel(ctx, shapes, base, sh, L.dir, H.s * .16);
  // shine: a jagged band across the mass, parallel to the head's across-axis, on the light side
  if (pal.hairHi !== null) {
    ctx.save(); ctx.beginPath(); for (const P of shapes) { P.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); } ctx.clip();
    const y = o.shineY ?? .78, band = [];
    for (let i = 0; i <= 14; i++) { const x = -1.1 + 2.2 * i / 14, zz = H.z(clamp(x, -.7, .7), y) + .12; band.push(H.P3([x, y + (i % 2 ? .07 : -.02), zz])); }
    for (let i = 14; i >= 0; i--) { const x = -1.1 + 2.2 * i / 14, zz = H.z(clamp(x, -.7, .7), y) + .12; band.push(H.P3([x, y - (i % 2 ? .1 : .03), zz])); }
    ctx.fillStyle = rgba(pal.hairHi || mix(base, '#ffffff', .45), .75); trace(ctx, band.map(q => [q[0] + L.dir[0] * H.s * .05, q[1]])); ctx.fill();
    ctx.restore();
  }
  // inner lines from the tips of the front-most locks
  ctx.strokeStyle = pal.line || INK;
  const front = locks.slice().sort((a, b) => b.z - a.z).slice(0, Math.ceil(locks.length * .5));
  for (const k of front) { const S = k.line, m = S.length, part = S.slice(Math.floor(m * .45)).map(q => [q[0], q[1]]); taper(ctx, part, lw * .55, pal.line || INK, { head: .2 }); }
  if (L.rim) rim(ctx, shapes, L.rim, L.rimDir || [1, 0], H.s * .05, .9);
  ctx.restore();
}

// ---------------------------------------------------------------- the face parts (front coordinates, mirrored by side)
function eye(ctx, H, side, E, pal, L, lw, t) {
  const sd = side, X = x => x * sd, ex = .4, gaze = E.gaze || [0, 0], f = H.facing(X(ex), 0);
  if (f < .08) return;                                    // turned away behind the nose bridge
  const op = E.open ?? 1, sm = E.smile || 0, bl = blink(t, E.blinkSeed || 0) * (E.noBlink ? 0 : 1), o = op * (1 - bl);
  const inner = [X(.17), .01], outer = [X(.68), .07];
  // upper lid (arch), lower lid; front coordinates
  const up = k => [[inner[0], inner[1] + .02 * k], [X(.3), .16 * k + .02], [X(.48), .2 * k + .03], [X(.62), .16 * k + .05], outer];
  const lo = k => [[X(.2), -.04], [X(.34), -.16 * k - .02 + sm * .08], [X(.52), -.15 * k + sm * .08], [X(.64), -.05]];
  const lw2 = lw * (.75 + .5 * f);
  if (o < .12) {   // closed: one curved lash line (smiling eyes curve up)
    const c = sm > .3 ? [[X(.2), -.03], [X(.42), .08], [X(.66), -.01]] : [[X(.2), .01], [X(.42), -.05], [X(.66), .02]];
    taper(ctx, smoothPath(c.map(p => H.P(p[0], p[1], .02)), 6), lw2 * 1.4, pal.line || INK);
    return;
  }
  const U = smoothPath(up(o).map(p => H.P(p[0], p[1], .015)), 5), D = smoothPath(lo(Math.max(.4, o)).map(p => H.P(p[0], p[1], .015)), 5);
  const white = U.concat(D.slice().reverse());
  ctx.save();
  ctx.fillStyle = mix(pal.white || '#fbf7f2', L.fill, L.amt * .5); trace(ctx, white); ctx.fill(); ctx.clip();
  // lid shadow on the white
  ctx.fillStyle = rgba(mix(pal.skinSh, L.fill, .3), .55); trace(ctx, U.concat(U.slice().reverse().map(q => [q[0], q[1] + H.s * .06]))); ctx.fill();
  // iris: a tall ellipse with bands (dark top, colour, light bottom), pupil, highlights
  const ix = X(.43) + gaze[0] * .1, iy = -.03 + gaze[1] * .07, rx = .125, ry = .17, ring = [];
  for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; ring.push(H.P(ix + Math.cos(a) * rx, iy + Math.sin(a) * ry, .02)); }
  const c = H.P(ix, iy, .02), top = H.P(ix, iy + ry, .02), bot = H.P(ix, iy - ry, .02);
  const g = ctx.createLinearGradient(top[0], top[1], bot[0], bot[1]);
  g.addColorStop(0, mix(pal.iris, '#0a0610', .7)); g.addColorStop(.45, pal.iris); g.addColorStop(1, mix(pal.iris, pal.irisHi || '#ffffff', .55));
  ctx.fillStyle = g; trace(ctx, ring); ctx.fill();
  ctx.lineWidth = lw * .5; ctx.strokeStyle = mix(pal.iris, '#05030a', .75); ctx.stroke();
  const pr = (E.pupil ?? .5) * .1, pupil = []; for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; pupil.push(H.P(ix + Math.cos(a) * pr * .8, iy + .01 + Math.sin(a) * pr, .021)); }
  ctx.fillStyle = mix(pal.iris, '#05030a', .85); trace(ctx, pupil); ctx.fill();
  // highlights sit toward the light, in screen space (they do not turn with the eye)
  const hl = H.s * .055, lx = -L.dir[0], ly = L.dir[1];
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(c[0] - lx * hl * 1.1, c[1] + ly * hl * 1.3, hl, hl * 1.15, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = .8; ctx.beginPath(); ctx.ellipse(c[0] + lx * hl * 1.2, c[1] - ly * hl * 1.6, hl * .45, hl * .4, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  if (E.glow) glow(ctx, c[0], c[1], H.s * .3, pal.iris, E.glow);
  ctx.restore();
  // upper lid line: heavy, with lashes flicking out at the outer corner
  taper(ctx, U, lw2 * 1.5, pal.line || INK, { head: .9, sharp: .3 });
  const oc = U[U.length - 1], oc2 = H.P(X(.76), .02 + .06 * o, .0), oc3 = H.P(X(.74), .14 * o + .04, .0);
  taper(ctx, [U[U.length - 6], oc, oc2], lw2 * 1.1, pal.line || INK); taper(ctx, [U[U.length - 8], oc3], lw2 * .7, pal.line || INK);
  // lower lid: a short thin stroke toward the outer corner
  taper(ctx, D.slice(Math.floor(D.length * .45)), lw2 * .55, pal.line || INK);
  // tears
  if (E.tears > .05) {
    const b = H.P(X(.5), -.18, .03), drop = (t * .7 + (sd > 0 ? .3 : 0)) % 1;
    ctx.fillStyle = rgba('#dff4ff', .85 * E.tears); ctx.beginPath(); ctx.ellipse(b[0], b[1] + H.s * .05, H.s * .06, H.s * .035, 0, 0, TAU); ctx.fill();
    const q = H.P(X(.48), -.25 - drop * .5, .03); ctx.beginPath(); ctx.ellipse(q[0], q[1], H.s * .022, H.s * .04, 0, 0, TAU); ctx.fill();
  }
}
// blinks: a short closure now and then (irregular, seeded); 0 = open, 1 = shut
export function blink(t, seed = 0) {
  const period = 2.6 + noise2(Math.floor(t / 3.1) + seed * 9, seed) * 2.4, ph = (t + seed * 1.37) % period;
  return ph < .05 ? ph / .05 : ph < .11 ? 1 - (ph - .05) / .06 : 0;
}
function brow(ctx, H, side, E, pal, lw) {
  const X = x => x * side, b = E.brow || [0, 0], k = E.knit || 0, f = H.facing(X(.42), .3); if (f < .05) return;
  const P = [[X(.16 + k * .04), .27 + b[0]], [X(.3), .34 + b[0] * .6 + b[1] * .3], [X(.48), .37 + b[1] * .7], [X(.68), .32 + b[1]]];
  taper(ctx, smoothPath(P.map(p => H.P(p[0], p[1], .03)), 5), lw * (1 + .4 * f), pal.brow || pal.line || INK, { head: .35 });
}
function mouth(ctx, H, E, pal, L, lw) {
  const m = E.mouth || 'line', w = .1 + .1 * (E.wide ?? .5), y = -.64, o = E.open2 || 0, sdx = (E.side || 0) * .03;
  const line = pal.line || INK, P = (x, yy) => H.P(x + sdx, yy, .01);
  if (m === 'line' || m === 'smile' || m === 'frown') {
    const c = m === 'smile' ? .05 : m === 'frown' ? -.035 : -.005;
    taper(ctx, smoothPath([P(-w, y + c), P(0, y - .01), P(w, y + c + (E.side ? .03 : 0))], 6), lw * .7, line);
    return;
  }
  // open shapes: top lip curve and a jaw-dropped bottom curve, dark inside, tongue, teeth for shout / grit
  const dy = .1 + .28 * o, ww = w * (m === 'o' ? .55 : 1);
  const top = m === 'shout' ? [P(-ww, y + .02), P(-ww * .4, y + .05), P(ww * .4, y + .05), P(ww, y + .02)] : [P(-ww, y), P(0, y + .015), P(ww, y)];
  const bot = m === 'grit' ? [P(ww, y - .02), P(0, y - .06), P(-ww, y - .02)] : [P(ww * .9, y - dy * .5), P(0, y - dy), P(-ww * .9, y - dy * .5)];
  const shape = smoothPath(top.concat(bot), 5, true);
  ctx.save(); ctx.fillStyle = m === 'grit' ? '#fbf7f2' : mix('#5a1420', L.fill, .2); trace(ctx, shape); ctx.fill(); ctx.clip();
  if (m !== 'grit') { const tg = P(0, y - dy * .95); ctx.fillStyle = mix('#d85a64', L.fill, .2); ctx.beginPath(); ctx.ellipse(tg[0], tg[1], H.s * ww * .8, H.s * dy * .45, 0, 0, TAU); ctx.fill(); }
  if (m === 'shout' || m === 'grit') { ctx.fillStyle = '#fbf7f2'; const a = P(-ww, y + .05), b = P(ww, y - .03); ctx.fillRect(Math.min(a[0], b[0]) - 50, a[1] - 2, Math.abs(b[0] - a[0]) + 100, H.s * .045); }
  if (m === 'grit') { ctx.strokeStyle = line; ctx.lineWidth = lw * .35; ctx.beginPath(); const a = P(-ww, y - .02), b = P(ww, y - .02); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
  ctx.restore();
  ctx.lineJoin = 'round'; ctx.strokeStyle = line; ctx.lineWidth = lw * .7; trace(ctx, shape); ctx.stroke();
}
function nose(ctx, H, pal, L, lw) {
  const y = H.k.noseY, side = L.dir[0] > 0 ? -1 : 1;   // the stroke sits on the shadow side of the nose
  const tip = H.P(0, y, H.k.nose * .9 + .01), s1 = H.P(side * .05, y + .02, H.k.nose * .5);
  taper(ctx, [s1, tip], lw * .45, pal.line || INK);
  if (Math.abs(H.yaw) > .35) { const b = H.P(0, y + .2, H.k.nose * .3); taper(ctx, [b, H.P(0, y + .05, H.k.nose * .8), tip], lw * .4, pal.line || INK); }
}

// ---------------------------------------------------------------- the whole head
// design.pal: { skin, skinSh, hair, hairSh, hairHi, iris, irisHi, white, line, brow, blush }
// design.hair: { back: [locks], front: [locks], cap: true (fill the skull with hair), hairline: .62, shineY }
// design.extra(ctx, H, side?) optional marks (scar, freckles, glasses) drawn after the features
export function drawHead(ctx, H, design, E = 'neutral', light = 'day', t = 0, o = {}) {
  const pal = design.pal, L = lit(light), lw = Math.max(.8, H.s * (o.lw ?? .035)), Ex = expr(E), wind = o.wind || [0, 0];
  const locks = (list, tag) => (list || []).map((k, i) => lockPoly(H, k, wind, t, i + (tag ? 100 : 0)));
  const all = locks(design.hair.back).concat(locks(design.hair.front, 1));
  // which locks are behind the face (depth below the face plane at the skull's middle) and which in front
  const back = all.filter(k => k.z < .05), front = all.filter(k => k.z >= .05);
  const skull = H.skull(), face = H.face(design.hair.hairline ?? .62);
  const [skin, skinSh] = tone2(pal.skin, pal.skinSh, L);
  if (o.parts !== 'front') {
    hairMass(ctx, H, back.sort((a, b) => a.z - b.z), pal, L, lw, { shineY: 99 });
    // skull: hair cap
    ctx.save(); ctx.lineJoin = 'round'; ctx.strokeStyle = pal.line || INK; ctx.lineWidth = lw * 2; trace(ctx, skull); ctx.stroke();
    const [hb, hs] = tone2(pal.hair, pal.hairSh || mix(pal.hair, '#1a1430', .45), L); cel(ctx, skull, hb, hs, L.dir, H.s * .2); ctx.restore();
    // ears (the near one; the far one is behind the skull)
    for (const sd of [-1, 1]) {
      const [ex, et, eb, ez] = H.k.ear, n = H.rot([sd, 0, -.25]);
      if (n[2] < -.2) continue;
      const pts = [[ex * .98, et], [ex + .1, et + .02], [ex + .13, (et + eb) / 2], [ex + .07, eb], [ex * .97, eb + .04]].map(([x, y]) => H.P3([sd * x, y, ez - (x - ex) * 1.4]));
      const sh = smoothPath(pts, 5, true); ctx.lineWidth = lw * 1.6; ctx.strokeStyle = pal.line || INK; trace(ctx, sh); ctx.stroke(); cel(ctx, sh, skin, skinSh, L.dir, H.s * .05);
      taper(ctx, smoothPath([[ex + .04, et - .06], [ex + .08, (et + eb) / 2], [ex + .03, eb + .06]].map(([x, y]) => H.P3([sd * x, y, ez - (x - ex) * 1.4 + .02])), 4), lw * .4, pal.line || INK);
    }
    const away = H.facing(0, -.25) < -.08;     // seen from behind: no face, the hair covers it
    if (!away) {
    // the face: skin cel with the shadow from the light, a neck shadow under the jaw is the figure's job
    ctx.save(); ctx.lineJoin = 'round'; ctx.strokeStyle = pal.line || INK; ctx.lineWidth = lw * 2; trace(ctx, face); ctx.stroke();
    cel(ctx, face, skin, skinSh, L.dir, H.s * .17);
    if (L.rim) rim(ctx, face, L.rim, L.rimDir || [1, 0], H.s * .045, .85);
    // blush
    if (Ex.blush > .02) for (const sd of [-1, 1]) { if (H.facing(sd * .45, -.3) < .1) continue; const b = H.P(sd * .45, -.28, .02); ctx.fillStyle = rgba(pal.blush || '#ff7a8a', .35 * Ex.blush); ctx.beginPath(); ctx.ellipse(b[0], b[1], H.s * .16 * (.5 + .5 * H.facing(sd * .45, -.3)), H.s * .07, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(pal.blush || '#ff7a8a', .7 * Ex.blush); ctx.lineWidth = lw * .3; for (let i = -1; i <= 1; i++) { const a = H.P(sd * (.4 + i * .06), -.25, .03), c = H.P(sd * (.37 + i * .06), -.32, .03); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); } }
    ctx.restore();
    // features, far side first
    const sides = H.yaw >= 0 ? [-1, 1] : [1, -1];
    for (const sd of sides) { eye(ctx, H, sd, Ex, pal, L, lw, t); }
    nose(ctx, H, pal, L, lw); mouth(ctx, H, Ex, pal, L, lw);
    if (Ex.sweat > .05) { const s = H.P(-.6, .4, .05); ctx.fillStyle = rgba('#dff4ff', .9 * Ex.sweat); ctx.beginPath(); ctx.ellipse(s[0], s[1], H.s * .04, H.s * .07, .3, 0, TAU); ctx.fill(); ctx.strokeStyle = pal.line || INK; ctx.lineWidth = lw * .4; ctx.stroke(); }
    if (design.extra) design.extra(ctx, H, Ex, L, lw);
    }
  }
  if (o.parts !== 'back') {
    hairMass(ctx, H, front.sort((a, b) => a.z - b.z), pal, L, lw, { shineY: design.hair.shineY ?? .62 });
    // brows over the bangs read like a TV anime (drawn through the hair)
    if (H.facing(0, -.25) > -.08) for (const sd of [-1, 1]) brow(ctx, H, sd, Ex, pal, lw);
  }
  return { face, skull };
}
