// anime-music-video · figure.js — full bodies from a 3D skeleton, re-drawn as a hand-inked TV-anime cel.
// A pose is a few numbers (spine angles, hand and foot TARGETS, poles); two-bone IK places elbows and knees; the posed
// body is a stack of lofts and capsules seen through a metric Cam, filled with two-tone cel colour and inked. The head
// is head.js, posed by the neck. Same rig for a wide run and a chest-up close-up.
//
//   const F = new Fig(cast.ren).at(t, motion);            // motion = keys or a function t → {pose, pos, heading}
//   F.draw(ctx, cam, { light: 'night', t });                // painter's order, ink, cel, rim, head, cloth
//   F.joints  world positions (pelvis, chest, neck, head, shoulderL/R, elbowL/R, wristL/R, hipL/R, kneeL/R, ankleL/R, toeL/R)
//   F.check() → list of broken joint limits ([] = fine)
//
// Local frame: +x = the character's LEFT (screen right when it faces the camera), +y up, +z forward, units of its height.
// heading: 0 faces +z (away from a camera at -z), Math.PI faces the camera. Angles in poses are degrees:
//   hip / spine / neck / head: [yaw (turn to its left +), pitch (bend forward +), roll (lean to its left +)]
//   hL / hR: wrist target from the shoulder, in the chest frame [x out, y up, z fwd] (× height)   eL / eR: elbow pole
//   fL / fR: ankle target from the point on the ground under that hip, local frame [x out, y up, z fwd] (× height)
//   kL / kR: knee pole   toeL / toeR: foot pitch (heel up +)   gL / gR: hand shape (fist open point relax sign blade)
//   root: pelvis offset [x, y, z] (× height)   expr: head expression   look: [yaw, pitch] eye/head aim added on top
import { clamp, lerp, v3, ik, rng, noise2, ease, smoothPath, trace, mix, rgba, TAU, keys } from './core.js';
import { taper, outline, cel, rim, INK } from './ink.js';
import { Head, drawHead, lit, tone2, blendExpr } from './head.js';

const D2R = Math.PI / 180;
// proportions (fractions of height): a lean 7-heads-tall anime teen
export const PROP = { hip: .53, hipW: .074, waist: .62, chest: .71, shoulderY: .805, shoulderW: .118, neck: .84, thigh: .245, shin: .245, ankle: .04,
  upper: .17, fore: .152, hand: .095, foot: .13, head: 1 / 7.1, rThigh: .05, rKnee: .036, rShin: .033, rAnkle: .022, rUpper: .033, rElbow: .026, rWrist: .019, rNeck: .021 };

// the standing pose (every key optional in a pose)
export const STAND = { root: [0, 0, 0], hip: [0, 0, 0], spine: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0],
  hL: [.03, -.3, .02], hR: [.03, -.3, .02], eL: [.4, -.2, -1], eR: [.4, -.2, -1], wL: [0, 0], wR: [0, 0],
  fL: [.012, .04, .01], fR: [.012, .04, .01], kL: [.1, 0, 1], kR: [.1, 0, 1], toeL: 0, toeR: 0, footL: 8, footR: 8, gL: 'relax', gR: 'relax', expr: 'neutral', look: [0, 0] };

