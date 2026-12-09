// flash-step-arena · gait.js — planted feet for live bodies. A foot on the ground stays at its world position until it
// steps; the body turns and moves over it. A foot steps (a short arc) when it is too far from where the pose wants it,
// and never while the other foot is in the air — so walking, turning on the spot and shuffling into a new stance are all
// stepped, and nothing slides. The game hands the result to the rig as root-local ankle targets.
//
//   const F = feet({ swing: .16, lift: .12, reach: .2 });
//   F.plant(root, yaw, homeL, homeR)                 both feet down where the pose says (after a blink, a landing)
//   F.release()                                        both feet follow the pose (dashing, in the air)
//   const L = F.update(t, root, yaw, vel, homeL, homeR)  → { lfx, lfy, lfz, rfx, rfy, rfz } root-local, or null if released
//   F.slip                                             the largest planted-foot drift in the last update (metres) — 0
//   maxOff (option, metres): a planted foot this far from its home makes the swinging foot hurry and steps next
//
// home = [x, z] root-local (the pose's lfx/lfz, rfx/rfz). vel = [vx, vz] m/s of the root (the step leads by it).
import { clamp } from './core.js';

const toWorld = (root, yaw, l) => { const c = Math.cos(yaw), s = Math.sin(yaw); return [root[0] - l[0] * c + l[1] * s, root[2] + l[0] * s + l[1] * c]; };
const toLocal = (root, yaw, w) => { const c = Math.cos(yaw), s = Math.sin(yaw), dx = w[0] - root[0], dz = w[1] - root[2]; return [-dx * c + dz * s, dx * s + dz * c]; };

export function feet(o = {}) {
  // poses give feet in body units; the rig multiplies them by the body's scale, so the gait works in metres (× sc)
  const swingT = o.swing ?? .16, lift = o.lift ?? .12, reach = o.reach ?? .2, sc = o.scale ?? 1;
  const toW = (root, yaw, h) => toWorld(root, yaw, [h[0] * sc, h[1] * sc]);
  const F = { L: { w: null, sw: null }, R: { w: null, sw: null }, free: true, slip: 0, steps: 0 };
  F.plant = (root, yaw, hL, hR) => { F.L = { w: toW(root, yaw, hL), sw: null }; F.R = { w: toW(root, yaw, hR), sw: null }; F.free = false; };
  F.release = () => { F.free = true; };
  F.update = (t, root, yaw, vel, hL, hR, opt = {}) => {
    if (F.free) { F.last = t; return null; }
    const dt = Math.max(0, t - (F.last ?? t)); F.last = t;
    const sp = Math.hypot(vel[0], vel[1]), lead = swingT * .9, thr = opt.reach ?? (sp > .3 ? clamp(sp * swingT * .9, .12, .6) : reach);
    const st = opt.swing ?? swingT, maxOff = opt.maxOff ?? o.maxOff ?? .22;
    const want = h => { const w = toW(root, yaw, h); return [w[0] + vel[0] * lead, w[1] + vel[1] * lead]; };
    const offOf = (A, h) => { const w = toW(root, yaw, h); return Math.hypot(w[0] - A.w[0], w[1] - A.w[1]); };
    // a planted foot left too far behind (the body turned or moved faster than the steps): the swinging foot hurries
    // down and this one goes next — feet never stretch past the leg and never slide
    const hurry = (A, B, h) => { if (!A.sw && B.sw && offOf(A, h) > maxOff) B.sw.rate = Math.max(B.sw.rate, 2.5); };
    hurry(F.L, F.R, hL); hurry(F.R, F.L, hR);
    for (const A of [F.L, F.R]) if (A.sw) { A.sw.u = Math.min(1, A.sw.u + dt / st * A.sw.rate); }
    const tryStep = (A, B, h) => {
      if (A.sw || B.sw) return;
      const W = want(h), d = Math.hypot(W[0] - A.w[0], W[1] - A.w[1]);
      if (d > thr || offOf(A, h) > maxOff * .8) { A.sw = { from: A.w, to: W, t0: t, d, u: 0, rate: offOf(A, h) > maxOff ? 1.6 : 1 }; F.steps++; }
    };
    // land feet whose swing is done before choosing the next step
    for (const A of [F.L, F.R]) if (A.sw && A.sw.u >= 1) { A.w = A.sw.to; A.sw = null; }
    // the foot that is further from where it should be goes first
    const dL = offOf(F.L, hL), dR = offOf(F.R, hR);
    if (dL >= dR) { tryStep(F.L, F.R, hL); tryStep(F.R, F.L, hR); } else { tryStep(F.R, F.L, hR); tryStep(F.L, F.R, hL); }
    const out = {};
    for (const [k, A, h] of [['l', F.L, hL], ['r', F.R, hR]]) {
      let w = A.w, y = 0;
      if (A.sw) {
        A.sw.to = want(h);                                   // the swinging foot keeps aiming where it should land
        const u = A.sw.u, e = u * u * (3 - 2 * u);
        w = [A.sw.from[0] + (A.sw.to[0] - A.sw.from[0]) * e, A.sw.from[1] + (A.sw.to[1] - A.sw.from[1]) * e];
        y = Math.sin(Math.PI * u) * lift * clamp(A.sw.d / .25, .35, 1);
      }
      const l = toLocal(root, yaw, w);
      out[k + 'fx'] = l[0] / sc; out[k + 'fz'] = l[1] / sc; out[k + 'fy'] = y;
    }
    F.slip = 0;      // planted feet never move in the world by construction; check.mjs measures it from the rig instead
    F.airborne = !!(F.L.sw || F.R.sw);
    return out;
  };
  F.world = () => [F.L.w, F.R.w];
  return F;
}
export { toWorld, toLocal };
