// anime-scenery-render · props.js — a small kit of things built from primitives, at real sizes. Examples of the level
// of detail a painted background wants (big readable shapes, a few worn irregularities), not a menu: a topic's own
// things are written the same way in its scenes.js. Every function takes the Stage first and works in its frame.
import { rng, hash, DEG, lerp } from './core.js';

// a flight of stone steps up a slope: along -z of the frame from z0 to z1 at x, each stone placed where the ground's
// profile(z) has risen by one riser — so the flight bends with the hill (steeper where it is steeper)
export function steps(S, { x = 0, z0 = 0, z1 = -30, profile, width = 2.4, rise = .19, paint = 'stoneStep', seed = 1, wear = 1, minRun = .26 } = {}) {
  const r = rng(hash(S.seed, 11, seed)), pts = [];
  let y = profile(z0), zPrev = z0;
  for (let z = z0; z >= z1; z -= .01) {
    if (profile(z) >= y + rise && zPrev - z >= minRun) { pts.push([zPrev, z, y + rise]); y += rise; zPrev = z; }
  }
  for (const [za, zb, top] of pts) {
    const run = za - zb, j = wear * .012;
    S.box({ size: [width + r.range(-.06, .06) * wear, rise + .6, run + .03], at: [x + r.range(-j, j), top - (rise + .6) / 2 + r.range(-j, j), (za + zb) / 2],
            rot: [r.range(-.6, .6) * wear, r.range(-.8, .8) * wear, r.range(-.8, .8) * wear], paint, name: 'step' });
  }
  return { n: pts.length, top: y, line: z => { for (const [za, zb, t] of pts) if (z <= za && z >= zb) return t; return z > z0 ? profile(z0) : y; } };
}

// a retaining wall of stone blocks along a line from a to b (ground points), top `height` above the line;
// or along a profile: { x, z0, z1, profile } (blocks follow the slope)
export function wallAlong(S, { a, b, x, z0, z1, profile, height = .45, thick = .45, block = 1.1, paint = 'stone', seed = 2, below = 1.2 } = {}) {
  if (profile) {
    const pts = []; for (let z = z0; z >= z1 - 1e-6; z -= block * .7) pts.push([x, profile(z), z]);
    pts.forEach((p, i) => { if (i) wallAlong(S, { a: pts[i - 1], b: p, height, thick, block: 99, paint, seed: seed * 101 + i, below }); });
    return;
  }
  const r = rng(hash(S.seed, 13, seed));
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(L / block));
  const yaw = Math.atan2(-(b[0] - a[0]), -(b[2] - a[2])) / DEG, pitch = Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2])) / DEG;
  for (let i = 0; i < n; i++) {
    const u = (i + .5) / n, x = lerp(a[0], b[0], u), y = lerp(a[1], b[1], u), z = lerp(a[2], b[2], u);
    const hh = height + below + r.range(-.04, .04);
    S.box({ size: [thick + r.range(-.03, .03), hh, L / n - .025], at: [x, y + height - hh / 2 + r.range(-.02, .02), z],
            rot: [pitch + r.range(-.7, .7), yaw + r.range(-1, 1), r.range(-1.2, 1.2)], paint, name: 'wall' });
  }
}

// a torii: two pillars with black feet, the nuki tie-beam, the gakuzuka strut, the kasagi lintel with lifted ends
export function torii(S, { at = [0, 0, 0], rotY = 0, span = 3.2, height = 4.8, r = .19, paint = 'vermilion', top = 'roofGrey' } = {}) {
  S.push(at, rotY);
  for (const sx of [-1, 1]) {
    S.cyl({ r: r * 1.04, r2: r * .94, h: height - .35, at: [sx * span / 2, (height - .35) / 2, 0], rot: [0, 0, -sx * 1.5], paint, name: 'torii' });
    S.cyl({ r: r * 1.22, h: .55, at: [sx * span / 2, .27, 0], paint: 'black' });
  }
  S.box({ size: [span + 1.3, .24, .22], at: [0, height - 1.25, 0], paint });                       // nuki
  S.box({ size: [.24, .62, .2], at: [0, height - .82, 0], paint });                                 // gakuzuka
  S.box({ size: [span + 1.6, .26, .34], at: [0, height - .42, 0], paint });                         // shimaki
  // kasagi: a lintel whose ends lift
  S.extrude({ shape: [[-(span / 2 + 1.25), .06], [-(span / 2 + .7), -.05], [span / 2 + .7, -.05], [span / 2 + 1.25, .06], [span / 2 + 1.32, .3], [-(span / 2 + 1.32), .3]],
              depth: .46, at: [0, height - .25, 0], paint: top, name: 'kasagi' });
  S.pop();
}

