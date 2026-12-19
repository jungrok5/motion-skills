// 「Of the Heron」 — the worked example: a grey heron who keeps a ford at evening. The folio inks itself (frame, iris
// vines, the initial H, the rubric and the lines, the arch, the moon, the far bank, the water and the heron), then the
// heron wakes, breathes, coils and strikes a fish from the water, recovers, tosses it and swallows. See BRIEF.md.
import { Folio, actorLayer, marksAt } from 'bf/film.js';
import * as F from 'bf/folio.js';
import { keys, E, breath, dynamics, clamp, lerp } from 'bf/principles.js';
const { INK, IVORY, FONT, FAR } = F;

// ---------------- the heron's rig ----------------
// Local units are page px; the origin is the stone under the heron; it faces left (−x), toward the words.
const L1 = 92, L2 = 118;                 // tibia (hip → heel), tarsus (heel → ankle)
const NECK = [74, 68, 60];               // three neck segments, base → head
const FOOT = { near: [-28, -7], far: [20, -7] };
const WAKE = 12.4;                       // the last stroke of the heron is inked here; then it lives

// story keys, then the principles pass (anticipation keys, eases, overshoot) — see BRIEF.md "Beats"
const K = keys([
  { t: 0, crouch: 0, pitch: 0, n1: -0.32, n2: 1.12, n3: -1.22, hd: 0.02, gape: 0, wing: 0 },
  // idle: looks down at the water, then a little less
  { t: WAKE + 0.6, hd: 0.02, n3: -1.22 },
  { t: 13.8, e: 'inOut', hd: -0.3, n3: -1.14 },
  { t: 14.7, e: 'inOut', hd: -0.12, n3: -1.2 },
  // anticipation — the heron draws itself up and back (weight onto the heels, head pulled back and up, bill raised),
  // the eye on the fish; a held breath; then the body leads the strike, the neck follows and the bill arrives last, all accelerating in
  { t: 15.2, crouch: 0, pitch: 0 },
  { t: 15.95, e: 'inOut', crouch: -6, pitch: 0.18 },
  { t: 16.26, e: 'inOut', crouch: -5, pitch: 0.17 },
  { t: 16.48, e: 'in', crouch: 40, pitch: -0.5 },
  { t: 15.45, n1: -0.32, n2: 1.12, n3: -1.2, hd: -0.12 },
  { t: 16.1, e: 'inOut', n1: 0, n2: 0.6, n3: -1.1, hd: 0.2 },
  { t: 16.32, e: 'inOut', n1: 0.02, n2: 0.58, n3: -1.12 },
  { t: 16.36, e: 'inOut', hd: 0.21 },
  { t: 16.52, e: 'in', n1: -1.95, n2: 0.02, n3: 0 },
  { t: 16.55, e: 'in', hd: -0.88 },
  // under the water a moment (the bill closes on the fish)
  { t: 16.86, e: 'out', crouch: 41, pitch: -0.52 },
  { t: 16.9, e: 'out', n1: -1.97, n2: 0.03, n3: 0.01, hd: -0.9 },
  // recovery: the body rises first, past rest, and settles; the neck draws back after it with the fish
  { t: 17.5, e: 'inOut', crouch: -5, pitch: 0.08 },
  { t: 18.0, e: 'inOut', crouch: 0, pitch: 0 },
  { t: 17.62, e: 'inOut', n1: -0.42, n2: 1.0, n3: -1.15, hd: -0.06 },
  { t: 18.05, e: 'inOut', n1: -0.33, n2: 1.1, n3: -1.2, hd: 0 },
  // the toss: dips, then flicks the bill up, then swallows
  { t: 18.36, e: 'inOut', hd: -0.26, n3: -1.1 },
  { t: 18.62, e: 'snap', hd: 0.85, n3: -1.34 },
  { t: 19.35, e: 'back', hd: 0.02, n3: -1.22 },
  { t: 20.6, e: 'inOut', hd: 0.07 },                             // a glance toward the reader
  { t: 22.2, e: 'inOut', hd: -0.03 },
  // wing: mantles for balance as the strike lands, folds back to rest
  { t: 16.42, wing: 0 }, { t: 16.78, e: 'out', wing: 0.62 }, { t: 17.95, e: 'inOut', wing: 0 },
  // gape: opens late in the strike, shuts on the fish; opens for the toss
  { t: 16.38, gape: 0 }, { t: 16.5, e: 'out', gape: 0.55 }, { t: 16.66, e: 'snap', gape: 0.08 },
  { t: 18.5, gape: 0.08 }, { t: 18.62, e: 'out', gape: 0.75 }, { t: 18.82, e: 'inOut', gape: 0 },
]);
const BLINKS = [[WAKE, 0.55, 1], [14.85, 0.16], [20.95, 0.16], [22.75, 0.18]];
const blinkAt = (t) => {
  if (t < WAKE) return 1;                                      // asleep while it is drawn
  let b = 0;
  for (const [t0, d, from] of BLINKS) {
    if (from) { if (t >= t0 && t < t0 + d) b = Math.max(b, 1 - E.inOut((t - t0) / d)); continue; }
    if (t >= t0 && t < t0 + d) { const u = (t - t0) / d; b = Math.max(b, u < 0.35 ? E.out(u / 0.35) : 1 - E.inOut((u - 0.35) / 0.65)); }
  }
  return b;
};
const FISH_ON = 16.62, FISH_IN = 18.72, SWALLOW = [18.74, 19.7];
const CONTACT = 16.52;