// a small pose library (story keys); write your own per film the same way
export const POSES = {
  stand: {},
  ready: { root: [0, -.025, 0], hip: [12, 4, 0], spine: [-8, 8, 0], hL: [-.02, -.12, .2], hR: [.05, -.05, .16], eL: [.6, -.6, -.5], eR: [.6, -.6, -.5], gL: 'fist', gR: 'fist', fL: [.07, .04, .12], fR: [.03, .04, -.12], kL: [.3, 0, 1], kR: [.3, 0, 1], footL: 20, footR: 30, expr: 'focus' },
  windup: { root: [0, -.05, -.02], hip: [35, 6, 0], spine: [30, 12, 0], neck: [-25, -5, 0], hL: [.05, -.02, .2], hR: [.02, -.1, -.18], eL: [.6, -.5, -.5], eR: [.4, -.3, -1], gL: 'fist', gR: 'fist', fL: [.09, .04, .16], fR: [.04, .04, -.14], kL: [.3, 0, 1], kR: [.3, 0, 1], footL: 25, footR: 40, expr: 'angry' },
  punch: { root: [0, -.04, .04], hip: [-30, 8, 0], spine: [-28, 10, 0], neck: [28, -8, 0], hL: [-.02, -.12, -.02], hR: [-.16, .08, .38], eL: [.5, -.5, -1], eR: [.6, -1, 0], gL: 'fist', gR: 'fist', fL: [.08, .04, .2], fR: [.02, .06, -.18], toeR: 25, kL: [.3, 0, 1], kR: [.2, 0, 1], footL: 15, footR: 35, expr: 'shout' },
  recover: { root: [0, -.035, .02], hip: [-12, 6, 0], spine: [-10, 8, 0], hL: [-.01, -.14, .12], hR: [-.06, -.02, .24], eL: [.5, -.5, -.6], eR: [.6, -.8, -.3], gL: 'fist', gR: 'fist', fL: [.08, .04, .17], fR: [.03, .04, -.15], kL: [.3, 0, 1], kR: [.3, 0, 1], footL: 15, footR: 30, expr: 'angry' },
  crouch: { root: [0, -.16, -.02], hip: [0, 25, 0], spine: [0, 20, 0], neck: [0, -30, 0], hL: [.02, -.18, .2], hR: [.02, -.18, .2], eL: [.6, -.2, -.6], eR: [.6, -.2, -.6], fL: [.06, .04, .1], fR: [.06, .04, -.06], kL: [.25, 0, 1], kR: [.25, 0, 1], toeR: 20, gL: 'fist', gR: 'fist', expr: 'focus' },
  leap: { root: [0, .05, 0], hip: [0, -5, 0], spine: [0, -12, 0], neck: [0, -12, 0], hL: [.08, .22, .12], hR: [.08, .18, -.1], eL: [.5, -.3, -.6], eR: [.5, -.3, -.6], fL: [.04, .2, .14], fR: [.03, .1, -.16], kL: [.1, 0, 1], kR: [.1, -.3, 1], toeL: 35, toeR: 35, gL: 'open', gR: 'open', expr: 'shout' },
  kneel: { root: [0, -.3, -.04], hip: [0, 10, 0], spine: [0, 22, 0], neck: [0, 25, 0], hL: [.0, -.24, .1], hR: [.0, -.24, .1], fL: [.04, .04, .16], fR: [.04, .06, -.2], toeR: 60, kL: [.1, 0, 1], kR: [.1, -1, .4], gL: 'relax', gR: 'relax', expr: 'sad' },
  sign: { spine: [0, 4, 0], hL: [-.11, .02, .16], hR: [-.11, .05, .17], eL: [.7, -.7, -.2], eR: [.7, -.7, -.2], wL: [0, 30], wR: [0, 30], gL: 'sign', gR: 'sign', expr: 'focus', fL: [.05, .04, .04], fR: [.05, .04, -.02] },
  point: { hip: [-10, 0, 0], spine: [-15, 0, 0], hR: [-.05, .18, .4], eR: [.6, -1, 0], gR: 'point', hL: [.04, -.28, 0], expr: 'shout' },
  reach: { spine: [0, 10, 0], neck: [0, -10, 0], hR: [-.02, .02, .42], eR: [.4, -1, 0], gR: 'open', expr: 'shout' },
  armsUp: { spine: [0, -10, 0], neck: [0, -25, 0], hL: [.12, .52, .05], hR: [.12, .52, .05], eL: [1, 0, -.4], eR: [1, 0, -.4], gL: 'open', gR: 'open', expr: 'laugh' },
  look: { neck: [0, -5, 0], head: [0, -12, 0], expr: 'calm' },
};

// ---------------------------------------------------------------- rotations
const rot = (yaw, pitch, roll) => {     // degrees → 3×3 (columns = rotated axes), order: yaw, then pitch, then roll
  const a = yaw * D2R, b = pitch * D2R, c = roll * D2R, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  const Ry = [[ca, 0, sa], [0, 1, 0], [-sa, 0, ca]], Rx = [[1, 0, 0], [0, cb, -sb], [0, sb, cb]], Rz = [[cc, sc, 0], [-sc, cc, 0], [0, 0, 1]];
  return mul(Ry, mul(Rx, Rz));
};
const mul = (A, B) => A.map((r, i) => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
const ap = (M, v) => [M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2], M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2], M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]];

// ---------------------------------------------------------------- poses: blend, keys, cycles
export function pose(...parts) { const o = { ...STAND }; for (const p of parts) Object.assign(o, typeof p === 'string' ? POSES[p] : p); return o; }
export function blend(a, b, k) {
  const A = typeof a === 'string' ? pose(a) : pose(a), B = typeof b === 'string' ? pose(b) : pose(b), o = {};
  for (const key in A) { const x = A[key], y = B[key]; o[key] = typeof x === 'number' ? lerp(x, y, k) : Array.isArray(x) ? x.map((v, i) => lerp(v, y[i], k)) : k < .5 ? x : y; }
  o.expr = k < .5 ? A.expr : B.expr; o._exprK = [A.expr, B.expr, k];
  return o;
}
// easing per key: 'io' (default) · 'snap' (fast start, long settle — strikes) · 'slow' (slow start — heavy things) ·
// 'over' (passes the key and settles back — follow-through) · 'hold' (jumps at the end: a held drawing) · 'lin'
const EASE = { io: ease.io, lin: k => k, snap: k => 1 - Math.pow(1 - clamp(k), 4), slow: k => Math.pow(clamp(k), 2.4),
  over: k => { k = clamp(k); return 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2); }, hold: k => k < 1 ? 0 : 1 };