// a stone lantern (tōrō): base, post, fire box, roof, jewel
export function lantern(S, { at = [0, 0, 0], rotY = 0, size = 1, paint = 'stone' } = {}) {
  const k = size; S.push(at, rotY);
  S.box({ size: [.6 * k, .22 * k, .6 * k], at: [0, .11 * k, 0], paint });
  S.cyl({ r: .13 * k, h: .7 * k, at: [0, .57 * k, 0], paint, seg: 8 });
  S.box({ size: [.5 * k, .12 * k, .5 * k], at: [0, .98 * k, 0], paint });
  S.box({ size: [.36 * k, .34 * k, .36 * k], at: [0, 1.21 * k, 0], paint });
  S.cyl({ r: .52 * k, r2: .08 * k, h: .32 * k, at: [0, 1.54 * k, 0], paint, seg: 6 });
  S.cyl({ r: .09 * k, r2: .02 * k, h: .16 * k, at: [0, 1.78 * k, 0], paint, seg: 8 });
  S.pop();
}

// a wooden utility pole with a cross-arm; returns the world points where wires hang (for S.wire)
export function pole(S, { at = [0, 0, 0], rotY = 0, height = 9, paint = 'woodGrey', arm = 1.6 } = {}) {
  S.push(at, rotY);
  S.cyl({ r: .13, r2: .11, h: height, at: [0, height / 2, 0], paint, seg: 10, name: 'pole' });
  S.box({ size: [arm, .1, .1], at: [0, height - .5, 0], paint });
  for (const x of [-arm * .4, 0, arm * .4]) S.cyl({ r: .04, h: .14, at: [x, height - .38, 0], paint: 'paintWhite', seg: 6 });
  S.box({ size: [.32, .45, .3], at: [0, height - 1.6, .16], paint: 'metal' });          // transformer box
  const pts = [-arm * .4, 0, arm * .4].map(x => {
    const v = { x, y: height - .3, z: 0 }, m = S.frame.elements;
    return [m[0] * v.x + m[4] * v.y + m[8] * v.z + m[12], m[1] * v.x + m[5] * v.y + m[9] * v.z + m[13], m[2] * v.x + m[6] * v.y + m[10] * v.z + m[14]];
  });
  S.pop();
  return pts;
}

// a roadside guardrail: posts and a W-beam, along a polyline of ground points
export function guardrail(S, { pts, every = 2, paint = 'paintWhite', post = 'metal', height = .75 } = {}) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const yaw = Math.atan2(-(b[0] - a[0]), -(b[2] - a[2])) / DEG, pitch = Math.atan2(b[1] - a[1], L) / DEG;
    const n = Math.max(1, Math.round(L / every));
    for (let k = 0; k < n; k++) { const u = k / n; S.cyl({ r: .055, h: height + .3, at: [lerp(a[0], b[0], u), lerp(a[1], b[1], u) + (height - .3) / 2, lerp(a[2], b[2], u)], paint: post, seg: 8 }); }
    S.box({ size: [.06, .3, Math.hypot(L, b[1] - a[1]) + .02], at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + height - .1, (a[2] + b[2]) / 2], rot: [pitch, yaw, 0], paint, name: 'rail' });
  }
}

// a road: an asphalt ribbon along a centre line [[x, z], …] laid on height(x, z), with painted edge lines and a dashed
// centre line standing 1 cm proud (never in the same plane), and a kerb skirt so its edges have thickness
export function road(S, { pts, width = 5.5, height, paint = 'asphalt', line = 'paintWhite', dash = [3, 5], step = .5, lift = .03, _part = false } = {}) {
  // resample the centre line every `step` metres
  const P = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / step));
    for (let k = 0; k < n; k++) P.push([lerp(ax, bx, k / n), lerp(az, bz, k / n)]);
  }
  P.push(pts[pts.length - 1]);
  const side = i => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; };
  const ribbon = (o0, o1, up, skirt = 0) => {
    const pos = [], idx = [];
    P.forEach(([x, z], i) => {
      const [sx, sz] = side(i);
      for (const o of [o0, o1]) { const px = x + sx * o, pz = z + sz * o; pos.push(px, height(px, pz) + up, pz); }
      if (skirt) for (const o of [o0, o1]) { const px = x + sx * o, pz = z + sz * o; pos.push(px, height(px, pz) + up - skirt, pz); }
    });
    const k = skirt ? 4 : 2;
    for (let i = 0; i < P.length - 1; i++) {
      const a = i * k, b = (i + 1) * k;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
      if (skirt) idx.push(a + 2, b + 2, a, a, b + 2, b, a + 1, b + 1, a + 3, a + 3, b + 1, b + 3);
    }
    const g = new S.THREE.BufferGeometry(); g.setAttribute('position', new S.THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    return g;
  };
  if (_part) { S.mesh(ribbon(-width / 2, width / 2, lift), { paint, name: 'line', block: false, shadow: false }); return; }
  S.mesh(ribbon(-width / 2, width / 2, lift, .35), { paint, name: 'road', block: false });
  if (!line) return;
  for (const o of [-width / 2 + .3, width / 2 - .3]) S.mesh(ribbon(o - .07, o + .07, lift + .012), { paint: line, name: 'line', block: false, shadow: false });
  // the centre dashes: short ribbons over runs of the line
  if (!dash) return;
  const per = dash[0] + dash[1], keep = P.map((_, i) => (i * step) % per < dash[0]);
  for (let i = 0; i < P.length - 1;) {
    if (!keep[i]) { i++; continue; }
    let j = i; while (j < P.length - 1 && keep[j]) j++;
    const sub = P.slice(i, j + 1); if (sub.length > 1) road(S, { pts: sub, width: .14, height, paint: line, lift: lift + .012, step, _part: true });
    i = j + 1;
  }
}