const rot = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const dir = (a, len) => [Math.sin(a) * len, -Math.cos(a) * len];   // 0 = up, + = toward the tail (clockwise)

// two-bone IK with the heel pointing back (+x): returns the heel and the bend (deg between the bones)
function leg(hip, ankle) {
  const dx = ankle[0] - hip[0], dy = ankle[1] - hip[1], d = clamp(Math.hypot(dx, dy), Math.abs(L1 - L2) + 1, L1 + L2 - 0.5);
  const a = Math.atan2(dy, dx), c = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), off = Math.acos(c);
  const heel = [hip[0] + Math.cos(a - off) * L1, hip[1] + Math.sin(a - off) * L1];
  const inner = Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
  return { heel, bend: 180 - (inner * 180) / Math.PI, back: heel[0] > (hip[0] + ankle[0]) / 2 };
}

function bones(t) {
  const k = K(t), b = t < WAKE ? 0 : breath(t, { period: 3.1 });
  const hip = [12, -192 + k.crouch];
  const shoulder = add(hip, rot([-62, -92 - b * 2.2], k.pitch));
  const th1 = k.pitch + k.n1, th2 = th1 + k.n2, th3 = th2 + k.n3 + b * 0.012;
  const p1 = add(shoulder, dir(th1, NECK[0])), p2 = add(p1, dir(th2, NECK[1])), p3 = add(p2, dir(th3, NECK[2]));
  return { k, b, hip, shoulder, p1, p2, p3, th: [th1, th2, th3], head: k.hd };   // hd: the bill's own angle (0 = level, + = up)
}
// the crest plumes and the chest plumes lag the head and the body (follow-through, precomputed: seek stays stateless)
const headSpring = dynamics((t) => bones(t).head, { f: 1.6, z: 0.32, t0: 0, t1: 24.5 });
const pitchSpring = dynamics((t) => bones(t).k.pitch, { f: 1.3, z: 0.35, t0: 0, t1: 24.5 });

function pose(t) {
  const B = bones(t);
  const hipNear = add(B.hip, rot([-8, 6], B.k.pitch)), hipFar = add(B.hip, rot([8, 2], B.k.pitch));
  const near = leg(hipNear, FOOT.near), far = leg(hipFar, FOOT.far);
  return {
    ...B.k, ...B, breath: B.b, blink: blinkAt(t),
    crest: clamp((headSpring(t) - B.head) * 1.6, -0.9, 0.9), chest: clamp((pitchSpring(t) - B.k.pitch) * 1.4, -0.6, 0.6),
    fish: t >= FISH_ON && t < FISH_IN ? 1 : 0, wiggle: Math.sin(t * 19) * (t < 17.6 ? 0.35 : 0.18),
    swallow: t > SWALLOW[0] && t < SWALLOW[1] ? (t - SWALLOW[0]) / (SWALLOW[1] - SWALLOW[0]) : -1,
    hipNear, hipFar, near, far, kneeNear: near.bend, kneeFar: far.bend, heelBack: near.back && far.back ? 1 : 0,
  };
}