// a motion from story keys: [{t, pose, pos, heading, e}] → function t → {pose, pos, heading}
export function moves(list, o = {}) {
  // a key without pos / heading keeps the one before it
  list = list.map((k, i, A) => { let p = k.pos, h = k.heading; for (let j = i - 1; j >= 0 && (p === undefined || h === undefined); j--) { if (p === undefined) p = A[j].pos; if (h === undefined) h = A[j].heading; } return { ...k, pos: p ?? o.pos, heading: h ?? o.heading }; });
  return t => {
    let i = 0; while (i < list.length - 1 && t >= list[i + 1].t) i++;
    const a = list[i], b = list[Math.min(list.length - 1, i + 1)], u = b === a ? 0 : clamp((t - a.t) / (b.t - a.t)), k = (EASE[b.e || 'io'] || EASE.io)(u);
    const P = b === a ? pose(a.pose || {}) : blend(a.pose || {}, b.pose || {}, k);
    const pa = a.pos || o.pos || [0, 0, 0], pb = b.pos || pa, ha = a.heading ?? o.heading ?? Math.PI, hb = b.heading ?? ha;
    const kp = b.ep ? (EASE[b.ep] || EASE.io)(u) : k;
    return { pose: P, pos: pa.map((v, j) => lerp(v, pb[j], kp)), heading: lerp(ha, hb, kp), t };
  };
}
// a held pose at a place (still bodies breathe: solve() adds the breath), and a motion moved to a place / heading
export const hold = (p, pos = [0, 0, 0], heading = Math.PI) => t => ({ pose: pose(p), pos, heading, t });
export const place = (m, pos, heading) => { const f = typeof m === 'function' ? m : moves(m); return t => { const s = f(t); return { ...s, pos: pos ? v3.add(s.pos, pos) : s.pos, heading: heading ?? s.heading }; }; };
// locomotion: a run or walk with feet that stay planted while the body travels at `speed` (m/s, along heading).
// Returns a motion function. o = { from: [x, y, z], heading, speed, period (s per two steps), lean, arms }
export function cycle(kind, o = {}) {
  const run = kind === 'run', T = o.period || (run ? .62 : 1.05), v = o.speed ?? (run ? 4.2 : 1.35), h = o.heading ?? 0, from = o.from || [0, 0, 0];
  const stance = run ? .38 : .62, Hm = o.height || 1.65, stride = v * T * stance / Hm;   // local units per stance
  const leg = ph => {   // ph 0..1 (0 = heel strike)
    if (ph < stance) { const k = ph / stance; return { z: stride * (.5 - k), y: .04, toe: 0 }; }
    const k = (ph - stance) / (1 - stance), lift = Math.sin(Math.PI * k) * (run ? .16 : .06), back = k < .25 ? (run ? 40 : 15) * (1 - k / .25) : 0;
    return { z: lerp(-stride * .5, stride * .5, ease.sine(k)), y: .04 + lift, toe: back + (run && k > .2 && k < .7 ? 20 : 0) };
  };
  return t => {
    const ph = (t / T + (o.phase || 0)) % 1, l = leg(ph), r = leg((ph + .5) % 1), dist = v * t;
    const bob = run ? -.025 * Math.cos(ph * TAU * 2) - .03 : -.012 * Math.cos(ph * TAU * 2);
    const sw = Math.sin(ph * TAU), lean = o.lean ?? (run ? 14 : 3), arms = o.arms ?? (run ? 1 : .4);
    const P = pose({
      root: [0, bob, 0], hip: [sw * (run ? 10 : 6), lean * .3, 0], spine: [-sw * (run ? 16 : 7), lean, 0], neck: [sw * 6, -lean * .7, 0],
      fL: [.02, l.y, l.z], fR: [.02, r.y, r.z], toeL: l.toe, toeR: r.toe, kL: [.05, 0, 1], kR: [.05, 0, 1], footL: 4, footR: 4,
      hL: [.04, run ? -.12 : -.27, -sw * .2 * arms + (run ? .06 : 0)], hR: [.04, run ? -.12 : -.27, sw * .2 * arms + (run ? .06 : 0)],
      eL: [.3, -.3, -1], eR: [.3, -.3, -1], gL: run ? 'fist' : 'relax', gR: run ? 'fist' : 'relax', expr: o.expr || (run ? 'focus' : 'calm'),
    });
    return { pose: P, pos: [from[0] + Math.sin(h) * dist, from[1], from[2] + Math.cos(h) * dist], heading: h, t };
  };
}

// a stepped turn on the spot: the body turns in `steps` steps, pivoting over the planted foot while the other foot lifts and
// is set down at its new place (never a skate). The head leads the turn (anticipation) and settles after it (follow-through).
// o = { at: [x, y, z], from, to (headings, radians), t0, d (s), steps (2), pose (base pose dict or name), height (m) }
export function turn(o) {
  const n = o.steps || 2, d = o.d || .9, Hm = o.height || 1.65, base = typeof o.pose === 'string' ? POSES[o.pose] : o.pose || {}, B = pose(base);
  const off = (g, h) => { const c = Math.cos(h), s = Math.sin(h), x = -g[0] * Hm, z = g[2] * Hm; return [x * c + z * s, 0, -x * s + z * c]; };
  const inv = (q, p, h) => { const dx = q[0] - p[0], dz = q[2] - p[2], c = Math.cos(h), s = Math.sin(h); return [-(dx * c - dz * s) / Hm, 0, (dx * s + dz * c) / Hm]; };
  const foot = sd => [sd * (PROP.hipW + B[sd > 0 ? 'fL' : 'fR'][0]), 0, B[sd > 0 ? 'fL' : 'fR'][2]];
  const dir = Math.sign(o.to - o.from) || 1;
  // replay the steps up to time t (deterministic, no state)
  return t => {
    let pos = (o.at || [0, 0, 0]).slice(), h = o.from;
    const u = clamp((t - o.t0) / d), i = Math.min(n - 1, Math.floor(u * n)), k = u >= 1 ? 1 : u * n - i;
    for (let j = 0; j < i; j++) { const sd = (j % 2 === 0) === (dir > 0) ? 1 : -1, piv = foot(-sd), A = v3.add(pos, off(piv, h)), h2 = lerp(o.from, o.to, (j + 1) / n); pos = v3.sub(A, off(piv, h2)); h = h2; }
    const sd = (i % 2 === 0) === (dir > 0) ? 1 : -1, piv = foot(-sd), A = v3.add(pos, off(piv, h)), Bw = v3.add(pos, off(foot(sd), h)), ke = ease.io(k);
    const hNow = lerp(h, lerp(o.from, o.to, (i + 1) / n), ke), pNow = v3.sub(A, off(piv, hNow));
    const was = inv(Bw, pNow, hNow), want = foot(sd), lift = Math.sin(Math.PI * k) * .05 * (u > 0 && u < 1 ? 1 : 0);
    const fk = sd > 0 ? 'fL' : 'fR', f0 = B[fk];
    const lead = clamp((o.to - hNow) / D2R * .45, -40, 40) * (u < 1 ? 1 : 0) + (u >= 1 ? 0 : 0), pre = t < o.t0 ? clamp(1 - (o.t0 - t) / .35) * clamp((o.to - o.from) / D2R * .4, -35, 35) : 0;
    const P = pose(base, { [fk]: [lerp(was[0] * sd - PROP.hipW, f0[0], ke), f0[1] + lift, lerp(was[2], want[2], ke)], neck: [B.neck[0] + (t < o.t0 ? pre : lead), B.neck[1], B.neck[2]], ['toe' + (sd > 0 ? 'L' : 'R')]: lift * 300 });
    return { pose: P, pos: pNow, heading: hNow, t };
  };
}