// a bus-stop sign: a round plate on a post, with a timetable box
export function busStopSign(S, { at = [0, 0, 0], rotY = 0, plate = 'signBlue', post = 'paintWhite' } = {}) {
  S.push(at, rotY);
  S.cyl({ r: .045, h: 2.5, at: [0, 1.25, 0], paint: post, seg: 10 });
  S.cyl({ r: .32, h: .04, at: [0, 2.45, 0], rot: [90, 0, 0], paint: plate, seg: 24, name: 'sign' });
  S.cyl({ r: .25, h: .045, at: [0, 2.45, 0], rot: [90, 0, 0], paint: 'paintWhite', seg: 24 });
  S.box({ size: [.42, .55, .06], at: [0, 1.45, .05], paint: 'paintWhite' });
  S.box({ size: [.34, .4, .02], at: [0, 1.45, .085], paint: 'concrete' });
  S.cyl({ r: .28, h: .12, at: [0, .06, 0], paint: 'concrete', seg: 12 });
  S.pop();
}

// a small roadside shelter: three plank walls, a lean-to tin roof, a bench
export function shelter(S, { at = [0, 0, 0], rotY = 0, w = 2.6, d = 1.4, h = 2.2, wall = 'woodGrey', roof = 'roofRed' } = {}) {
  S.push(at, rotY);
  S.box({ size: [w, .12, d], at: [0, .06, 0], paint: 'concrete' });
  S.box({ size: [w, h, .07], at: [0, h / 2, -d / 2 + .035], paint: wall, name: 'shelter' });
  for (const sx of [-1, 1]) S.box({ size: [.07, h * .92, d], at: [sx * (w / 2 - .035), h * .46, 0], paint: wall });
  S.box({ size: [w + .5, .06, d + .6], at: [0, h + .1, .1], rot: [-8, 0, 0], paint: roof, name: 'roof' });
  for (let i = 0; i < 9; i++) S.box({ size: [.03, .03, d + .62], at: [-w / 2 - .2 + i * (w + .4) / 8, h + .145, .1], rot: [-8, 0, 0], paint: roof });   // corrugation ribs
  S.box({ size: [w * .8, .06, .38], at: [0, .45, -d / 2 + .3], paint: 'wood' });
  for (const sx of [-1, 1]) S.box({ size: [.06, .4, .3], at: [sx * w * .36, .22, -d / 2 + .3], paint: 'wood' });
  S.pop();
}

// a vending machine: a cabinet, a lit display window of rows of cans, a coin panel
export function vendingMachine(S, { at = [0, 0, 0], rotY = 0, body = 'paintWhite', face = 'signRed' } = {}) {
  S.push(at, rotY);
  S.box({ size: [1, 1.83, .75], at: [0, .915, 0], paint: body, name: 'vending' });
  S.box({ size: [.9, .9, .03], at: [0, 1.32, .38], paint: face });
  S.box({ size: [.8, .62, .02], at: [0, 1.38, .4], paint: 'glass' });
  for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) S.cyl({ r: .035, h: .12, at: [-.3 + c * .12, 1.16 + r * .2, .39], paint: ['signBlue', 'signYellow', 'signRed', 'paintWhite'][(r * 6 + c) % 4], seg: 8 });
  S.box({ size: [.18, .3, .03], at: [.3, .72, .39], paint: 'metal' });
  S.box({ size: [.6, .16, .05], at: [-.1, .25, .38], paint: 'black' });
  S.pop();
}
