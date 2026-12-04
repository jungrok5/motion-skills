// canopy-light-loop · flier.js — the bird ahead of us: built of feathers in code, posed each frame on the CPU.
// Pure (no DOM, no three.js). references/FLIGHT.md is the guide.
//
// The wing is designed as an outline first: from below, a soaring bird's wing reads as ONE smooth shape. Every
// feather's length and angle is fitted (in the glide pose) so its tip lands on that outline; the coverts are one band
// along the leading edge, so the arm has no dent at the elbow. The wing is then bent as one surface: elevation, sweep
// and twist are held at four knots along the span (upper arm, forearm, hand, tips) and blended smoothly between them,
// each knot a little later than the one inside it (follow-through), so the hand trails the arm on every stroke.
//
//   makeFlier(cfg, ctx)   → { pose(t) → { joints, root, bank, ... }, build(t) → Float32Array positions, layout, ... }
//   FLIER_DEFAULTS        every number a brief may override
import { rng } from './grow.js';

const TAU = Math.PI * 2, D2R = Math.PI / 180;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const sstep = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const fract = x => x - Math.floor(x);

export const FLIER_DEFAULTS = {
  span: 2.0,                // metres, tip to tip
  wing: {
    arm: .46,               // wrist at this fraction of the half-span (from the shoulder)
    chord: .36,             // metres, the arm's depth front to back
    hand: .9,               // the hand's depth / the arm's
    tip: .55,               // roundness of the hand (0 pointed like a falcon, 1 round like an owl)
    sweep: .14,             // metres the tip sits behind the wrist's leading edge
    forward: .03,           // metres the wrist sits ahead of the shoulder's leading edge
    primaries: 10, secondaries: 14,
    slots: 5,               // separated outer primaries ("fingers"); 0 for a smooth hand
    slot: .28,              // how deep the slots are (fraction of the primary's length)
    curl: .35,              // primaries' shafts curve back (rounds the hand)
  },
  body: { length: .78, girth: .14, head: .07, bill: .055, hook: .5, neck: 0 },   // neck: 0 short, 1 folded S (heron)
  tail: { length: .32, width: .3, shape: 'round', feathers: 12 },                 // shape: round | square | wedge | fork
  legs: 0,                  // 0 tucked, 1 trailing behind the tail (herons, storks)
  color: { dark: '#20170f', vane: '#5e4632', glow: '#ffc979' },
  glow: .22,                // how much sun comes through the flight feathers against the light
  stroke: { top: 18, bottom: -34, down: .56, elbow: 10, hand: 16, lag: .09, fold: 30, twist: 12, bob: .045 },
  glide: { dihedral: 5, breathe: 4.4, tilt: 2 },
  flight: {
    ahead: 7,               // metres from the eye
    elev: 50,               // degrees above the horizon, seen from the eye (high: we see the wing's whole outline from below)
    weave: [1.6, .6, .8],   // sideways, up/down, toward/away (metres)
    turns: 1,               // weave cycles a loop (whole number)
    phase: 0,
    bank: 28,               // degrees at most, into the turn
    beats: [[1, 5.4, 4], [9.4, 13.8, 4]],   // stretches of flapping: [from s, to s, whole beats]
  },
};
const merge = (a, b) => { const o = { ...a }; for (const k in b || {}) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' ? merge(a[k], b[k]) : b[k]; return o; };

export function makeFlier(cfgIn, ctx) {
  const cfg = merge(FLIER_DEFAULTS, cfgIn), W = cfg.wing, B = cfg.body, T = cfg.tail, S = cfg.stroke, G = cfg.glide, F = cfg.flight;
  const D = ctx.duration, R = rng((ctx.seed ?? 1) * 5 + 77);
  const sx = B.girth * .75, hs = cfg.span / 2 - sx, sw = W.arm * hs, shZ = B.length * .1;
  // ---- the outline, in the glide pose: s outward from the shoulder (0..hs), c backward from the shoulder line
  const le = s => s <= sw ? -W.forward * sstep(0, sw, s) * 1.0 + .01 * (s / sw) : -W.forward + W.sweep * Math.pow((s - sw) / (hs - sw), 1.6);
  const p = 1.4 + 2.6 * W.tip;
  const chord = s => s <= sw ? W.chord * (1 - .06 * s / sw) : W.chord * .94 * W.hand * Math.pow(Math.max(0, 1 - Math.pow((s - sw) / (hs - sw), p)), 1 / p);
  const te = s => le(s) + Math.max(chord(s), .004);
  const bone = s => le(s) + .14 * chord(s);

  // ---- feathers: each { s0, c0, s1, c1, w0, w1, curl, layer, kind } in wing coordinates (kind 1 = flight, 0 = covert)
  const feathers = [];
  const nS = W.secondaries, nP = W.primaries;
  for (let k = 0; k < nP; k++) {
    const u = k / (nP - 1), s0 = sw + (hs - sw) * .5 * Math.pow(u, 1.2);
    // aim: tips along the hand's outline, from behind the wrist round to the very tip
    const st = sw + (hs - sw) * (.16 + .84 * Math.pow(u, .75)), tipC = u > .97 ? le(hs) + .004 : te(st);
    const slotted = k >= nP - W.slots;
    feathers.push({ s0, c0: bone(s0), s1: st, c1: tipC, w: Math.max(.03, chord(st) * .42 + .03), slot: slotted ? W.slot : 0, curl: W.curl * (.3 + .7 * u), layer: .006 + (nP - k) * .0004, kind: 1 });
  }

  // ---- the posed wing: angles at four knots, blended smoothly along the span
  const knots = [0, sw * .45, sw, sw + (hs - sw) * .6], kw = hs * .1;
  // envelope of flapping (eases in and out of each stretch) and the stroke phase
  function stroke(t) {
    let env = 0, phi = 0;
    for (const [a, b, n] of F.beats) for (const o of [-D, 0, D]) {
      const t0 = a + o, t1 = b + o; if (t < t0 || t > t1) continue;
      const ease = Math.min(.55, (t1 - t0) / 4);
      // anticipation: over the ease-in the wings rise from the glide to the top of the stroke (phi held at 0), then the
      // stretch's whole beats run to its end, finishing at the top again as the envelope settles back into the glide
      env = sstep(t0, t0 + ease, t) * (1 - sstep(t1 - ease, t1, t)); phi = t < t0 + ease ? 0 : fract(n * (t - t0 - ease) / (t1 - t0 - ease));
    }
    return { env, phi };
  }
  function angles(t, over) {
    const { env, phi } = over || stroke(t);
    const d = S.down;
    // top (+1) → bottom (−1) over the downstroke, back over the upstroke; zero velocity at both ends
    const wave = f => { f = fract(f); return f < d ? Math.cos(Math.PI * f / d) : -Math.cos(Math.PI * (f - d) / (1 - d)); };
    const up = f => { f = fract(f); return f < d ? 0 : Math.sin(Math.PI * (f - d) / (1 - d)) ** 2; };
    const down = f => { f = fract(f); return f < d ? Math.sin(Math.PI * f / d) ** 2 : 0; };
    const mid = (S.top + S.bottom) / 2, amp = (S.top - S.bottom) / 2;
    // the glide breathes on a slow second clock (whole cycles a loop)
    const br = G.breathe * Math.sin(TAU * 3 * t / D + 1.3) + .6 * G.breathe * Math.sin(TAU * 5 * t / D + .4);
    const elev = [
      (G.dihedral + br) * (1 - env) + env * (mid + amp * wave(phi)),
      env * S.elbow * wave(phi - S.lag),
      env * S.hand * wave(phi - 2 * S.lag) + (1 - env) * br * .4,
      env * S.hand * .5 * wave(phi - 3 * S.lag) + (1 - env) * (2 + br * .5),
    ];
    const sweep = [0, 0, env * S.fold * up(phi - S.lag), env * S.fold * .3 * up(phi - 2 * S.lag)];
    const twist = [0, 0, -env * S.twist * down(phi - S.lag) + (1 - env) * G.tilt * Math.sin(TAU * 2 * t / D), 0];
    const bob = -env * S.bob * wave(phi - .3);
    return { env, phi, elev, sweep, twist, bob, wave };
  }
  // frames along the span: P(s), and the rotation R(s) as three axes
  const NS = 40;
  const rx = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c]; };
  const rz = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]]; };
  const ry = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; };
  // R = Ry(sweep back) · Rz(elevation up) · Rx(twist) for the right wing; the left wing is its mirror (x → −x)
  function wingFrames(A, side) {
    const fr = [], cum = (arr, s) => arr.reduce((acc, a, k) => acc + a * sstep(knots[k] - kw, knots[k] + kw, s), 0);
    const m = v => [v[0] * side, v[1], v[2]];
    let P = [side * sx, .02, shZ];
    for (let i = 0; i <= NS; i++) {
      const s = hs * i / NS, e = cum(A.elev, s) * D2R, w = cum(A.sweep, s) * D2R, tw = cum(A.twist, s) * D2R;
      const Rv = v => ry(rz(rx(v, tw), e), w);
      const ex = m(Rv([1, 0, 0])), ey = m(Rv([0, 1, 0])), ez = m(Rv([0, 0, 1]));
      if (i > 0) P = add(fr[i - 1].P, mul(fr[i - 1].ex, hs / NS));
      fr.push({ P, ex, ey, ez });
    }
    return fr;
  }
  const at = (fr, s) => { const f = clamp(s / hs) * NS, i = Math.min(NS - 1, Math.floor(f)), u = f - i, a = fr[i], b = fr[i + 1]; return { P: lerp3(a.P, b.P, u), ex: lerp3(a.ex, b.ex, u), ey: lerp3(a.ey, b.ey, u), ez: lerp3(a.ez, b.ez, u) }; };
  // a wing point (s outward, c backward, y up) → bird space
  const place = (fr, s, c, y) => { const f = at(fr, s); return add(add(f.P, mul(f.ez, -c)), mul(f.ey, y)); };

  // ---- the path: ahead along the line to the sun, weaving; heading from velocity; bank from sideways acceleration
  const sun = ctx.sunDir, side = norm([-sun[2], 0, sun[0]]), flat = norm([sun[0], 0, sun[2]]);
  const ahead = add(mul(flat, Math.cos(F.elev * D2R)), [0, Math.sin(F.elev * D2R), 0]);   // toward the sun's side of the sky, higher
  function offset(t) {
    const w = TAU * F.turns * t / D + F.phase;
    const [a, b, c] = F.weave;
    return add(add(mul(ahead, F.ahead + c * Math.cos(w * 1 + .7)), mul(side, a * Math.sin(w))), [0, b * Math.sin(2 * w + .4), 0]);
  }
  function rootAt(t) {
    const e = ctx.eyeAt(t), o = offset(t);
    return add(e, o);
  }
  function frame(t) {
    const h = 1 / 120, p0 = rootAt(t - h), p1 = rootAt(t), p2 = rootAt(t + h);
    const v = mul(sub(p2, p0), 1 / (2 * h)), a = mul(add(sub(p2, mul(p1, 2)), p0), 1 / (h * h));
    const fwd = norm(v), right = norm(cross(fwd, [0, 1, 0])), aSide = dot(a, right);
    const bank = F.bank * D2R * Math.tanh(aSide / 1.2);          // signed and soft: never flips at the weave's crossing
    // the bird's axes: z forward, y up (banked about z), x right
    const up0 = cross(right, fwd);
    const yAx = add(mul(up0, Math.cos(bank)), mul(right, Math.sin(bank)));   // rolls into the turn
    const xAx = cross(fwd, yAx);                                               // the bird's right
    return { p: p1, v, fwd, x: norm(xAx), y: norm(yAx), bank: bank / D2R, speed: Math.hypot(...v) };
  }

  // ---- body: a lathe; head; bill; legs
  const bodyProfile = z => { // radius at z (−L/2 tail root … +L/2 head front), z normalised −1..1
    const u = z;
    if (u > .72) return B.head / (B.length / 2) * Math.sqrt(Math.max(0, 1 - ((u - .82) / .18) ** 2)) * 1.05;
    if (u > .55) return (B.head / (B.length / 2)) * (.85 + B.neck * -.1);
    return (B.girth / (B.length / 2)) * Math.pow(Math.max(0, 1 - ((u - .05) / 1.05) ** 2), .55) + .02;
  };
  const NR = 10, NZ = 18;

  // ---- geometry layout: quads (4 verts each). Index buffer and uv/kind are static; positions are rebuilt per frame.
  const quads = [];   // { kind, uv: [[u,v]x4] }
  const segF = 5;     // quads along a feather
  // per wing, in the order build() writes them: primaries, the arm's surface (secondaries drawn in the shader), coverts
  const NMS = 22, NMC = 4, sMem = sw + (hs - sw) * .42, NCV = 26;
  for (const side of [1, -1]) {
    for (const f of feathers) for (let i = 0; i < segF; i++) quads.push({ kind: 1, uv: [[i / segF, 0], [(i + 1) / segF, 0], [i / segF, 1], [(i + 1) / segF, 1]] });
    for (let i = 0; i < NMS; i++) for (let j = 0; j < NMC; j++) quads.push({ kind: 4, uv: [[i / NMS, j / NMC], [(i + 1) / NMS, j / NMC], [i / NMS, (j + 1) / NMC], [(i + 1) / NMS, (j + 1) / NMC]] });
    for (let i = 0; i < NCV; i++) quads.push({ kind: 0, uv: [[0, 0], [1, 0], [0, 1], [1, 1]] });
    void side;
  }
  // tail
  for (let k = 0; k < T.feathers; k++) for (let i = 0; i < 3; i++) quads.push({ kind: 2, uv: [[i / 3, 0], [(i + 1) / 3, 0], [i / 3, 1], [(i + 1) / 3, 1]] });
  // body lathe
  for (let j = 0; j < NZ; j++) for (let k = 0; k < NR; k++) quads.push({ kind: 3, uv: [[0, 0], [1, 0], [0, 1], [1, 1]] });
  // bill (2 quads) + legs (2 × 2 quads)
  for (let i = 0; i < 2 + (cfg.legs > 0 ? 4 : 0); i++) quads.push({ kind: 3, uv: [[0, 0], [1, 0], [0, 1], [1, 1]] });
  const NQ = quads.length;
  const uv = new Float32Array(NQ * 8), kind = new Float32Array(NQ * 4), index = new Uint32Array(NQ * 6);
  quads.forEach((q, i) => { q.uv.forEach((t, k) => uv.set(t, i * 8 + k * 2)); kind.fill(q.kind, i * 4, i * 4 + 4); index.set([i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3], i * 6); });
  const pos = new Float32Array(NQ * 12);

  // pose(t): everything the checks and the cast sheet need
  function pose(t, o = {}) {
    const A = o.angles || angles(t);
    const fr = o.frame || frame(t);
    return { t, A, fr, joints: { shoulder: A.elev[0], elbow: A.elev[1], wrist: A.elev[2], tips: A.elev[3], fold: A.sweep[2], twist: A.twist[2] }, root: fr.p, bank: fr.bank, env: A.env };
  }
  // build(t, o) → positions in WORLD space (or bird space with o.local) for the current pose
  function build(t, o = {}) {
    const A = o.angles || angles(t), fr = o.frame || frame(t);
    const toW = o.local ? (v => v) : (v => add(add(add(fr.p, mul(fr.x, v[0])), mul(fr.y, v[1] + A.bob)), mul(fr.fwd, v[2])));
    let q = 0;
    const put = (a, b, c, d) => { pos.set(toW(a), q * 12); pos.set(toW(b), q * 12 + 3); pos.set(toW(c), q * 12 + 6); pos.set(toW(d), q * 12 + 9); q++; };
    for (const side of [1, -1]) {
      const frs = wingFrames(A, side);
      const spread = 1 + .25 * A.env * Math.sin(Math.PI * fract(A.phi)) ** 2;   // slots open a little on the stroke
      for (const f of feathers) {
        for (let i = 0; i < segF; i++) {
          const pt = (u, v) => {
            // along the feather from root to tip, curling back; across ±w/2 (narrower in the slotted part)
            const ds = f.s1 - f.s0, dc = f.c1 - f.c0, L = Math.hypot(ds, dc) || 1;
            let s = f.s0 + ds * u, c = f.c0 + dc * u;
            c += f.curl * L * .11 * u * u;                // the shaft curves back toward the tip
            if (f.kind === 1 && f.slot && spread !== 1) s += (spread - 1) * (f.s1 - sw) * .12 * u;
            const taper = f.slot && u > 1 - f.slot ? .45 + .55 * (1 - (u - (1 - f.slot)) / f.slot) * .4 : 1;
            const w = f.w * taper * (.9 + .1 * Math.sin(Math.PI * u)) * (v - .5);
            const nx = -dc / L, nz = ds / L;             // across the feather in the wing plane
            return place(frs, clamp(s + nx * w, 0, hs), c + nz * w, -.003 - f.layer);
          };
          put(pt(i / segF, 0), pt((i + 1) / segF, 0), pt(i / segF, 1), pt((i + 1) / segF, 1));
        }
      }
      for (let i = 0; i < NMS; i++) for (let j = 0; j < NMC; j++) {
        const m = (a, b) => { const sv = sMem * a; return place(frs, sv, le(sv) + (te(sv) - le(sv)) * b, -.002); };
        put(m(i / NMS, j / NMC), m((i + 1) / NMS, j / NMC), m(i / NMS, (j + 1) / NMC), m((i + 1) / NMS, (j + 1) / NMC));
      }
      for (let i = 0; i < NCV; i++) {
        const s0 = hs * .98 * i / NCV, s1 = hs * .98 * (i + 1) / NCV;
        const back = s => le(s) + chord(s) * (s < sw ? .5 : .38);
        put(place(frs, s0, le(s0), -.012), place(frs, s1, le(s1), -.012), place(frs, s0, back(s0), -.012), place(frs, s1, back(s1), -.012));
      }
    }
    // tail: a fan from its root, spreading more in the glide and into a bank
    const tz = -B.length * .42, spread = (T.width / T.length) * (1 + .25 * (1 - A.env) + .2 * Math.abs(fr.bank) / 30);
    const tailPitch = -A.bob * 1.5 + .04;
    for (let k = 0; k < T.feathers; k++) {
      const u = (k + .5) / T.feathers * 2 - 1;
      const shape = T.shape === 'fork' ? 1 + .35 * Math.abs(u) : T.shape === 'wedge' ? 1 - .45 * Math.abs(u) : T.shape === 'square' ? 1 : 1 - .18 * u * u;
      const ang = u * Math.atan(spread * .5), l = T.length * shape, w = T.length * .2;
      for (let i = 0; i < 3; i++) {
        const tp = (a, v) => { const r = l * a; const x = Math.sin(ang) * r + Math.cos(ang) * w * (v - .5), z = tz - Math.cos(ang) * r + Math.sin(ang) * w * (v - .5); return [x, -.005 - k * .0003 + tailPitch * r, z]; };
        put(tp(i / 3, 0), tp((i + 1) / 3, 0), tp(i / 3, 1), tp((i + 1) / 3, 1));
      }
    }
    // body lathe, head kept steady against the bob (birds hold their heads still)
    const hl = B.length / 2;
    const ring = (j, k) => {
      const z = -1 + 2 * j / NZ, r = bodyProfile(z) * hl, a = TAU * k / NR;
      const headFix = z > .55 ? -A.bob * .7 : 0;
      const yb = z > .55 ? B.neck * -.03 : 0;
      return [Math.cos(a) * r * 1.1, Math.sin(a) * r * .9 + headFix + yb, z * hl];
    };
    for (let j = 0; j < NZ; j++) for (let k = 0; k < NR; k++) put(ring(j, k), ring(j, k + 1), ring(j + 1, k), ring(j + 1, k + 1));
    const hz = hl, bl = B.bill, hy = -A.bob * .7 + B.neck * -.03;
    put([-.012, hy + .01, hz * .98], [.012, hy + .01, hz * .98], [-.002, hy - bl * B.hook * .25, hz + bl], [.002, hy - bl * B.hook * .25, hz + bl]);
    put([-.012, hy - .012, hz * .98], [.012, hy - .012, hz * .98], [-.002, hy - bl * B.hook * .3, hz + bl], [.002, hy - bl * B.hook * .3, hz + bl]);
    if (cfg.legs > 0) for (const sd of [-1, 1]) {
      const x = sd * .03, z0 = -hl * .3, z1 = tz - T.length - .35 * cfg.legs;
      put([x - .008, -.04, z0], [x + .008, -.04, z0], [x - .006, -.03 + tailPitch, z1], [x + .006, -.03 + tailPitch, z1]);
      put([x - .015, -.03, z1], [x + .015, -.03, z1], [x - .012, -.02, z1 - .08], [x + .012, -.02, z1 - .08]);
    }
    return pos;
  }
  // a quick outline sampler (bird space, glide pose) for the cast sheet and the checks
  const outline = () => { const o = []; for (let i = 0; i <= 40; i++) { const s = hs * i / 40; o.push([s, le(s), te(s)]); } return o; };
  return { cfg, sMem, nS, angles, stroke, pose, build, frame, rootAt, offset, uv, kind, index, pos, quads: NQ, outline, hs, sw, sx };
}

// tiny vector helpers (kept local so the module stays standalone)
function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function norm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
function lerp3(a, b, u) { return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; }