// ---------------------------------------------------------------- the figure
// design = { name, height (m), head: Head knobs, hair, pal (skin, hair, iris, …), body: { top, topSh, bottom, bottomSh,
//   shoes, collar: 'high' | 'hood' | 'open' | null, sleeves: 'long' | 'short', skirt: 0 | length, scarf: colour | null,
//   tail: coat-tail length (× height) | 0, belt: colour | null }, prop: (ctx, F, cam, side) => draws a held thing }
export class Fig {
  constructor(design, o = {}) { this.d = design; this.Hm = design.height || 1.65; this.seed = o.seed ?? (design.seed || 1); this.motion = null; }
  // evaluate at time t: motion = function or key list; extra = pose overrides (dict or function of t)
  at(t, motion, extra) {
    const m = typeof motion === 'function' ? motion : Array.isArray(motion) ? (this._mv = this._mv && this._mvSrc === motion ? this._mv : moves(motion)) : () => ({ pose: pose(motion || {}), pos: [0, 0, 0], heading: Math.PI });
    if (Array.isArray(motion)) this._mvSrc = motion;
    this.motion = m; this.t = t;
    const s = m(t); this.P = { ...s.pose, ...(typeof extra === 'function' ? extra(t) : extra || {}) }; this.pos = s.pos; this.heading = s.heading;
    this.solve(); return this;
  }
  // local → world
  W(p) { const h = this.heading, c = Math.cos(h), s = Math.sin(h), x = -p[0] * this.Hm, y = p[1] * this.Hm, z = p[2] * this.Hm; return [this.pos[0] + x * c + z * s, this.pos[1] + y, this.pos[2] - x * s + z * c]; }
  Wd(d) { const h = this.heading, c = Math.cos(h), s = Math.sin(h), x = -d[0], z = d[2]; return [x * c + z * s, d[1], -x * s + z * c]; }
  solve() {
    const P = this.P, Q = PROP, t = this.t || 0;
    // breathing: every idle body breathes (chest and shoulders rise, ~3.6 s a breath, seeded)
    const br = Math.sin((t + this.seed * 1.3) / 3.6 * TAU) * (P.breath ?? 1);
    const Rh = rot(...P.hip), Rs = mul(Rh, rot(P.spine[0] * .5, P.spine[1] * .5 + br * .6, P.spine[2] * .5)), Rc = mul(Rs, rot(P.spine[0] * .5, P.spine[1] * .5, P.spine[2] * .5));
    const Rn = mul(Rc, rot(P.neck[0] * .5, P.neck[1] * .5, P.neck[2] * .5)), Rhd = mul(Rn, rot(P.neck[0] * .5 + P.head[0] + P.look[0], P.neck[1] * .5 + P.head[1] - P.look[1], P.neck[2] * .5 + P.head[2]));
    const root = [P.root[0], Q.hip + .02 + P.root[1], P.root[2]];
    const J = { pelvis: root };
    J.waist = v3.add(root, ap(Rh, [0, Q.waist - Q.hip - .02, 0]));
    J.chest = v3.add(J.waist, ap(Rs, [0, Q.chest - Q.waist, .005]));
    J.neck = v3.add(J.chest, ap(Rc, [0, Q.neck - Q.chest + br * .002, -.01]));
    J.neckTop = v3.add(J.neck, ap(Rn, [0, .045, .006]));
    for (const [s, sd] of [['L', 1], ['R', -1]]) {
      J['shoulder' + s] = v3.add(J.chest, ap(Rc, [sd * Q.shoulderW, Q.shoulderY - Q.chest + br * .003, -.012]));
      J['hip' + s] = v3.add(root, ap(Rh, [sd * Q.hipW, -.02, 0]));
      // arm: wrist target in the chest frame, from the shoulder
      const h = P['h' + s], tgt = v3.add(J['shoulder' + s], ap(Rc, [sd * h[0], h[1], h[2]])), e = P['e' + s], pole = ap(Rc, [sd * e[0], e[1], e[2]]);
      const a = ik(J['shoulder' + s], tgt, Q.upper, Q.fore, pole); J['elbow' + s] = a.mid; J['wrist' + s] = a.end;
      // leg: ankle target from the ground under the hip (local frame, heading-relative)
      const f = P['f' + s], gx = sd * (Q.hipW + f[0]), at = [gx, f[1], f[2]], k = P['k' + s], kp = ap(Rh, [sd * k[0], k[1], k[2]]);
      const l = ik(J['hip' + s], at, Q.thigh, Q.shin, kp); J['knee' + s] = l.mid; J['ankle' + s] = l.end;
      const fy = (P['foot' + s] || 0) * sd * D2R, toe = (P['toe' + s] || 0) * D2R;
      J['toe' + s] = v3.add(l.end, [Math.sin(fy) * Q.foot * Math.cos(toe), -Q.ankle * .75 - Math.sin(toe) * Q.foot * .9 + (toe > 0 ? Math.sin(toe) * Q.foot * .05 : 0), Math.cos(fy) * Q.foot * Math.cos(toe)]);
      J['heel' + s] = v3.add(l.end, [-Math.sin(fy) * .02, -Q.ankle * .8 + Math.sin(toe) * .03, -Math.cos(fy) * .03]);
    }
    this.J = J; this.R = { hip: Rh, spine: Rs, chest: Rc, neck: Rn, head: Rhd };
    this.joints = Object.fromEntries(Object.entries(J).map(([k, v]) => [k, this.W(v)]));
    return this;
  }
  // joint limits (anatomy): returns a list of strings, [] when every joint is possible
  check() {
    const J = this.J, P = this.P, out = [], ang = (a, b, c) => { const u = v3.norm(v3.sub(a, b)), w = v3.norm(v3.sub(c, b)); return Math.acos(clamp(v3.dot(u, w), -1, 1)) / D2R; };
    for (const s of ['L', 'R']) {
      const knee = 180 - ang(J['hip' + s], J['knee' + s], J['ankle' + s]), elbow = 180 - ang(J['shoulder' + s], J['elbow' + s], J['wrist' + s]);
      if (knee > 160) out.push(`knee${s} bent ${knee.toFixed(0)}° (> 160)`);
      if (elbow > 155) out.push(`elbow${s} bent ${elbow.toFixed(0)}° (> 155)`);
      // a knee bends forward: the knee lies in front of the hip→ankle line (in the pelvis frame)
      const mid = v3.lerp(J['hip' + s], J['ankle' + s], .5), fwd = ap(this.R.hip, [0, 0, 1]);
      if (knee > 12 && v3.dot(v3.sub(J['knee' + s], mid), fwd) < -.01) out.push(`knee${s} bends backward`);
      // an elbow bends toward the front of the upper arm: the elbow lies behind / outside the shoulder→wrist line
      const em = v3.lerp(J['shoulder' + s], J['wrist' + s], .5), ef = ap(this.R.chest, [0, 0, 1]);
      if (elbow > 20 && v3.dot(v3.sub(J['elbow' + s], em), ef) > .06) out.push(`elbow${s} bends forward (hyperextended)`);
    }
    const nk = [P.neck[0] + P.head[0] + P.look[0], P.neck[1] + P.head[1] - P.look[1]];
    if (Math.abs(nk[0]) > 85) out.push(`neck turned ${nk[0].toFixed(0)}° (> 85)`);
    if (nk[1] > 50 || nk[1] < -45) out.push(`neck pitched ${nk[1].toFixed(0)}° (−45..50)`);
    if (Math.abs(P.spine[0]) > 50) out.push(`waist twisted ${P.spine[0].toFixed(0)}° (> 50)`);
    if (Math.abs(P.hip[1]) + Math.abs(P.spine[1]) > 95) out.push('spine bent past 95°');
    return out;
  }