// ---------------- drawing the heron ----------------
function legDraw(q, hipP, L, foot, far) {
  const skin = far ? 'bronze' : 'ochre';
  q.band(hipP[0], hipP[1], L.heel[0], L.heel[1], 12, far ? 'ash' : 'smoke');                   // tibia, feathered
  q.band(L.heel[0], L.heel[1], foot[0], foot[1], 7.5, skin);                                    // tarsus
  q.oval(L.heel[0], L.heel[1], 5.5, 5.5, skin, INK, 1.4);
  q.at(foot[0], foot[1], 0, () => {                                                             // toes: three forward, one back
    for (const [x, y] of [[-46, 6], [-38, 8], [-28, 7]]) q.band(0, 0, x, y, 4.6, skin);
    q.band(0, 0, 18, 6, 4.2, skin);
    q.hatch(-34, 3, 3, 3, 6, 1, INK, 0.7, 0.8);
  });
}

function neckOutline(P, sw) {
  // a tapered tube through the chain, with an optional bulge (the swallowed fish) at param sw (0 head … 1 base)
  const N = 30, Q = [[2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]], ...P, [2 * P[3][0] - P[2][0], 2 * P[3][1] - P[2][1]]];
  const S = [];
  for (let i = 0; i <= N; i++) {          // Catmull-Rom through the joints: the S reads as a curve and keeps its kink
    const seg = Math.min(2.9999, (i / N) * 3), j = Math.floor(seg), f = seg - j, [a, b, c, d] = [Q[j], Q[j + 1], Q[j + 2], Q[j + 3]];
    const h = (k) => 0.5 * (2 * b[k] + (-a[k] + c[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * f * f * f);
    S.push([h(0), h(1)]);
  }
  const left = [], right = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, a = S[Math.max(0, i - 1)], b = S[Math.min(N, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    let w = lerp(17, 10, u);
    if (sw >= 0) w += 7 * Math.exp(-(((1 - u) - sw) ** 2) / 0.006);
    left.push([S[i][0] - (dy / l) * w, S[i][1] + (dx / l) * w]); right.push([S[i][0] + (dy / l) * w, S[i][1] - (dx / l) * w]);
  }
  return { S, left, right };
}

function fishDraw(q, wiggle) {
  q.seed('fish');
  q.at(0, 0, 0, () => {
    q.at(26, 0, wiggle, () => q.shape([0, 0, 18, -11, 14, 0, 18, 11], 'carmine', INK, 1.3));
    q.shape([-30, 0, [-22, -11, 10, -12, 28, 0], [10, 11, -22, 10, -30, 0]], 'zinc', INK, 1.7);
    q.shape([-22, 3, [-6, 9, 12, 8, 24, 2], [10, 5, -8, 6, -22, 3]], 'chalk', null);
    q.shape([-4, -9, 4, -16, 10, -9], 'carmine', INK, 1.1);
    q.line([-18, -4, [-4, -8, 10, -7, 20, -3]], IVORY, 1.2);
    q.dot(-20, -2, 2.2, 2.2, INK); q.dot(-20.6, -2.6, 0.7, 0.7, IVORY);
    q.hatch(-8, -2, 4, 5, 5, -1, INK, 0.5, 0.7);
  });
}

function heron(q, p, t) {
  const { pitch, b } = p;
  // far leg first, behind everything
  q.seed('heron-far-leg'); legDraw(q, p.hipFar, p.far, FOOT.far, true);

  // the body
  q.seed('heron-body');
  q.at(p.hip[0], p.hip[1], pitch, () => {
    q.at(0, 0, 0, () => {
      q.shape([-70, -80, [-96, -52, -78, -8, -36, 4], [10, 14, 62, 10, 96, 0], [116, -4, 130, 4, 136, 12], [120, -12, 110, -24, 96, -40], [70, -64, 20, -84, -40, -96], -58, -98], 'zinc', INK, 2.4, 0.8);
      q.shape([-70, -30, [-60, -2, -20, 6, 30, 8], [70, 6, 100, 2, 120, 2], [90, -12, 40, -12, -20, -14]], 'smoke', null);
      q.hatch(-30, -6, 6, 10, 5, 4, INK, 0.5, 0.8);
      q.hatch(36, -6, 5, 9, 5, 4, INK, 0.45, 0.8);
      q.mark('tail', 132, 10);
    }, 1, 1 + b * 0.012);
  });

  // the neck
  q.seed('heron-neck');
  const P = [p.shoulder, p.p1, p.p2, p.p3];
  const { S, left, right } = neckOutline(P, p.swallow);
  const path = [left[0][0], left[0][1]]; for (let i = 1; i < left.length; i++) path.push(left[i][0], left[i][1]);
  for (let i = right.length - 1; i >= 0; i--) path.push(right[i][0], right[i][1]);
  q.shape(path, 'chalk', INK, 2.2, 0.5);
  // the black streaks down the front of the neck (front = the side toward the bill)
  for (let i = 3; i < S.length - 3; i += 2) {
    const a = left[i], c = right[i], fr = a[0] < c[0] ? a : c, ce = S[i];
    const m = [lerp(fr[0], ce[0], 0.35), lerp(fr[1], ce[1], 0.35)];
    q.line([m[0], m[1], m[0] + (ce[0] - fr[0]) * 0.18, m[1] + 6], INK, 2.1, 0.9, 0.3);
  }
  // a gold collar band at the base: the bestiary's ornament on a real bird
  q.band(left[1][0], left[1][1], right[1][0], right[1][1], 6, 'brass');

  // the chest plumes, hanging from the base of the neck and lagging the body
  q.seed('heron-chest');
  q.at(p.shoulder[0] - 6, p.shoulder[1] + 22, pitch * 0.4 + p.chest, () => {
    for (let i = 0; i < 5; i++) { const x = -8 + i * 5; q.shape([x, 0, [x - 8, 30, x - 6, 58, x - 10 + i, 78 - i * 4], [x - 2, 56, x + 2, 28, x + 6, 0]], i % 2 ? 'chalk' : 'shell', INK, 1.2, 0.5); }
  });

  // the head
  q.seed('heron-head');
  q.at(p.p3[0], p.p3[1], p.head, () => {
    // crest plumes trail from the nape and lag the head
    q.at(14, -9, p.crest - 0.08, () => {
      q.line([0, 0, [26, -6, 52, -2, 78, 10]], INK, 3.4, 1, 0.3);
      q.line([0, 3, [24, 0, 44, 6, 64, 18]], INK, 2.6, 1, 0.3);
      q.mark('crest', 78, 10);
    });
    q.oval(-4, -3, 25, 16, 'chalk', INK, 2.2);
    q.shape([-24, -10, [-10, -20, 8, -18, 20, -10], [10, -8, -6, -8, -20, -4]], 'sable', INK, 1.4);       // the black eye-stripe
    // the bill: upper mandible fixed, lower on the gape
    q.at(-24, 3, -p.gape * 0.28, () => {
      q.shape([0, 0, -88, 4, -96, 6, -84, 8, 2, 7], 'saffron', INK, 1.7);
      if (p.fish) q.at(-70, 6, 1.35 + p.wiggle * 0.2, () => fishDraw(q, p.wiggle));
    });
    q.shape([-22, -6, [-60, -4, -90, -1, -104, 4], [-80, 4, -46, 4, -22, 4]], 'saffron', INK, 1.9);
    q.line([-30, -3, -66, -1], IVORY, 1.3);
    q.line([-34, 0, -46, 0.5], INK, 1);
    q.mark('bill', -104, 4);
    // the eye with its lid (the lid is always drawn: its height is the blink)
    q.oval(-12, -5, 5.2, 5.2, 'ochre', INK, 1.5);
    q.dot(-12.6, -5, 2.4, 2.6, INK);
    q.dot(-14, -6.8, 1, 1, IVORY);
    q.shape([-18, -5 - 5.6, -6, -5 - 5.6, -6, -5 - 5.6 + 11.2 * p.blink, -18, -5 - 5.6 + 11.2 * p.blink], 'chalk', null);
    if (p.blink > 0.05) q.line([-18, -5 - 5.6 + 11.2 * p.blink, -6, -5 - 5.6 + 11.2 * p.blink], INK, 1.2);
    else q.line([-18, -12, -6, -12], INK, 0.01, 0);
  });
  q.mark('head', p.p3[0], p.p3[1]);

  // the folded wing over the body (mantles when the strike lands)
  q.seed('heron-wing');
  const wb = add(p.hip, rot([-36, -84], pitch));
  q.at(wb[0], wb[1], pitch - p.wing * 0.42, () => {
    q.shape([0, 0, [40, -14, 110, 6, 166, 52], [130, 52, 70, 40, 14, 26]], 'zinc', INK, 2.2, 0.7);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r; i++) {             // rows of covert feathers, scalloped
      const x = 14 + i * 16 + r * 10, y = 4 + r * 9 + i * 2.6;
      q.shape([x, y, [x + 6, y + 9, x + 14, y + 8, x + 16, y], [x + 8, y + 2, x + 4, y + 1, x, y]], r === 1 ? 'cobalt' : 'smoke', INK, 1, 0.3);
    }
    q.shape([92, 28, [120, 30, 150, 44, 176, 66], [150, 62, 118, 52, 88, 42]], 'inkblue', INK, 1.8);      // primaries
    q.line([100, 38, [126, 42, 150, 52, 168, 62]], IVORY, 1.2, 0.8);
    q.line([2, 2, [40, -10, 100, 8, 150, 44]], 'brass', 2.6);                                           // the gold leading edge
    q.mark('wingtip', 176, 66);
  });

  // near leg last, in front
  q.seed('heron-near-leg'); legDraw(q, p.hipNear, p.near, FOOT.near, false);
  q.at(p.hipNear[0], p.hipNear[1], pitch, () => q.shape([-14, -10, [-18, 10, -6, 22, 4, 20], [12, 12, 14, -4, 8, -14]], 'zinc', INK, 1.6));   // thigh feathers
  q.mark('hip', p.hip[0], p.hip[1]);
  q.mark('shoulder', p.shoulder[0], p.shoulder[1]);
  q.mark('footL', FOOT.near[0], FOOT.near[1]);
  q.mark('footR', FOOT.far[0], FOOT.far[1]);
}

export const actor = {
  place: { x: 1540, y: 776, s: 1.12 },
  pose, draw: heron, length: 300, root: 'hip',
  points: ['hip', 'shoulder', 'head', 'bill', 'crest', 'footL', 'footR', 'wingtip'],
  // joint ranges: the neck folds only as far as a heron's does; heels bend back, within reach
  lim: { crouch: [-8, 45], pitch: [-0.7, 0.2], n1: [-2.05, 0.5], n2: [-0.5, 1.6], n3: [-1.65, 0.2], hd: [-1.0, 1.0], gape: [0, 0.9], wing: [0, 0.8], kneeNear: [8, 120], kneeFar: [8, 120], heelBack: [1, 1] },
  planted: [{ point: 'footL', t0: WAKE, t1: 24 }, { point: 'footR', t0: WAKE, t1: 24 }],
  beats: [
    { name: 'strike', t0: 15.2, t1: 17.9, point: 'bill', big: true, parts: ['hip', 'shoulder', 'head', 'bill'] },
    { name: 'toss', t0: 18.0, t1: 19.4, point: 'bill', big: true, parts: ['head', 'bill', 'crest'] },
  ],
  rest: [{ t0: 13.0, t1: 15.15 }, { t0: 19.9, t1: 23.9 }],
  chains: [['head', 'crest', 'bill']],
  impacts: [CONTACT],
  cast: [{ label: 'rest', t: 13.2 }, { label: 'coiled (anticipation)', t: 16.2 }, { label: 'strike (contact)', t: 16.52 }, { label: 'mantle (recovery)', t: 16.9 }, { label: 'toss', t: 18.62 }],
  castScale: 1.45,
};

// ---------------- the page ----------------
const TITLE = 'Of the Heron';
const BODY_A = ['She stands upon one thought', 'until the water forgets her,'];
const BODY_B = ['and the fish forget her, and the reeds forget her;', 'then she is quicker than her own shadow.', 'Whoso would learn patience, let him watch her long;', 'whoso would learn its end, let him watch her once.'];
let SPLASH = null;
const ARCH = { x: 1376, y: 938, w: 760, h: 830 };
const REEDS = [[968, 940, 300, -0.05], [1010, 944, 250, 0.04], [1062, 936, 200, -0.02], [1700, 944, 240, 0.05], [1748, 940, 310, -0.04], [1790, 946, 210, 0.06]];

export const folio = new Folio({
  title: TITLE,
  alt: 'a grey heron at a ford under a pale moon strikes a fish from the water',
  duration: 24, fps: 30, paper: '#fbf0d8',
  pigments: { moon: ['#f2d79c', '#d6ad6b', '#fff3d2'] },
  textBox: [100, 140, 880, 960],
  layers: [
    { id: 'frame', ink: [0.3, 2.0], still: true, lines: [0, 0.8], fills: [0.25, 1], draw: (q) => F.frame(q, { jewel: 'lapis' }) },
    { id: 'vines', ink: [0.9, 4.6], still: true, draw: (q) => {
      const o = { seed: 'v', flowers: ['iris', 'bell'], flowerEvery: 360, leafEvery: 58, amp: 7, wave: 116, leafSize: 0.55 };
      // all four sides at once, so the border grows round the page together
      F.vine(q, [[108, 82], [1812, 82]], { ...o, seed: 'top' });
      F.vine(q, [[1840, 108], [1840, 976]], { ...o, seed: 'right', flowers: ['bell'] });
      F.vine(q, [[1812, 1000], [108, 1000]], { ...o, seed: 'bottom' });
      F.vine(q, [[80, 976], [80, 108]], { ...o, seed: 'left', flowers: ['bell'] });
      for (const [x, y] of [[82, 82], [1838, 82], [1838, 998], [82, 998]]) F.iris(q, x, y + 14, 0.95, 0);
    } },
    { id: 'initial', ink: [2.2, 5.0], still: true, nib: true, lines: [0, 0.6], fills: [0.4, 1], draw: (q) => F.initial(q, { x: 236, y: 300, size: 236, letter: 'H', ring: 'carmine', ground: 'lapis', seed: 'h' }) },
    { id: 'rubric', ink: [5.0, 6.6], still: true, nib: true, one: true, draw: (q) => {
      F.rubric(q, TITLE, 384, 248, { size: 70 });
      F.subtitle(q, 'who keeps the ford at evening', 386, 300, { size: 31 });
    } },
    { id: 'ruling', ink: [4.4, 5.4], still: true, draw: (q) => { F.ruling(q, 384, 372, 470, 2, 46); F.ruling(q, 122, 486, 732, 4, 52); } },
    { id: 'words', ink: [6.6, 10.6], still: true, nib: true, one: true, draw: (q) => {
      F.lines(q, BODY_A, 384, 372, { size: 30, lead: 46, width: 470, marks: [0] });
      F.lines(q, BODY_B, 122, 486, { size: 30, lead: 52, width: 732, marks: [2] });
    } },
    { id: 'studies', ink: [9.4, 11.6], still: true, draw: (q) => {
      // three marginal studies under the words, each labelled: the feather, the fish, the flag iris
      q.at(250, 812, -0.5, () => {
        q.shape([0, 0, [-10, -50, -8, -100, 0, -140], [10, -100, 12, -50, 0, 0]], 'zinc', INK, 1.8);
        q.shape([0, -30, [5, -70, 6, -105, 0, -140], [-2, -100, -2, -60, 0, -30]], 'smoke', null);
        q.line([0, 10, 0, -138], 'flax', 1.6);
        for (let i = 0; i < 7; i++) q.line([0, -24 - i * 16, -8, -16 - i * 16], INK, 0.9, 0.6);
      });
      q.at(486, 790, 0.12, () => fishDraw(q, 0.15), 1.5, 1.5);
      F.iris(q, 710, 800, 1.5, 0);
      q.line([710, 808, [712, 840, 706, 870, 710, 900]], 'alga', 2.6);
      F.leaf(q, 708, 868, -0.7, 0.8); F.leaf(q, 712, 880, 0.8, 0.7);
      for (const [x, s] of [[250, 'a feather'], [486, 'the fish'], [710, 'the flag iris']]) q.text(s, x, 948, { font: `italic 500 25px ${FONT}`, align: 'center', color: FAR });
    } },
    { id: 'arch', ink: [3.2, 6.6], still: true, draw: (q) => {
      F.disk(q, 1392, 430, 214, { fill: 'moon', seed: 'moon' });
      F.arch(q, { ...ARCH, kind: 'pointed' });
    } },
    { id: 'bank', ink: [6.0, 8.4], still: true, draw: (q) => {
      F.hills(q, 1010, 1745, 690, { height: 46, seed: 'bank' });
      F.spire(q, 1150, 690, 0.62, { seed: 'chapel' });
      F.water(q, 1000, 1752, 700, 932, { seed: 'ford', glow: [1392, 300] });
      F.slabs(q, 1440, 1670, 780, { seed: 'stone', depth: 30, fills: ['iron', 'chalk', 'flax'] });
    } },
    { id: 'reeds', ink: [7.2, 9.8], draw: (q, t) => {
      REEDS.forEach(([x, y, h, lean], i) => {
        const sway = Number.isFinite(t) ? Math.sin(t * 1.1 + i * 1.9) * 0.025 + Math.sin(t * 2.7 + i) * 0.008 : 0;
        q.seed('reed' + i);
        for (let j = 0; j < 4; j++) F.reed(q, x + (j - 1.5) * 9, y, h * (1 - j * 0.12), lean + (j - 1.5) * 0.07 + sway * (1 + j * 0.2), { width: 13, fill: j % 2 ? 'alga' : 'moss' });
        F.cattail(q, x + 16, y, h * 0.92, lean + 0.05 + sway * 1.2);
        if (i % 2 === 0) F.iris(q, x - 10 + (lean + sway) * h * 0.55, y - h * 0.58, 1.05, (lean + sway) * 0.8);
      });
    } },
    actorLayer(actor, [8.6, WAKE]),
    { id: 'stars', ink: [10.2, 11.8], draw: (q, t) => {
      const T = Number.isFinite(t) ? t : 0;
      [[1110, 250, 0.75], [1665, 205, 0.6], [1720, 470, 0.45], [1060, 520, 0.42], [1250, 160, 0.38], [1580, 600, 0.35], [890, 150, 0.4]].forEach(([x, y, s], i) => F.star(q, x, y, s, 'ochre', T, i));
    } },
    { id: 'splash', ink: null, draw: (q, t, f) => {
      // the strike's ink burst and rings — by the clock of the contact, never by the pose: they start where the bill
      // met the water and live on their own time
      const tip = (SPLASH ||= marksAt(f, CONTACT).bill);
      F.burst(q, tip[0], tip[1], -Math.PI / 2 - 0.35, (t - CONTACT) / 0.7, { count: 15, reach: 135, seed: 'strike' });
      F.ripple(q, tip[0] + 6, tip[1] + 4, (t - CONTACT) / 3.2, { rx: 190, ry: 26, rings: 3 });
      F.burst(q, tip[0] + 10, tip[1] - 4, -Math.PI / 2 + 0.2, (t - 16.95) / 0.6, { count: 8, reach: 80, seed: 'lift', spread: 0.8 });
    } },
  ],
  actor,
});