  // ------------------------------------------------------------ drawing
  draw(ctx, cam, o = {}) {
    const d = this.d, b = d.body || {}, pal = d.pal, L = lit(o.light || 'day'), t = o.t ?? this.t ?? 0, Hm = this.Hm, J = this.J;
    const pr = p => cam.project(this.W(p)), scl = pr(J.chest)[3] * Hm;     // px per height at the chest
    if (pr(J.chest)[2] < .05) return this;
    const lw = Math.max(.8, scl * (o.lw ?? .0042)), line = pal.line || INK;
    const parts = [];
    const top = tone2(b.top, b.topSh || mix(b.top, '#1a1430', .45), L), bot = tone2(b.bottom, b.bottomSh || mix(b.bottom, '#1a1430', .45), L);
    const skin = tone2(pal.skin, pal.skinSh, L), shoe = tone2(b.shoes || '#2a2630', mix(b.shoes || '#2a2630', '#000', .4), L);
    const cap = (a, ra, bb, rb, col, z, k = 'limb') => parts.push({ kind: 'cap', a: pr(a), ra: ra * Hm, b: pr(bb), rb: rb * Hm, col, z: (pr(a)[2] + pr(bb)[2]) / 2 + (o.bias?.[k] || 0) });
    // a limb: joints with radii → one smooth outline
    const limb = (pts, rs, col, k) => {
      const S = pts.map(p => pr(p)), C = smoothPath(S.map(q => [q[0], q[1]]), 5), n = C.length, left = [], right = [];
      const rad = i => { const u = i / (n - 1) * (S.length - 1), j = Math.min(S.length - 2, Math.floor(u)), f = u - j; return lerp(rs[j] * Hm * S[j][3], rs[j + 1] * Hm * S[j + 1][3], f); };
      for (let i = 0; i < n; i++) { const a = C[Math.max(0, i - 1)], c = C[Math.min(n - 1, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], dd = Math.hypot(dx, dy) || 1, r = rad(i); left.push([C[i][0] - dy / dd * r, C[i][1] + dx / dd * r]); right.push([C[i][0] + dy / dd * r, C[i][1] - dx / dd * r]); }
      const cap0 = [], cap1 = [], r0 = rad(0), r1 = rad(n - 1), a0 = Math.atan2(C[1][1] - C[0][1], C[1][0] - C[0][0]), a1 = Math.atan2(C[n - 1][1] - C[n - 2][1], C[n - 1][0] - C[n - 2][0]);
      for (let i = 1; i < 8; i++) { const q = a1 - Math.PI / 2 + Math.PI * i / 8; cap1.push([C[n - 1][0] + Math.cos(q) * r1, C[n - 1][1] + Math.sin(q) * r1]); }
      for (let i = 1; i < 8; i++) { const q = a0 + Math.PI / 2 + Math.PI * i / 8; cap0.push([C[0][0] + Math.cos(q) * r0, C[0][1] + Math.sin(q) * r0]); }
      parts.push({ kind: 'poly', poly: left.concat(cap1, right.reverse(), cap0), col, z: S.reduce((s, q) => s + q[2], 0) / S.length + (o.bias?.[k] || 0), w: (r0 + r1) / 2 });
    };
    // torso loft: rings (centre, half width, half depth) in chest / pelvis frames
    const ring = (c, R, w, dd) => Array.from({ length: 20 }, (_, i) => { const a = i / 20 * TAU; return pr(v3.add(c, ap(R, [Math.sin(a) * w, 0, Math.cos(a) * dd]))); });
    const rings = [ring(v3.add(J.pelvis, ap(this.R.hip, [0, -.045, 0])), this.R.hip, .118, .075), ring(J.pelvis, this.R.hip, .112, .072), ring(J.waist, this.R.spine, .074, .058),
      ring(J.chest, this.R.chest, .09, .066), ring(v3.add(J.chest, ap(this.R.chest, [0, .075, -.008])), this.R.chest, .122, .058), ring(v3.add(J.chest, ap(this.R.chest, [0, .105, -.01])), this.R.chest, .1, .05), ring(v3.add(J.neck, ap(this.R.chest, [0, -.012, -.01])), this.R.chest, .06, .045)];
    const loft = (rs) => { const c0 = rs[0].reduce((s, q) => [s[0] + q[0], s[1] + q[1]], [0, 0]).map(v => v / rs[0].length), c1 = rs[rs.length - 1].reduce((s, q) => [s[0] + q[0], s[1] + q[1]], [0, 0]).map(v => v / rs[rs.length - 1].length);
      let ax = [c1[0] - c0[0], c1[1] - c0[1]]; const l = Math.hypot(ax[0], ax[1]) || 1; ax = [-ax[1] / l, ax[0] / l];
      const Lp = [], Rp = [];
      for (const r of rs) { let mn = Infinity, mx = -Infinity, a = null, c = null; for (const q of r) { const dd = q[0] * ax[0] + q[1] * ax[1]; if (dd < mn) { mn = dd; a = q; } if (dd > mx) { mx = dd; c = q; } } Lp.push([a[0], a[1]]); Rp.push([c[0], c[1]]); }
      // caps: the outer half of the end rings
      return smoothPath(Lp.concat(Rp.reverse()), 3, true);
    };
    const torsoZ = pr(J.chest)[2];
    parts.push({ kind: 'poly', poly: loft(rings.slice(0, 3)), col: b.skirt ? top : bot, z: pr(J.pelvis)[2] - .08 * Hm / 1.65 });
    parts.push({ kind: 'poly', poly: loft(rings.slice(2)), col: top, z: torsoZ - .085 * Hm / 1.65, torso: true });   // drawn over limbs that hang beside it
    // neck
    cap(J.neck, PROP.rNeck * 1.05, J.neckTop, PROP.rNeck, skin, torsoZ - .07 * Hm / 1.65, 'neck');
    if (b.collar === 'high') parts.push({ kind: 'poly', poly: loft([ring(v3.add(J.neck, ap(this.R.chest, [0, -.01, 0])), this.R.chest, .05, .046), ring(v3.add(J.neck, ap(this.R.neck, [0, .03, .004])), this.R.neck, .042, .04)]), col: top, z: torsoZ - .09 * Hm / 1.65, collar: true });
    if (b.collar === 'hood') parts.push({ kind: 'poly', poly: loft([ring(v3.add(J.neck, ap(this.R.chest, [0, -.02, -.02])), this.R.chest, .085, .07), ring(v3.add(J.neck, ap(this.R.chest, [0, .02, -.035])), this.R.chest, .07, .06)]), col: tone2(b.hood || b.top, mix(b.hood || b.top, '#1a1430', .45), L), z: pr(J.neck)[2] + .03 });
    // limbs: one loft per sleeve / trouser leg (no seam at the elbow or knee), shoes, hands
    for (const s of ['L', 'R']) {
      const armCol = b.sleeves === 'short' ? skin : top;
      limb([v3.add(J['shoulder' + s], ap(this.R.chest, [(s === 'L' ? -1 : 1) * .012, -.018, 0])), J['elbow' + s], J['wrist' + s]], [PROP.rUpper, PROP.rElbow, PROP.rWrist], armCol, 'arm');
      limb([J['hip' + s], J['knee' + s], J['ankle' + s]], [PROP.rThigh, PROP.rKnee, PROP.rShin * .82], bot, 'leg');
      cap(J['heel' + s], .026, J['toe' + s], .019, shoe, 0, 'leg');
      this._hand(parts, s, pr, skin);
    }
    // depth sort and draw (far first); each part: ink under, cel over
    parts.sort((a, c) => c.z - a.z);
    const shapeOf = p => p.kind === 'poly' ? p.poly : capsule(p.a, p.ra * p.a[3], p.b, p.rb * p.b[3]);
    ctx.save(); ctx.lineJoin = 'round';
    // tails and scarves behind everything (follow-through)
    const cloth = this._cloth(cam, t, L, top, b, pr);
    for (const c of cloth.filter(c => c.z > torsoZ)) drawCloth(ctx, c, line, lw, L);
    const all = [];
    for (const p of parts) {
      const sh = shapeOf(p); all.push(sh);
      ctx.strokeStyle = line; ctx.lineWidth = lw * 2; trace(ctx, sh); ctx.stroke();
      const k = p.kind === 'poly' ? (p.w ? p.w * .55 : scl * .03) : Math.max(2, (p.ra * p.a[3] + p.rb * p.b[3]) * .28);
      cel(ctx, sh, p.col[0], p.col[1], L.dir, k);
      if (p.torso && b.zip) { const a = pr(v3.add(J.neck, ap(this.R.chest, [0, -.02, .05]))), c = pr(v3.add(J.waist, ap(this.R.spine, [0, 0, .06]))); taper(ctx, [a, c], lw * .5, line); }
      if (p.torso && b.belt) { const r = ring(J.pelvis, this.R.hip, .092, .07), f = r.filter(q => q[2] < pr(J.pelvis)[2]); if (f.length > 3) taper(ctx, f.sort((u, v) => u[0] - v[0]).map(q => [q[0], q[1]]), lw * 1.4, b.belt, { prof: () => 1 }); }
    }
    // folds at the elbows and knees (two short strokes each)
    for (const s of ['L', 'R']) for (const [a, m, c] of [['shoulder', 'elbow', 'wrist'], ['hip', 'knee', 'ankle']]) {
      const A = pr(J[a + s]), M = pr(J[m + s]), C = pr(J[c + s]), bend = Math.abs((A[0] - M[0]) * (C[1] - M[1]) - (A[1] - M[1]) * (C[0] - M[0])) / ((Math.hypot(A[0] - M[0], A[1] - M[1]) * Math.hypot(C[0] - M[0], C[1] - M[1])) || 1);
      if (bend < .25) continue;
      const r = (m === 'elbow' ? PROP.rElbow : PROP.rKnee) * Hm * M[3];
      for (const k of [-.5, .35]) { const ux = (A[0] + C[0]) / 2 - M[0], uy = (A[1] + C[1]) / 2 - M[1], l = Math.hypot(ux, uy) || 1; taper(ctx, [[M[0] + ux / l * r * .2 + uy / l * r * k, M[1] + uy / l * r * .2 - ux / l * r * k], [M[0] + ux / l * r * .9, M[1] + uy / l * r * .9]], lw * .45, line); }
    }
    if (L.rim) rim(ctx, all, L.rim, L.rimDir || [1, 0], Math.max(1.5, scl * .006), .85);
    // the head, posed by the neck
    this._head(ctx, cam, pr, L, t, o);
    for (const c of cloth.filter(c => c.z <= torsoZ)) drawCloth(ctx, c, line, lw, L);
    if (d.prop) d.prop(ctx, this, cam, L, lw);
    ctx.restore();
    if (o.film) o.film.body(this);
    return this;
  }
  _hand(parts, s, pr, skin) {
    const J = this.J, g = this.P['g' + s] || 'relax', sd = s === 'L' ? 1 : -1, w = J['wrist' + s], f = v3.norm(v3.sub(w, J['elbow' + s]));
    const ww = this.P['w' + s] || [0, 0], up = v3.norm(v3.cross(f, ap(this.R.chest, [sd, 0, 0]))), side = v3.norm(v3.cross(up, f));
    const fl = ww[1] * D2R, fwd = v3.norm(v3.add(v3.mul(f, Math.cos(fl)), v3.mul(up, -Math.sin(fl))));
    const H = PROP.hand, at = (a, b, c) => v3.add(w, v3.add(v3.mul(fwd, a * H), v3.add(v3.mul(side, b * H), v3.mul(up, c * H))));
    const add = (a, ra, b, rb) => parts.push({ kind: 'cap', a: pr(a), ra: ra * this.Hm, b: pr(b), rb: rb * this.Hm, col: skin, z: (pr(a)[2] + pr(b)[2]) / 2 - .004 });
    if (g === 'fist') { add(at(.05, 0, 0), .028, at(.55, 0, -.05), .033); add(at(.25, sd * .25, .1), .011, at(.55, sd * .15, .22), .01); return; }
    add(at(.05, 0, 0), .022, at(.5, 0, 0), .026);   // palm
    const fingers = { open: [1, 1, 1, 1, 1], relax: [.7, .7, .7, .7, .6], point: [1, .25, .25, .25, .3], sign: [1, 1, .25, .25, .3], blade: [1, 1, 1, 1, .4] }[g] || [1, 1, 1, 1, 1];
    for (let i = 0; i < 4; i++) {
      const y = (i - 1.5) * .17 * sd, len = .48 * fingers[i] * [1, 1.08, 1, .85][i], curl = 1 - fingers[i];
      add(at(.5, y, 0), .009, at(.5 + len * (1 - curl * .5), y * (g === 'open' ? 1.6 : 1.1), -curl * .3), .007);
    }
    add(at(.18, sd * .32, .05), .01, at(.42, sd * (g === 'open' ? .7 : .42), .12), .008);   // thumb
  }
  _head(ctx, cam, pr, L, t, o) {
    const d = this.d, J = this.J, R = this.R.head, u = PROP.head / 2.17;   // head unit (eye line → chin) in heights
    const eye = v3.add(J.neckTop, ap(R, [0, .78 * u, .2 * u])), E = pr(eye);
    if (E[2] < .05) return;
    // the head's axes in view space (x right, y up, z toward the viewer)
    const ax = j => { const w = this.Wd(ap(R, j)), c = cam.dirCam(w); return [c[0], c[1], -c[2]]; };
    const X = ax([1, 0, 0]), Y = ax([0, 1, 0]), Z = ax([0, 0, 1]);
    // perspective: the head sees the camera from its own position, so also rotate by the view ray's angle
    const ray = cam.toCam(this.W(eye)), rl = Math.hypot(ray[0], ray[1], ray[2]), rx = Math.atan2(ray[0], ray[2]), ry = Math.atan2(ray[1], Math.hypot(ray[0], ray[2]));
    const Rv = [[Math.cos(rx), 0, Math.sin(rx)], [0, 1, 0], [-Math.sin(rx), 0, Math.cos(rx)]], Rp = [[1, 0, 0], [0, Math.cos(ry), Math.sin(ry)], [0, -Math.sin(ry), Math.cos(ry)]];
    const M0 = [[X[0], Y[0], Z[0]], [X[1], Y[1], Z[1]], [X[2], Y[2], Z[2]]], M = mul(Rp, mul(Rv, M0));
    void rl;
    const H = (this._H = this._H || new Head(d.head || {})).poseM(E[0], E[1], E[3] * u * this.Hm, M);
    const P = this.P, ex = P._exprK ? blendExpr(P._exprK[0], P._exprK[1], P._exprK[2]) : P.expr;
    const look = this.P.eyes ? { gaze: this.P.eyes } : {};
    drawHead(ctx, H, d, typeof ex === 'string' ? { ...blendExpr(ex, ex, 0), ...look, blinkSeed: this.seed } : { ...ex, ...look, blinkSeed: this.seed }, o.light || 'day', t, { wind: o.wind || this._wind || [0, 0], lw: o.headLw });
    this.headPos = E; this.headS = H.s;
  }
  // coat tails and scarf: chains that trail behind where their attach point WAS (follow-through), so they lag, swing and settle
  _cloth(cam, t, L, top, b, pr) {
    const out = [], m = this.motion;
    if (!m || (!b.tail && !b.scarf)) return out;
    const mt = this.t ?? t;   // the motion's own clock (a shot's local time), not the film time used for wobble
    const past = (dt, fn) => { const s = m(Math.max(0, mt - dt)), F = new Fig(this.d, { seed: this.seed }); F.P = { ...s.pose }; F.pos = s.pos; F.heading = s.heading; F.t = mt - dt; F.solve(); return fn(F); };
    const chain = (fnAt, n, lag, len, droop, w, col, z0, push = [0, 0, 0]) => {
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const k = i / n, p = past(k * lag, fnAt), wob = (noise2(t * 3 + i * .4, this.seed) - .5) * .06 * k;
        pts.push(cam.project([p[0] + wob + push[0] * k, p[1] - droop * len * k * k + push[1] * k, p[2] - wob * .5 + push[2] * k]));
      }
      out.push({ pts, w: w * pts[0][3], col, z: z0 });
    };
    if (b.scarf) chain(F => F.W(v3.add(F.J.neck, ap(F.R.chest, [0, -.02, -.06]))), 8, .32, .5 * this.Hm, .5, .028 * this.Hm, tone2(b.scarf, mix(b.scarf, '#200a10', .5), L), pr(this.J.neck)[2] + .05, v3.mul(this.Wd(ap(this.R.chest, [.25, 0, -1])), .16 * this.Hm));   // it lies over the back
    if (b.tail) for (const sd of [1, -1]) chain(F => F.W(v3.add(F.J.waist, ap(F.R.spine, [sd * .05, -.04, -.06]))), 6, .22, b.tail * this.Hm, .9, .05 * this.Hm, top, pr(this.J.waist)[2] + .04);
    return out;
  }
}
// a capsule's outline on screen: circles at both ends joined by tangents
export function capsule(a, ra, b, rb, n = 9) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1e-3, ang = Math.atan2(dy, dx), out = [];
  for (let i = 0; i <= n; i++) { const q = ang + Math.PI / 2 + Math.PI * i / n; out.push([a[0] + Math.cos(q) * ra, a[1] + Math.sin(q) * ra]); }
  for (let i = 0; i <= n; i++) { const q = ang - Math.PI / 2 + Math.PI * i / n; out.push([b[0] + Math.cos(q) * rb, b[1] + Math.sin(q) * rb]); }
  return out;
}
function drawCloth(ctx, c, line, lw, L) {
  const P = c.pts.map(q => [q[0], q[1]]), sm = smoothPath(P, 4), n = sm.length, left = [], right = [];
  for (let i = 0; i < n; i++) { const a = sm[Math.max(0, i - 1)], b = sm[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, w = c.w * (1 - .55 * i / n); left.push([sm[i][0] - dy / d * w, sm[i][1] + dx / d * w]); right.push([sm[i][0] + dy / d * w, sm[i][1] - dx / d * w]); }
  const poly = left.concat(right.reverse());
  ctx.strokeStyle = line; ctx.lineWidth = lw * 2; trace(ctx, poly); ctx.stroke(); cel(ctx, poly, c.col[0], c.col[1], L.dir, c.w * .5);
}
