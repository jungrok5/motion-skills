// flash-step-arena · engine.js — the game: one hero, three powers, waves of foes in a lit arena.
//
//   import { createGame } from '../../lib/engine.js';
//   createGame(DESIGN, { root: document.body })      DESIGN = the topic's design (see templates/design.js)
//
// Controls (the source game's grammar): tap / click / quick swipe = the dash cut toward that point · hold (≥ 0.28 s) =
// charge (seals, aura, aim) and release = the charged power · the ult button or Space when the gauge is full = the
// ultimate · R = restart. On a phone the same with a finger.
//
// Frames: a fixed 1/60 s logic step; the picture is four layers — base (2D: bodies, shadows, decals, debris), refl (2D:
// the same bodies mirrored under the floor for the wet reflection), emit (2D: light) and the fluid — composed by gpu.js.
// Everything random comes from one seeded rng and the game clock, so ?demo=1&seed=N plays the same game every time
// (check.mjs proves it) and ?render=1 renders it frame by frame to an MP4 (render.mjs).
import { clamp, lerp, v3, rgba, mix, hash, TAU, rng, sn } from './core.js';
import { view } from './cam.js';
import { fighterLive, drawFighter, POSE0, POSES, run as runCycle, limitsOf, rigOf } from './fighter.js';
import { drawPuppet, PUPPET } from './puppet.js';
import { feet } from './gait.js';
import { createGPU } from './gpu.js';
import { glowLine, ribbon, bladeSweep, arc, glow, groundRing, glyph, focusLines, shadow, decal, drawSplinter, debrisAt } from './fx.js';
import { audioOn, sfx as sfx0, humSet as hum0, renderAudio } from './audio.js';

const DT = 1 / 60;
// poses every game needs beyond fighter.js POSES (forward grip). A design overrides any of them in hero.poses / foe poses.
export const GAME_POSES = {
  idle: { py: .92, lean: .1, lfx: -.15, lfz: .12, rfx: .16, rfz: -.1, lft: -.1, rft: .45, gx: .3, gy: .86, gz: .12, by: .5, bp: -1.0, lhx: -.26, lhy: .86, lhz: .04, hp: .05 },
  seal0: { py: .86, lean: .12, lfx: -.22, lfz: .16, rfx: .22, rfz: -.14, lft: -.2, rft: .3, gx: .06, gy: 1.18, gz: .3, by: .2, bp: 1.2, lhx: -.05, lhy: 1.2, lhz: .3, hp: .12 },
  seal1: { py: .85, lean: .14, lfx: -.22, lfz: .16, rfx: .22, rfz: -.14, lft: -.2, rft: .3, gx: .04, gy: 1.24, gz: .28, by: .1, bp: 1.3, lhx: -.04, lhy: 1.13, lhz: .31, hp: .14 },
  seal2: { py: .86, lean: .1, lfx: -.22, lfz: .16, rfx: .22, rfz: -.14, lft: -.2, rft: .3, gx: .1, gy: 1.2, gz: .27, by: .4, bp: 1.1, lhx: -.1, lhy: 1.2, lhz: .27, hp: .1 },
  sealHold: { py: .82, lean: .16, lfx: -.24, lfz: .2, rfx: .24, rfz: -.18, lft: -.25, rft: .35, gx: .05, gy: 1.2, gz: .3, by: .2, bp: 1.25, lhx: -.05, lhy: 1.21, lhz: .3, hp: .16, glow: 1 },
  jutsu: { py: .76, lean: .3, lfx: -.18, lfz: .45, rfx: .2, rfz: -.42, rft: .7, gx: .3, gy: .8, gz: -.1, by: 2.6, bp: -.3, lhx: -.1, lhy: 1.3, lhz: .5, hp: .05 },
  hurt: { py: .86, lean: -.2, arch: -.15, lfx: -.16, lfz: .1, rfx: .16, rfz: -.25, gx: .35, gy: 1.0, gz: .05, by: .8, bp: -.6, lhx: -.3, lhy: 1.15, lhz: .2, hp: -.25 },
  down: { py: .55, lean: .7, lfx: -.2, lfz: .35, rfx: .2, rfz: -.3, rfy: 0, gx: .4, gy: .45, gz: .2, by: 1.6, bp: -.9, lhx: -.3, lhy: .35, lhz: .35, hp: .4 },
  sheathe0: { py: .9, lean: .05, lfx: -.16, lfz: .1, rfx: .16, rfz: -.1, rft: .4, gx: .25, gy: 1.05, gz: .3, by: .9, bp: .5, lhx: -.1, lhy: .95, lhz: .1, hp: .05 },
  sheathe: { py: .94, lean: .02, lfx: -.15, lfz: .06, rfx: .15, rfz: -.05, rft: .35, gx: .12, gy: .98, gz: .14, by: 1.4, bp: -1.2, lhx: -.14, lhy: .92, lhz: .12, hp: 0 },
  foeHang: { py: .95, lean: .15, lfx: -.1, lfy: .12, lfz: .05, rfx: .12, rfy: .2, rfz: -.05, gx: .27, gy: .88, gz: .16, by: .2, bp: -.55, lhx: -.3, lhy: .85, lhz: 0, hp: .4 },
  foeLand: { py: .68, lean: .4, lfx: -.2, lfz: .22, rfx: .2, rfz: -.2, gx: .28, gy: .82, gz: .3, by: .3, bp: -.35, lhx: -.3, lhy: .8, lhz: .26, hp: .3 },
  foeStance: { py: .86, lean: .22, lfx: -.16, lfz: .16, rfx: .17, rfz: -.16, rft: .3, gx: .3, gy: .95, gz: .25, by: .2, bp: -.2, lhx: -.28, lhy: .9, lhz: .2, hp: .15 },
  foeWalk: { lean: .3 },
  foeWindup: { py: .8, lean: -.05, arch: -.15, hipYaw: -.3, twist: -.4, lfx: -.18, lfz: .3, rfx: .2, rfz: -.3, rft: .6, gx: .3, gy: 1.6, gz: -.1, by: .3, bp: 1.0, lhx: -.3, lhy: 1.0, lhz: .3, hp: -.05 },
  foeStrike: { py: .68, lean: .55, hipYaw: .25, twist: .35, lfx: -.2, lfz: .5, rfx: .2, rfz: -.45, rft: .8, gx: -.05, gy: .75, gz: .5, by: .1, bp: -.8, lhx: -.32, lhy: .8, lhz: -.1, hp: .2 },
  foeHit: { py: .8, lean: -.3, arch: -.2, lfx: -.18, lfz: .05, rfx: .18, rfz: -.25, gx: .45, gy: 1.1, gz: -.1, by: 1.2, bp: .2, lhx: -.4, lhy: 1.15, lhz: -.05, hp: -.35 },
  foeBurn: { py: .72, lean: .1, arch: -.25, lfx: -.2, lfz: .1, rfx: .2, rfz: -.2, gx: .4, gy: 1.5, gz: .1, by: 1.0, bp: .8, lhx: -.4, lhy: 1.55, lhz: .1, hp: -.4 },
};
const Q = new URLSearchParams(location.search);
const wrapA = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const ease = { out: k => 1 - (1 - k) ** 3, in: k => k * k * k, io: k => k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2, whip: k => 1 - (1 - k) ** 5, lin: k => k };

// keyframe a pose over an act: keys [{ t, pose|{...}, e }] relative to the act start → pose numbers
function poseAt(keys, t, lib) {
  const full = k => ({ ...POSE0, ...(typeof k.pose === 'string' ? lib[k.pose] : k.pose || {}), ...(k.o || {}) });
  if (t <= keys[0].t) return full(keys[0]);
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1]; if (t > b.t) continue;
    const A = full(a), B = full(b), s = ease[b.e || 'io']((t - a.t) / (b.t - a.t || 1)), out = {};
    for (const p in POSE0) out[p] = A[p] + (B[p] - A[p]) * s; return out;
  }
  return full(keys[keys.length - 1]);
}
const lerpPose = (A, B, k) => { const o = {}; for (const p in POSE0) o[p] = A[p] + (B[p] - A[p]) * k; return o; };

export function createGame(DESIGN, opt = {}) {
  const D = DESIGN, PAL = D.palette, A = D.arena;
  const LIB = { ...POSES, ...GAME_POSES, ...(D.hero.poses || {}) };
  const demo = Q.has('demo') || !!opt.demo, render = Q.has('render'), seed = +(Q.get('seed') || D.seed || 7);
  // sound: live in play; in render mode a log of (game time, name, options) that renderAudio turns into the MP4's track
  const SOUND = []; let humOn = false, humK = 0;
  const sfx = (n, o = {}) => { if (render) SOUND.push({ t: G.t, n, o: { ...o } }); else sfx0(n, o); };
  const humSet = (on, k = 0) => {
    if (!render) return hum0(on, k);
    if (on !== humOn || (on && Math.abs(k - humK) > .03)) { SOUND.push({ t: G.t, n: 'hum', o: { on, k } }); humOn = on; humK = k; }
  };
  const quality = Q.get('q') || (render ? 'high' : (matchMedia('(pointer:coarse)').matches ? 'low' : 'med'));
  const QT = { low: { sim: 96, dye: 256, jacobi: 12, dpr: 1, refl: .5 }, med: { sim: 128, dye: 384, jacobi: 16, dpr: 1.5, refl: .5 }, high: { sim: 160, dye: 512, jacobi: 22, dpr: 2, refl: .75 } }[quality] || {};

  // ---------- DOM ----------
  const root = opt.root || document.body;
  const out = document.createElement('canvas'); out.className = 'fsa-out';
  root.appendChild(out);
  const mk = () => document.createElement('canvas');
  const base = mk(), refl = mk(), emit = mk(), scratch = mk();
  const bctx = base.getContext('2d'), rctx = refl.getContext('2d'), ectx = emit.getContext('2d'), sctx = scratch.getContext('2d');
  const gpu = createGPU(out, { preserve: render, quality: QT });
  const hud = makeHud(root, D, { demo, render });

  let W = 0, H = 0, S = 1;   // device px and css→device scale
  function resize() {
    const rw = render ? +(Q.get('w') || 1920) : root.clientWidth || innerWidth, rh = render ? +(Q.get('h') || 1080) : root.clientHeight || innerHeight;
    const dpr = render ? 1 : Math.min(devicePixelRatio || 1, QT.dpr || 1.5);
    W = Math.round(rw * dpr); H = Math.round(rh * dpr); S = dpr;
    out.width = W; out.height = H; out.style.width = rw + 'px'; out.style.height = rh + 'px';
    for (const c of [base, emit, scratch]) { c.width = W; c.height = H; }
    refl.width = Math.round(W * QT.refl); refl.height = Math.round(H * QT.refl);
    gpu.resize(W, H);
  }
  resize(); if (!render) addEventListener('resize', resize);

  // ---------- state ----------
  let G;
  const R0 = () => G.rng();
  function reset(s = seed) {
    SOUND.length = 0; humOn = false;
    G = {
      t: 0, rt: 0, frame: 0, rng: rng(s), seed: s, state: demo ? 'play' : (opt.title === false ? 'play' : 'title'), attract: !demo && opt.title !== false,
      hitstop: 0, shake: 0, shakeT: 0, flash: 0, impact: 0, impactUntil: 0, ca: 0, radial: 0, radialC: null, sat: 1, zoom: 1, slow: 1,
      gauge: 0, kills: 0, combo: 0, comboT: -9, best: 0, wave: 0, waveT: 0, queue: [], spawnT: 0, banner: null,
      hero: null, foes: [], clones: [], projs: [], fires: [], fx: { ghosts: [], streaks: [], sparks: [], debris: [], decals: [], rings: [], glyphs: [], cuts: [], arcs: [], lights: [], sweeps: [], papers: [] },
      cam: { at: [0, .9, 0], yaw: A.camYaw ?? 0, pitch: A.camPitch ?? .84, dist: A.camDist ?? 15, fov: A.camFov ?? 32 }, camShift: [0, 0], lastCamScreen: null,
      input: { down: false, t0: 0, x0: 0, y0: 0, x: 0, y: 0, charging: false, buffered: null }, bot: { next: .6, plan: null },
      stats: { dashes: 0, charges: 0, ults: 0, hurt: 0, kills: {}, spawned: {}, limits: [], maxStep: 0, jutsuKills: 0 },
      foeId: 0,
    };
    G.hero = makeHero();
    gpu.clear && gpu.clear();
    nextWave();
  }

  // ---------- the hero ----------
  function makeHero() {
    const Hh = fighterLive(D.hero.design, { keep: 1.2 });
    const h = { H: Hh, pos: [0, 0, 0], yaw: Math.PI, F: feet({ swing: .13, lift: .11, reach: .16, scale: Hh.D.build.scale }), act: { kind: 'idle', t0: 0 }, hp: D.hero.hp || 5, inv: 0, pose: null, blade: [], aim: [0, 0, -1], level: 0 };
    const P0 = { ...POSE0, ...LIB.idle, x: 0, z: 0, yaw: h.yaw };
    h.pose = P0; h.F.plant(h.pos, h.yaw, [P0.lfx, P0.lfz], [P0.rfx, P0.rfz]);
    Hh.push(0, P0);
    return h;
  }
  const heroOf = () => G.hero;

  // ---------- camera ----------
  function camView() {
    const c = G.cam, sh = G.shake * (render ? 1 : 1), st = G.rt * 60;
    const aspect = W / H, distK = aspect < 1 ? 1 + (1 - aspect) * 1.1 : 1;
    return view({ at: c.at, yaw: c.yaw, pitch: c.pitch, dist: c.dist * distK * G.zoom, fov: c.fov, sx: sn(st * .9, 3) * sh * H * .012, sy: sn(st * 1.1, 7) * sh * H * .012, roll: sn(st * .7, 11) * sh * .006 }, W, H);
  }
  function mirror(v) {
    const M = p => [p[0], -p[1], p[2]];
    return { ...v, pos: M(v.pos), p: pt => v.p(M(pt)), depth: pt => v.depth(M(pt)), faces: (p, n) => v.faces(M(p), M(n)), poly: pts => v.poly(pts.map(M)), seg: (a, b) => v.seg(M(a), M(b)), mirrored: true };
  }
  function scaled(v, k) {     // a view drawing into a canvas k times smaller (the reflection layer)
    const P = p => p && [p[0] * k, p[1] * k, p[2]];
    return { ...v, p: pt => P(v.p(pt)), k: z => v.k(z) * k, seg: (a, b) => { const s = v.seg(a, b); return s && [P(s[0]), P(s[1])]; }, poly: pts => { const s = v.poly(pts); return s && s.map(P); } };
  }
  function groundAt(v, x, y) {
    const d = v3.norm(v3.add(v3.add(v3.mul(v.r, x - v.cx), v3.mul(v.u, v.cy - y)), v3.mul(v.f, v.focal)));
    if (d[1] >= -1e-4) return null; const t = -v.pos[1] / d[1]; return [v.pos[0] + d[0] * t, 0, v.pos[2] + d[2] * t];
  }
  let V;

  // ---------- fx helpers ----------
  const fx = () => G.fx;
  function spark(p, n, col, sp = 6, o = {}) { for (let i = 0; i < n; i++) { const a = R0() * TAU, e = (R0() - .2) * 1.2, s = sp * (.4 + R0() * .8); fx().sparks.push({ x: p[0], y: p[1], z: p[2], vx: Math.cos(a) * Math.cos(e) * s + (o.vx || 0), vy: Math.sin(e) * s + (o.up || 2), vz: Math.sin(a) * Math.cos(e) * s + (o.vz || 0), born: G.t, life: (o.life || .45) * (.6 + R0() * .7), col, g: o.g ?? 9 }); } }
  function splinters(p, n, col, dir = [0, 0], sp = 4) { for (let i = 0; i < n; i++) { const a = R0() * TAU, s = sp * (.3 + R0()); fx().debris.push({ x: p[0] + (R0() - .5) * .3, y: p[1] + (R0() - .3) * .5, z: p[2] + (R0() - .5) * .3, vx: Math.cos(a) * s + dir[0] * sp * .8, vy: 1.5 + R0() * 4, vz: Math.sin(a) * s + dir[1] * sp * .8, rot: R0() * TAU, spin: (R0() - .5) * 30, len: .06 + R0() * .14, w: .015 + R0() * .025, born: G.t, life: 1.6 + R0() * 1.2, col, dark: R0() * .5 }); } }
  function ring(c, R1, col, life = .45, w = 3, R0_ = .2) { fx().rings.push({ c: [...c], born: G.t, life, R0: R0_, R1, col, w }); }
  function light(p, col, i, rad, life, o = {}) { fx().lights.push({ x: p[0], y: p[1], z: p[2], col, i, rad, born: G.t, life, ...o }); }
  function shake(k, t = .25) { G.shake = Math.max(G.shake, k); G.shakeT = Math.max(G.shakeT, t); }
  function hitstop(s) { G.hitstop = Math.max(G.hitstop, s); }
  function impactFrame(kind = 1, frames = 3) { G.impact = kind; G.impactUntil = G.frame + frames; }
  function glyphPop(text, p, size, col, life = .8, o = {}) { fx().glyphs.push({ text, p: [...p], size, col, born: G.t, life, ...o }); }
  function splat(p, o) { const q = V.p(p); if (!q) return; const k = V.k(q[2]); gpu.splat({ x: q[0], y: q[1], x2: o.p2 ? V.p(o.p2)?.[0] : undefined, y2: o.p2 ? V.p(o.p2)?.[1] : undefined, r: (o.r || .3) * k, heat: o.heat || 0, charge: o.charge || 0, smoke: o.smoke || 0, vx: (o.vx || 0) * k, vy: (o.vy || 0) * k }); }
  // a world velocity → screen velocity per metre (for fluid splats: m/s → px/s at that depth)
  function screenVel(p, d, speed) { const a = V.p(p), b = V.p(v3.add(p, v3.mul(d, .5))); if (!a || !b) return [0, 0]; const k = V.k(a[2]); return [(b[0] - a[0]) * 2 / k * speed, (b[1] - a[1]) * 2 / k * speed]; }
  function smokePuff(p, k = 1) { for (let i = 0; i < 5; i++) { const a = R0() * TAU; splat(v3.add(p, [Math.cos(a) * .3, .2 + R0() * .8, Math.sin(a) * .3]), { r: .28 * k, smoke: .5 * k, vx: Math.cos(a) * 3, vy: -1 - R0() * 2 }); } }

  // ---------- waves ----------
  function nextWave() {
    G.wave++;
    const w = (D.waves && D.waves(G.wave, R0)) || { grunt: 3 + G.wave };
    const q = []; for (const k in w) for (let i = 0; i < w[k]; i++) q.push(k);
    for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(R0() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; }
    G.queue = q; G.spawnT = G.t + 1.1; G.banner = { text: (D.text?.wave || 'WAVE') + ' ' + G.wave, born: G.t };
    if (G.wave > 1) sfx('taiko', { k: 1 });
  }
  function spawn(kind) {
    const K = D.foes[kind], h = G.hero; let p = null;
    for (let i = 0; i < 20 && !p; i++) { const a = R0() * TAU, r = 3 + R0() * (A.radius - 3.5), q = [Math.cos(a) * r, 0, Math.sin(a) * r]; if (Math.hypot(q[0] - h.pos[0], q[2] - h.pos[2]) > (K.spawnMin || 4.5) && G.foes.every(f => f.dead || Math.hypot(f.pos[0] - q[0], f.pos[2] - q[2]) > 1.4)) p = q; }
    if (!p) return false;
    const des = { ...PUPPET, ...(D.foeLook || {}), ...(K.look || {}), build: { ...PUPPET.build, ...(K.look?.build || {}) }, weapon: { ...PUPPET.weapon, ...(K.weapon || {}) } };
    const Hf = fighterLive(des, { keep: .6 });
    const yaw = Math.atan2(h.pos[0] - p[0], h.pos[2] - p[2]);
    const f = { id: ++G.foeId, kind, K, H: Hf, pos: p, yaw, hp: K.hp || 1, act: { kind: 'drop', t0: G.t }, F: feet({ swing: K.swing || .2, lift: .09, reach: .16, scale: Hf.D.build.scale }), cool: G.t + 1 + R0() * 1.2, seed: Math.floor(R0() * 1e6), char: 0, flash: 0, y: 3.4, pose: null, born: G.t };
    const P0 = { ...POSE0, ...(K.poses?.foeHang || LIB.foeHang || {}), x: p[0], z: p[2], y: 3.4, yaw };
    f.pose = P0; Hf.push(G.t, P0);
    G.foes.push(f); G.stats.spawned[kind] = (G.stats.spawned[kind] || 0) + 1;
    return true;
  }

  // ---------- input (the player and the bot share these) ----------
  const IN = {
    dashTo(pt) {
      const h = G.hero; if (!pt || h.act.kind === 'dead' || h.act.kind === 'ult' || h.act.kind === 'hurt') return;
      if (h.act.kind === 'dash' && G.t - h.act.t0 < (D.powers.dash.prep + D.powers.dash.blink + .09)) { G.input.buffered = { kind: 'dash', pt, t: G.t }; return; }
      if (h.act.kind === 'jutsu' && G.t - h.act.t0 < .3) { G.input.buffered = { kind: 'dash', pt, t: G.t }; return; }
      startDash(pt);
    },
    chargeStart(pt) { const h = G.hero; if (['idle', 'dash', 'jutsu'].includes(h.act.kind) && (h.act.kind === 'idle' || G.t - h.act.t0 > .25)) { h.act = { kind: 'charge', t0: G.t, aim: pt, lvl: 0, seal: -1 }; h.F.plant(h.pos, h.yaw, [h.pose.lfx, h.pose.lfz], [h.pose.rfx, h.pose.rfz]); G.stats.charges++; } },
    aim(pt) { const h = G.hero; if (h.act.kind === 'charge' && pt) h.act.aim = pt; },
    release() { const h = G.hero; if (h.act.kind === 'charge') releaseCharge(); },
    ult() { const h = G.hero; if (G.gauge >= 100 && ['idle', 'dash', 'charge', 'jutsu'].includes(h.act.kind) && G.foes.some(f => !f.dead && f.act.kind !== 'drop')) startUlt(); },
  };

  // pointer
  if (!render) {
    const pos = e => { const r = out.getBoundingClientRect(); return [(e.clientX - r.left) * S, (e.clientY - r.top) * S]; };
    out.addEventListener('pointerdown', e => {
      audioOn(); e.preventDefault();
      if (G.state === 'title') { startPlay(); return; }
      if (G.state === 'over') { if (G.t - G.overT > 1) { reset(newSeed()); G.state = 'play'; G.attract = false; } return; }
      const [x, y] = pos(e); Object.assign(G.input, { down: true, t0: performance.now(), x0: x, y0: y, x, y, charging: false });
      out.setPointerCapture?.(e.pointerId);
    });
    out.addEventListener('pointermove', e => { if (!G.input.down) return; const [x, y] = pos(e); G.input.x = x; G.input.y = y; if (G.input.charging) IN.aim(groundAt(V, x, y)); });
    const up = e => {
      if (!G.input.down) return; G.input.down = false;
      if (G.input.charging) { IN.release(); humSet(false); return; }
      const { x0, y0, x, y } = G.input, h = G.hero, sw = Math.hypot(x - x0, y - y0);
      if (sw > 40 * S) {    // a swipe: the dash goes that way from the hero
        const a = groundAt(V, x0, y0), b = groundAt(V, x, y); if (!a || !b) return;
        const d = v3.norm([b[0] - a[0], 0, b[2] - a[2]]); IN.dashTo(v3.add(h.pos, v3.mul(d, D.powers.dash.range)));
      } else IN.dashTo(groundAt(V, x, y));
    };
    out.addEventListener('pointerup', up); out.addEventListener('pointercancel', up);
    addEventListener('keydown', e => {
      audioOn();
      if (e.code === 'Space') { e.preventDefault(); if (G.state === 'title') startPlay(); else IN.ult(); }
      if (e.code === 'KeyR') { reset(newSeed()); G.state = 'play'; G.attract = false; }
    });
    hud.ultBtn.addEventListener('pointerdown', e => { e.stopPropagation(); audioOn(); if (G.state === 'title') startPlay(); else IN.ult(); });
  }
  // a fresh game for a person gets a fresh seed from the clock; the seed is kept in G.seed, so any game can be replayed
  const newSeed = () => (Date.now() * 2654435761 >>> 0) % 1e6;
  function startPlay() { reset(newSeed()); G.state = 'play'; G.attract = false; sfx('taiko'); }
  function pollHold() {
    const I = G.input; if (!I.down || I.charging || G.state !== 'play') return;
    if (performance.now() - I.t0 > (D.powers.charge.hold || 280)) { I.charging = true; IN.chargeStart(groundAt(V, I.x, I.y)); }
  }

  // ---------- powers ----------
  function startDash(pt) {
    const h = G.hero, P = D.powers.dash;
    let d = [pt[0] - h.pos[0], 0, pt[2] - h.pos[2]], L = Math.hypot(d[0], d[2]);
    if (L < .05) d = [Math.sin(h.yaw), 0, Math.cos(h.yaw)], L = 1;
    d = [d[0] / L, 0, d[2] / L];
    // aim through a foe near the line, a little past it
    let len = clamp(L + .9, P.min, P.range);
    const end0 = v3.add(h.pos, v3.mul(d, len)), rr = Math.hypot(end0[0] - (A.cx || 0), end0[2] - (A.cz || 0));
    if (rr > A.radius - .5) len = Math.max(P.min * .5, len - (rr - (A.radius - .5)));
    h.act = { kind: 'dash', t0: G.t, from: [...h.pos], dir: d, len, to: v3.add(h.pos, v3.mul(d, len)), hits: [], phase: 0, seed: Math.floor(R0() * 1e5), yaw0: h.yaw };
    // the turn is a pivot hop over the prep frames: the feet leave the ground as the body swings round, so nothing slides
    h.act.yaw1 = h.yaw + wrapA(Math.atan2(d[0], d[2]) - h.yaw); h.F.release();
    G.stats.dashes++;
  }
  function dashBlink(h) {
    const a = h.act, P = D.powers.dash;
    h.inv = Math.max(h.inv, G.t + P.blink + .12);
    h.F.release();
    // who is on the line: cut in order along the path, each a moment after the pass
    const hits = [];
    for (const f of G.foes) {
      if (f.dead || f.act.kind === 'drop' && f.y > 1.2) continue;
      const rel = [f.pos[0] - a.from[0], f.pos[2] - a.from[2]], u = rel[0] * a.dir[0] + rel[1] * a.dir[2];
      if (u < -.3 || u > a.len + .5) continue;
      const off = Math.abs(rel[0] * a.dir[2] - rel[1] * a.dir[0]);
      if (off < P.width + (f.K.radius || .3)) hits.push({ f, u });
    }
    hits.sort((x, y) => x.u - y.u);
    hits.forEach((x, i) => G.fx.cuts.push({ f: x.f, at: G.t + P.blink + .07 + i * .045, dir: a.dir, seed: a.seed + i, dmg: 1, src: 'dash' }));
    // deflect kunai on the line
    for (const k of G.projs) { if (k.dead) continue; const rel = [k.pos[0] - a.from[0], k.pos[2] - a.from[2]], u = rel[0] * a.dir[0] + rel[1] * a.dir[2], off = Math.abs(rel[0] * a.dir[2] - rel[1] * a.dir[0]); if (u > -.3 && u < a.len + .3 && off < P.width + .3) { k.dead = G.t; k.deflect = true; spark(k.pos, 10, PAL.spark || '#ffd9a0', 6); sfx('clink', { x: panOf(k.pos) }); } }
    G.fx.streaks.push({ a: [...a.from], b: [...a.to], born: G.t, life: .5, seed: a.seed, hits: hits.length });
    for (let i = 0; i < 4; i++) G.fx.ghosts.push({ t: G.t + P.blink * (i + .5) / 4, born: G.t + P.blink * (i + .5) / 4, life: .3 + i * .03, H: h.H });
    // the vanish: smoke at the start, a charge trail in the fluid along the line
    if (D.powers.dash.smoke !== false) smokePuff(v3.add(a.from, [0, .2, 0]), .8);
    for (let i = 0; i <= 6; i++) { const p = v3.lerp(a.from, a.to, i / 6); splat(v3.add(p, [0, .9, 0]), { r: .14, charge: .22, vx: a.dir[0] * 6, vy: 0 }); }
    sfx('blink', { x: panOf(a.from), k: .9 });
  }
  function releaseCharge() {
    const h = G.hero, a = h.act, C = D.powers.charge, lvl = Math.max(1, a.lvl);
    humSet(false);
    let d = a.aim ? [a.aim[0] - h.pos[0], 0, a.aim[2] - h.pos[2]] : [Math.sin(h.yaw), 0, Math.cos(h.yaw)]; const L = Math.hypot(d[0], d[2]) || 1; d = [d[0] / L, 0, d[2] / L];
    h.yaw = h.yaw + wrapA(Math.atan2(d[0], d[2]) - h.yaw);
    h.act = { kind: 'jutsu', t0: G.t, lvl, dir: d };
    const hand = () => { const r = h.H.rig(G.t); return C.from === 'blade' ? r.blade.tip : r.handL; };
    if (C.element === 'fire') {
      G.fires.push({ born: G.t + .06, dur: C.dur[lvl - 1], lvl, dir: d, len: C.len[lvl - 1], seed: Math.floor(R0() * 1e5), hand, from: [...h.pos], hit: new Map() });
      sfx('roar', { k: .7 + lvl * .15, d: C.dur[lvl - 1] });
      shake(.25 + lvl * .12, .5);
    } else {
      // lightning: an instant lance along the aim, with arcs and charge in the fluid
      const len = C.len[lvl - 1], from = [...h.pos], to = v3.add(from, v3.mul(d, len));
      G.fx.arcs.push({ a: v3.add(from, [0, 1.1, 0]), b: v3.add(to, [0, .9, 0]), born: G.t, life: .35 + lvl * .1, seed: Math.floor(R0() * 1e5), w: 2 + lvl, branch: 2 + lvl });
      for (let i = 0; i <= 10; i++) { const p = v3.lerp(from, to, i / 10); splat(v3.add(p, [0, .9, 0]), { r: .18 + lvl * .04, charge: .4 + lvl * .15, vx: d[0] * 4, vy: -2 }); }
      for (const f of G.foes) { if (f.dead) continue; const rel = [f.pos[0] - from[0], f.pos[2] - from[2]], u = rel[0] * d[0] + rel[1] * d[2], off = Math.abs(rel[0] * d[2] - rel[1] * d[0]); if (u > 0 && u < len && off < .8 + lvl * .35) G.fx.cuts.push({ f, at: G.t + .04 + u * .012, dir: d, seed: f.id, dmg: 3, src: 'charge' }); }
      light(v3.add(from, v3.mul(d, len * .5)), PAL.chakra, 9 + lvl * 3, 4, .3); impactFrame(1, 2); shake(.4 + lvl * .15, .4); sfx('zap', { k: 1 });
    }
    splat(v3.add(h.pos, [0, 1.1, 0]), { r: .35, charge: .35, vx: d[0] * 6 });
  }
  function startUlt() {
    const h = G.hero; G.gauge = 0; G.stats.ults++; humSet(false);
    const targets = G.foes.filter(f => !f.dead && f.act.kind !== 'drop').sort((a, b) => Math.hypot(a.pos[0] - h.pos[0], a.pos[2] - h.pos[2]) - Math.hypot(b.pos[0] - h.pos[0], b.pos[2] - h.pos[2]));
    h.act = { kind: 'ult', t0: G.t, targets, done: false };
    h.F.plant(h.pos, h.yaw, [h.pose.lfx, h.pose.lfz], [h.pose.rfx, h.pose.rfz]);
    sfx('gong', { k: .9 });
  }

  // ---------- update ----------
  function panOf(p) { const q = V.p(p); return q ? clamp((q[0] / W - .5) * 1.6, -1, 1) : 0; }
  function update() {
    if (G.hitstop > 0) { G.hitstop -= DT; G.rt += DT; decay(); return; }
    G.t += DT; G.rt += DT;
    pollHold();
    if (G.state === 'play' && (demo || G.attract)) bot();
    updHero(); updClones(); updFoes(); updProjs(); updFires(); updCuts(); waves();
    // buffered input
    const b = G.input.buffered; if (b && G.t - b.t < .25 && G.hero.act.kind !== 'dash' && G.hero.act.kind !== 'jutsu') { G.input.buffered = null; IN.dashTo(b.pt); }
    else if (b && G.t - b.t >= .25) G.input.buffered = null;
    if (G.combo && G.t - G.comboT > 2.4) G.combo = 0;
    // camera follows with a lead toward the aim
    const h = G.hero, lead = h.act.kind === 'charge' && h.act.aim ? v3.mul(v3.norm([h.act.aim[0] - h.pos[0], 0, h.act.aim[2] - h.pos[2]]), 1.2) : [0, 0, 0];
    const tgt = [clamp(h.pos[0] + lead[0], -A.radius + 2, A.radius - 2), .9, clamp(h.pos[2] + lead[2], -A.radius + 2, A.radius - 1.5)];
    const k = 1 - Math.exp(-DT * (h.act.kind === 'dash' ? 4 : 2.6));
    G.cam.at = v3.lerp(G.cam.at, tgt, k);
    const zt = h.act.kind === 'charge' ? .9 - .03 * h.act.lvl : h.act.kind === 'ult' ? ultZoom(G.t - h.act.t0) : 1;
    G.zoom = lerp(G.zoom, zt, 1 - Math.exp(-DT * 5));
    const st = h.act.kind === 'charge' ? .82 : h.act.kind === 'ult' ? ultSat(G.t - h.act.t0) : 1; G.sat = lerp(G.sat, st, 1 - Math.exp(-DT * 8));
    decay();
    // old fx out
    const F = G.fx, alive = (x, life = x.life) => G.t - x.born < life;
    F.ghosts = F.ghosts.filter(g => G.t - g.born < g.life); F.streaks = F.streaks.filter(x => alive(x)); F.sparks = F.sparks.filter(x => alive(x)); F.rings = F.rings.filter(x => alive(x));
    F.glyphs = F.glyphs.filter(x => alive(x)); F.arcs = F.arcs.filter(x => alive(x)); F.lights = F.lights.filter(x => alive(x)); F.debris = F.debris.filter(x => alive(x)); F.papers = F.papers.filter(x => alive(x));
    F.decals = F.decals.filter(x => alive(x)).slice(-60);
    G.foes = G.foes.filter(f => !f.dead || G.t - f.dead < 2.2);
    G.projs = G.projs.filter(k => !k.dead || G.t - k.dead < 1);
    G.fires = G.fires.filter(f => G.t - f.born < f.dur + .4);
  }
  function decay() {
    const e = Math.exp(-DT * 9); G.shake *= G.shakeT > 0 ? .985 : e; G.shakeT -= DT; G.flash *= Math.exp(-DT * 10); G.ca *= Math.exp(-DT * 7); G.radial *= Math.exp(-DT * 9);
    if (G.frame >= G.impactUntil) G.impact = 0;
  }
  const ultZoom = u => u < .45 ? 1 - u * .3 : u < 2.05 ? .86 : u < 2.25 ? .78 : 1;
  const ultSat = u => u < .3 ? 1 - u * 2.4 : u < 2.05 ? .25 : 1;

  function updHero() {
    const h = G.hero, P = D.powers.dash, t = G.t, a = h.act, u = t - a.t0;
    let pose;
    const near = G.foes.filter(f => !f.dead && f.act.kind !== 'drop').map(f => ({ f, d: Math.hypot(f.pos[0] - h.pos[0], f.pos[2] - h.pos[2]) })).sort((x, y) => x.d - y.d)[0];
    const breath = (k = 1) => ({ py: .008 * Math.sin(t * TAU / 3.2) * k, arch: .02 * Math.sin(t * TAU / 3.2 + .6) * k, hp: .015 * Math.sin(t * TAU / 3.2 + 1.2) * k });
    const addP = (A_, B) => { const o = { ...A_ }; for (const k in B) o[k] = (o[k] || 0) + B[k]; return o; };
    if (a.kind === 'idle' || a.kind === 'hurt' || a.kind === 'dead') {
      if (a.kind === 'hurt' && u > .38) h.act = { kind: 'idle', t0: t };
      if (a.kind === 'dead') pose = poseAt([{ t: 0, pose: 'hurt' }, { t: .5, pose: 'down', e: 'out' }], u, LIB);
      else if (a.kind === 'hurt') { pose = poseAt([{ t: 0, pose: 'hurt' }, { t: .38, pose: 'ready', e: 'io' }], u, LIB); h.pos = v3.add(h.pos, v3.mul(a.kb, Math.max(0, .3 - u) * DT * 18)); if (u >= .25 && h.F.free) h.F.plant(h.pos, h.yaw, [pose.lfx, pose.lfz], [pose.rfx, pose.rfz]); }
      else {
        const ready = near && near.d < 6;
        const blendK = clamp((t - (h.readyT ?? -9)) / .3);
        if (ready !== h.readyWas) { h.readyWas = ready; h.readyT = t; h.readyFrom = h.pose; }
        const target = addP({ ...POSE0, ...LIB[ready ? 'ready' : 'idle'] }, breath(ready ? .6 : 1));
        pose = h.readyFrom && blendK < 1 ? lerpPose(h.readyFrom, target, ease.io(blendK)) : target;
        // turn toward the nearest foe (stepped feet follow)
        if (near && near.d < 9) { const want = Math.atan2(near.f.pos[0] - h.pos[0], near.f.pos[2] - h.pos[2]), dy = wrapA(want - h.yaw); h.yaw += clamp(dy, -3.2 * DT, 3.2 * DT); }
      }
    } else if (a.kind === 'dash') {
      const tb = P.prep, te = P.prep + P.blink, tr = te + P.recover;
      h.yaw = a.yaw0 + (a.yaw1 - a.yaw0) * ease.out(clamp(u / tb));
      if (u < tb) pose = poseAt([{ t: 0, pose: h.pose }, { t: tb, pose: 'crouch', e: 'out' }], u, { ...LIB });
      else if (u < te) {
        if (a.phase === 0) { a.phase = 1; dashBlink(h); }
        const k = ease.out((u - tb) / P.blink); h.pos = v3.lerp(a.from, a.to, k);
        pose = { ...POSE0, ...LIB.dash };
      } else {
        if (a.phase === 1) { a.phase = 2; G.fx.decals.push({ kind: 'cut', x: a.to[0] - a.dir[0] * .1, z: a.to[2] - a.dir[2] * .1, x2: a.to[0] + a.dir[0] * .45, z2: a.to[2] + a.dir[2] * .45, w: 3, born: t, life: 6, a: .7 }); spark(v3.add(a.to, [0, .05, 0]), 6, PAL.spark || '#bfe9ff', 3, { up: 1 }); sfx('ring', { x: panOf(a.to), k: .6 }); }
        const k = (u - te) / P.recover, skid = Math.min(u - te, .1);
        h.pos = v3.add(a.to, v3.mul(a.dir, (skid - skid * skid * 5) * 2.4));
        pose = poseAt([{ t: 0, pose: 'slashEnd' }, { t: .55, pose: 'slashEnd' }, { t: 1, pose: near && near.d < 6 ? 'ready' : 'idle', e: 'io' }], k, LIB);
        if (u - te > .1 && h.F.free) h.F.plant(h.pos, h.yaw, [pose.lfx, pose.lfz], [pose.rfx, pose.rfz]);
        if (u >= tr) h.act = { kind: 'idle', t0: t };
      }
    } else if (a.kind === 'charge') {
      const C = D.powers.charge, lv = Math.min(3, 1 + Math.floor(u / C.levelT));
      if (lv > a.lvl) { a.lvl = lv; ring(h.pos, 1.6 + lv * .5, PAL.chakra, .5, 3 + lv); sfx('level', { k: 1 + (lv - 1) * .25 }); light(v3.add(h.pos, [0, 1, 0]), PAL.chakra, 6, 3, .25); }
      const sealN = C.seals.length, si = Math.min(sealN - 1, Math.floor(u / C.sealT));
      if (si !== a.seal && u < C.sealT * sealN) { a.seal = si; sfx('seal', { k: 1 }); glyphPop(C.seals[si], v3.add(h.pos, [0, 2.35, 0]), 38, PAL.chakra, .5, { rise: .25 }); }
      const sp = LIB['seal' + (u < C.sealT * sealN ? si % 3 : 'Hold')] || LIB.seal0;
      pose = addP({ ...POSE0, ...sp }, breath(.4));
      if (a.aim) { const want = Math.atan2(a.aim[0] - h.pos[0], a.aim[2] - h.pos[2]), dy = wrapA(want - h.yaw); h.yaw += clamp(dy, -5 * DT, 5 * DT); }
      humSet(true, (u / (C.levelT * 3)));
      // aura in the fluid: a ring of rising charge at the feet, a column round the body
      const n = 2 + a.lvl;
      for (let i = 0; i < n; i++) { const an = R0() * TAU, rr = .35 + R0() * .25; splat([h.pos[0] + Math.cos(an) * rr, .1 + R0() * 1.4, h.pos[2] + Math.sin(an) * rr], { r: .1 + .02 * a.lvl, charge: .07 + .045 * a.lvl, vx: Math.cos(an) * .8, vy: -(1.5 + a.lvl * .6) }); }
      if (C.element === 'fire' && a.lvl >= 2) { const r = h.H.rig(t); splat(r.handL, { r: .07, heat: .05 * a.lvl, vy: -2 }); }
    } else if (a.kind === 'jutsu') {
      pose = poseAt([{ t: 0, pose: 'jutsu' }, { t: .55, pose: 'jutsu' }, { t: .85, pose: 'ready', e: 'io' }], u, LIB);
      if (u > .85) h.act = { kind: 'idle', t0: t };
      if (u < .2) h.pos = v3.add(h.pos, v3.mul(a.dir, -DT * 1.2 * (1 - u / .2)));
    } else if (a.kind === 'ult') pose = ultHero(h, u);
    h.pos[0] = clamp(h.pos[0], -A.radius + .4, A.radius - .4); h.pos[2] = clamp(h.pos[2], -A.radius + .4, A.radius - .4);
    pose.x = h.pos[0]; pose.z = h.pos[2]; pose.y = 0; pose.yaw = h.yaw;
    // planted feet
    const vel = h.lastPos ? [(h.pos[0] - h.lastPos[0]) / DT, (h.pos[2] - h.lastPos[2]) / DT] : [0, 0];
    const fo = h.F.update(t, h.pos, h.yaw, a.kind === 'dash' ? [0, 0] : vel, [pose.lfx, pose.lfz], [pose.rfx, pose.rfz]);
    if (fo) Object.assign(pose, fo);
    seat(pose, h.H.D); h.lastPos = [...h.pos]; h.pose = pose; h.H.push(t, pose);
    // blade samples for the saber ribbon
    const r = h.H.rig(t); h.blade.push({ t, g: r.blade.guard, tip: r.blade.tip }); while (h.blade.length > 14) h.blade.shift();
  }

  // ---------- the ultimate: seals → shades appear → each cuts its marks → stillness → sheathe → all fall ----------
  function ultHero(h, u) {
    const U = D.powers.ult, a = h.act;
    let pose = poseAt([{ t: 0, pose: h.pose }, { t: .18, pose: 'seal0', e: 'out' }, { t: .3, pose: 'seal1' }, { t: .45, pose: 'sealHold' }], Math.min(u, .45), LIB);
    if (!a.spawned && u > .45) {
      a.spawned = true; const n = U.clones || 5, T = a.targets;
      for (let i = 0; i < n; i++) {
        const an = h.yaw + Math.PI + (i - (n - 1) / 2) * .7, p = [h.pos[0] + Math.sin(an) * 1.6, 0, h.pos[2] + Math.cos(an) * 1.6];
        const cH = fighterLive(D.hero.design, { keep: 1 }), c = { H: cH, pos: p, yaw: h.yaw, F: feet({ swing: .13, scale: cH.D.build.scale }), born: G.t, path: [], seed: i * 31 + 7 };
        const P0 = { ...POSE0, ...LIB.ready, x: p[0], z: p[2], yaw: h.yaw }; c.pose = P0; cH.push(G.t - .01, P0); c.F.plant(p, h.yaw, [P0.lfx, P0.lfz], [P0.rfx, P0.rfz]);
        G.clones.push(c); smokePuff(v3.add(p, [0, .3, 0]), 1.2); sfx('poof', { x: panOf(p), k: .7 });
      }
      // each body (hero + shades) takes targets in turn
      const bodies = [h, ...G.clones];
      T.forEach((f, i) => { const b = bodies[i % bodies.length]; (b.path ||= []).push({ f, at: .6 + Math.floor(i / bodies.length) * .42 + (i % bodies.length) * .07 }); });
      h.path = h.path || [];
    }
    // the hero's own cuts
    const p = ultPath(h, u); if (p) pose = p;
    if (u > 1.65 && u < 2.05) pose = poseAt([{ t: 1.65, pose: h.pose }, { t: 1.8, pose: 'sheathe0', e: 'out' }, { t: 2.0, pose: 'sheathe', e: 'in' }], u, LIB);
    if (u >= 2.0 && !a.done) {
      a.done = true;
      for (const f of G.foes) if (!f.dead) kill(f, 'ult', [Math.sin(h.yaw), Math.cos(h.yaw)], { ult: true });
      for (const c of G.clones) { smokePuff(v3.add(c.pos, [0, .4, 0]), 1.4); c.gone = G.t; }
      impactFrame(2, 4); G.flash = .35; shake(1.2, .6); G.ca = .02; ring(h.pos, 9, PAL.chakra, .9, 6); sfx('sheathe', { k: 1 }); sfx('boom', { k: 1 });
      glyphPop(U.glyph, v3.add(h.pos, [0, 2.6, 0]), 110, PAL.chakra, 1.3, { rise: .1 });
      G.radial = .25; G.radialC = V.p(v3.add(h.pos, [0, 1, 0]));
      hitstop(.12);
    }
    if (u > 2.0) pose = poseAt([{ t: 0, pose: 'sheathe' }, { t: .5, pose: 'sheathe' }, { t: .9, pose: 'idle', e: 'io' }], u - 2.0, LIB);
    if (u > 2.9) { h.act = { kind: 'idle', t0: G.t }; G.clones = []; h.path = null; }
    return pose;
  }
  // a body's ult cuts: blink to each mark, cut through, land past it
  function ultPath(b, u) {
    if (!b.path) return null;
    for (const s of b.path) {
      const t0 = s.at, t1 = t0 + .09, t2 = t1 + .2;
      if (u < t0 - .07 || u > t2) continue;
      if (!s.from) { s.from = [...b.pos]; const f = s.f, d = v3.norm([f.pos[0] - b.pos[0], 0, f.pos[2] - b.pos[2]]); s.dir = d; s.to = v3.add(f.pos, v3.mul(d, 1.4)); s.to[0] = clamp(s.to[0], -A.radius + .5, A.radius - .5); s.to[2] = clamp(s.to[2], -A.radius + .5, A.radius - .5); s.yaw0 = b.yaw; s.yaw1 = b.yaw + wrapA(Math.atan2(d[0], d[2]) - b.yaw); b.F.release(); }
      b.yaw = s.yaw0 + (s.yaw1 - s.yaw0) * ease.out(clamp((u - (t0 - .07)) / .07));      // the pivot hop into the blink
      if (u < t0) return { ...POSE0, ...LIB.crouch };
      if (u < t1) {
        if (!s.blinked) { s.blinked = true; b.F.release(); G.fx.streaks.push({ a: [...s.from], b: [...s.to], born: G.t, life: 1.9, seed: s.f.id * 7, hits: 1, ult: true }); for (let i = 0; i < 3; i++) G.fx.ghosts.push({ t: G.t + .09 * (i + .5) / 3, born: G.t + .09 * (i + .5) / 3, life: .5, H: b.H }); s.f.marked = G.t; s.f.flash = 1; sfx('blink', { x: panOf(s.from), k: .7 }); spark(v3.add(s.f.pos, [0, 1, 0]), 10, PAL.chakra, 7); }
        b.pos = v3.lerp(s.from, s.to, ease.out((u - t0) / .09)); return { ...POSE0, ...LIB.dash };
      }
      if (b.F.free) b.F.plant(b.pos, b.yaw, [LIB.slashEnd.lfx ?? POSE0.lfx, LIB.slashEnd.lfz ?? POSE0.lfz], [LIB.slashEnd.rfx ?? POSE0.rfx, LIB.slashEnd.rfz ?? POSE0.rfz]);
      return { ...POSE0, ...LIB.slashEnd };
    }
    const last = b.path.filter(s => s.blinked).length; if (last && u < 1.65) return { ...POSE0, ...LIB.slashEnd };
    return null;
  }
  function updClones() {
    const h = G.hero; if (h.act.kind !== 'ult') { G.clones = []; return; }
    const u = G.t - h.act.t0;
    for (const c of G.clones) {
      let pose = ultPath(c, u) || { ...POSE0, ...LIB.ready };
      if (u > 1.65) pose = poseAt([{ t: 1.65, pose: c.pose }, { t: 1.85, pose: 'ready' }], u, LIB);
      pose.x = c.pos[0]; pose.z = c.pos[2]; pose.y = 0; pose.yaw = c.yaw;
      const fo = c.F.update(G.t, c.pos, c.yaw, [0, 0], [pose.lfx, pose.lfz], [pose.rfx, pose.rfz]); if (fo) Object.assign(pose, fo);
      seat(pose, c.H.D); c.pose = pose; c.H.push(G.t, pose);
    }
  }

  // ---------- foes ----------
  function updFoes() {
    const h = G.hero, ult = h.act.kind === 'ult', ws = ult ? 0 : h.act.kind === 'charge' ? (D.powers.charge.slow ?? .45) : 1, t = G.t;
    for (const f of G.foes) {
      if (f.dead) { deadPose(f); continue; }
      const K = f.K, a = f.act, dt = DT * ws; a.u = (a.u || 0) + dt; const u = a.u;
      const dx = h.pos[0] - f.pos[0], dz = h.pos[2] - f.pos[2], d = Math.hypot(dx, dz), toH = Math.atan2(dx, dz);
      const lib = { ...LIB, ...(K.poses || {}) };
      let pose, vel = [0, 0];
      const turn = (want, rate) => { f.yaw += clamp(wrapA(want - f.yaw), -rate * dt, rate * dt); };
      if (a.kind === 'drop') {
        const k = clamp(u / .7); f.y = 3.4 * (1 - ease.in(k));
        pose = { ...POSE0, ...(lib.foeHang || {}) };
        if (k >= 1) { f.y = 0; f.act = { kind: 'land', t0: t }; f.F.plant(f.pos, f.yaw, [lib.foeStance.lfx, lib.foeStance.lfz], [lib.foeStance.rfx, lib.foeStance.rfz]); ring(f.pos, 1.4, PAL.dust || '#9aa7b8', .4, 2); sfx('land', { x: panOf(f.pos), k: .5 * (K.mass || 1) }); for (let i = 0; i < 4; i++) splat(v3.add(f.pos, [(R0() - .5) * .8, .05, (R0() - .5) * .8]), { r: .3, smoke: .35, vx: (R0() - .5) * 4, vy: -1 }); }
      } else if (a.kind === 'land') {
        pose = poseAt([{ t: 0, pose: 'foeLand' }, { t: .45, pose: 'foeStance', e: 'io' }], u, lib);
        if (u > .45) f.act = { kind: 'walk', t0: t };
      } else if (a.kind === 'walk') {
        const want = K.range ?? 1.3; turn(toH, 3);
        let mv = d > want + .15 ? 1 : d < want - .6 && K.keep ? -1 : 0;
        // keep apart from each other
        let sx = 0, sz = 0; for (const o of G.foes) { if (o === f || o.dead) continue; const ex = f.pos[0] - o.pos[0], ez = f.pos[2] - o.pos[2], e = Math.hypot(ex, ez); if (e < 1.2 && e > 1e-3) { sx += ex / e * (1.2 - e); sz += ez / e * (1.2 - e); } }
        const sp = K.speed * (mv < 0 ? .7 : 1);
        vel = [dx / (d || 1) * sp * mv + sx * 2, dz / (d || 1) * sp * mv + sz * 2];
        f.pos[0] += vel[0] * dt; f.pos[2] += vel[1] * dt;
        const moving = Math.hypot(...vel) > .2;
        pose = { ...POSE0, ...lib.foeStance, ...(moving ? lib.foeWalk || {} : {}) };
        pose.hy = .15 * sn(t * .7, f.seed % 97); pose.side = .06 * sn(t * .9, f.seed % 89);       // the puppet's twitch
        if (t > f.cool && Math.abs(d - want) < (K.band ?? .5) + .35 && Math.abs(wrapA(toH - f.yaw)) < .5) f.act = { kind: 'windup', t0: t, dir: [dx / (d || 1), dz / (d || 1)], aim: [...h.pos] };
      } else if (a.kind === 'windup') {
        if (K.attack !== 'throw') turn(toH, 1.5); else turn(toH, 4);
        pose = poseAt([{ t: 0, pose: f.pose }, { t: K.windup, pose: 'foeWindup', e: 'out' }], u, lib);
        f.glint = clamp(u / K.windup);
        if (u === dt || u < dt * 1.5) sfx('windup', { x: panOf(f.pos), k: .5 });
        if (u >= K.windup) { f.act = { kind: 'strike', t0: t, dir: [Math.sin(f.yaw), Math.cos(f.yaw)], hit: false, from: [...f.pos] }; f.glint = 0; if (K.attack === 'throw') throwKunai(f); else sfx('whoosh', { x: panOf(f.pos), k: .5 }); }
      } else if (a.kind === 'strike') {
        const T = K.strikeT || .14;
        pose = poseAt([{ t: 0, pose: 'foeWindup' }, { t: T, pose: 'foeStrike', e: 'whip' }], u, lib);
        if (K.attack !== 'throw' && u < T) { const k = ease.out(u / T), L = K.lunge || 1; f.pos = [a.from[0] + a.dir[0] * L * k, 0, a.from[2] + a.dir[1] * L * k]; f.F.release(); }
        if (!a.hit && u >= T * .7 && K.attack !== 'throw') {
          a.hit = true;
          const hx = h.pos[0] - f.pos[0], hz = h.pos[2] - f.pos[2], hd = Math.hypot(hx, hz), ang = Math.abs(wrapA(Math.atan2(hx, hz) - f.yaw));
          const inR = K.attack === 'smash' ? hd < (K.reach || 2.2) : hd < (K.reach || 1.4) && ang < 1.1;
          if (K.attack === 'smash') { ring(f.pos, K.reach || 2.2, PAL.danger || '#ff4a2a', .4, 4); shake(.5, .3); sfx('thud', { x: panOf(f.pos), k: 1 }); for (let i = 0; i < 6; i++) splat(v3.add(f.pos, [Math.cos(i) * 1.2, .1, Math.sin(i) * 1.2]), { r: .4, smoke: .5, vx: Math.cos(i) * 5, vy: -1 }); G.fx.decals.push({ kind: 'scorch', x: f.pos[0], z: f.pos[2], r: 1.1, seed: f.seed, born: t, life: 8, a: .5 }); }
          if (inR) hurtHero(f);
        }
        if (u >= T) { if (!f.F.free) { } else f.F.plant(f.pos, f.yaw, [pose.lfx, pose.lfz], [pose.rfx, pose.rfz]); f.act = { kind: 'recover', t0: t }; }
      } else if (a.kind === 'recover') {
        pose = poseAt([{ t: 0, pose: 'foeStrike' }, { t: K.recover, pose: 'foeStance', e: 'io' }], u, lib);
        if (u >= K.recover) { f.act = { kind: 'walk', t0: t }; f.cool = t + (K.cool || 1.2) * (.8 + R0() * .6); }
      } else if (a.kind === 'stagger') {
        pose = poseAt([{ t: 0, pose: 'foeHit' }, { t: .45, pose: 'foeStance', e: 'io' }], u, lib);
        // knocked back off its feet for a moment, then it lands and stands
        if (u < .2 && !f.F.free) f.F.release(); else if (u >= .2 && f.F.free) f.F.plant(f.pos, f.yaw, [pose.lfx, pose.lfz], [pose.rfx, pose.rfz]);
        f.pos = v3.add(f.pos, [a.kb[0] * Math.max(0, .2 - u) * dt * 14, 0, a.kb[1] * Math.max(0, .2 - u) * dt * 14]);
        if (u > .45) f.act = { kind: 'walk', t0: t };
      } else if (a.kind === 'burn') {
        pose = poseAt([{ t: 0, pose: 'foeHit' }, { t: .3, pose: 'foeBurn' }], u, lib); pose.side = .2 * sn(t * 9, f.seed); pose.hy = .4 * sn(t * 7, f.seed + 3);
        f.char = clamp(u / .7);
        if (t % .05 < DT) splat(v3.add(f.pos, [0, .6 + R0() * .9, 0]), { r: .16, heat: .45, smoke: .12, vy: -3 });
        if (u > .7) kill(f, 'burn', [0, 0]);
      }
      if (!pose) pose = { ...POSE0, ...lib.foeStance };
      f.pos[0] = clamp(f.pos[0], -A.radius + .4, A.radius - .4); f.pos[2] = clamp(f.pos[2], -A.radius + .4, A.radius - .4);
      pose.x = f.pos[0]; pose.z = f.pos[2]; pose.y = f.y; pose.yaw = f.yaw;
      const fo = f.y > .001 ? null : f.F.update(t, f.pos, f.yaw, vel, [pose.lfx, pose.lfz], [pose.rfx, pose.rfz], { swing: (K.swing || .2) / Math.max(.2, ws) });
      if (fo) { Object.assign(pose, fo); if (f.F.airborne) pose.py -= .02; }
      f.flash = Math.max(0, f.flash - DT * 5);
      if (fo) seat(pose, f.H.D); f.pose = pose; f.H.push(t, pose);
    }
  }
  function deadPose(f) { /* the body is frozen at its last pose; the halves are drawn moving (drawFoe) */ }
  function hurtHero(f) {
    const h = G.hero; if (G.t < h.inv || h.act.kind === 'dead' || h.act.kind === 'ult') return;
    h.hp -= 1; G.stats.hurt++; if (demo && h.hp < 1) h.hp = 1;
    const kb = v3.norm([h.pos[0] - f.pos[0], 0, h.pos[2] - f.pos[2]]);
    h.act = { kind: h.hp <= 0 ? 'dead' : 'hurt', t0: G.t, kb }; h.inv = G.t + 1.1; h.F.release();      // knocked off his feet; they plant again at .25 s
    humSet(false); G.input.charging = false;
    shake(.7, .3); G.flash = .12; G.ca = .012; hitstop(.06); spark(v3.add(h.pos, [0, 1.1, 0]), 12, PAL.danger || '#ff4a2a', 5); sfx('hurt', { x: panOf(h.pos) });
    if (h.hp <= 0) { G.state = 'over'; G.overT = G.t; }
  }
  function throwKunai(f) {
    const h = G.hero, r = f.H.rig(G.t), p = [r.wrR[0], 1.15, r.wrR[2]];
    const lead = v3.add(h.pos, [0, 0, 0]), d = v3.norm([lead[0] - p[0], 0, lead[2] - p[2]]);
    G.projs.push({ pos: p, vel: v3.mul(d, f.K.projSpeed || 13), born: G.t, dead: 0, seed: f.seed + G.t * 100 | 0 });
    sfx('throw', { x: panOf(p) });
  }
  function updProjs() {
    const h = G.hero, ws = h.act.kind === 'ult' ? 0 : h.act.kind === 'charge' ? (D.powers.charge.slow ?? .45) : 1;
    for (const k of G.projs) {
      if (k.dead) { if (k.deflect) { k.pos = v3.add(k.pos, v3.mul(k.vel, -DT * .3)); k.pos[1] = Math.max(0, k.pos[1] - DT * 3); } continue; }
      k.pos = v3.add(k.pos, v3.mul(k.vel, DT * ws));
      if (Math.hypot(k.pos[0] - h.pos[0], k.pos[2] - h.pos[2]) < .45) { k.dead = G.t; hurtHero({ pos: v3.sub(k.pos, k.vel) }); }
      if (G.t - k.born > 1.6 || Math.hypot(k.pos[0], k.pos[2]) > A.radius + 2) { k.dead = G.t; }
    }
  }
  function updFires() {
    for (const F of G.fires) {
      const u = G.t - F.born; if (u < 0 || u > F.dur) continue;
      const h = G.hero, src = F.hand(), wob = F.lvl >= 3 ? Math.sin(u * 9 + F.seed) * .32 : F.lvl === 2 ? Math.sin(u * 7) * .12 : 0;
      const yaw = Math.atan2(F.dir[0], F.dir[2]) + wob, d = [Math.sin(yaw), 0, Math.cos(yaw)];
      const speed = 13 + F.lvl * 3, sv = screenVel(src, d, speed);
      const k = 1 - clamp((u - F.dur * .7) / (F.dur * .3));
      // source: hot, fast; a cooler sheath round it
      for (let i = 0; i < 3; i++) { const j = [(R0() - .5) * .15, (R0() - .5) * .15, (R0() - .5) * .15]; splat(v3.add(src, j), { r: .1 + .035 * F.lvl, heat: (.32 + .1 * F.lvl) * k, vx: sv[0] / (V.k(V.p(src)?.[2] || 10)) * (1 + (R0() - .5) * .3), vy: sv[1] / (V.k(V.p(src)?.[2] || 10)) * (1 + (R0() - .5) * .3) }); }
      // the stream's head, to carry it the full length
      const head = Math.min(F.len, u * speed * .8);
      for (let i = 1; i <= 2; i++) { const p = v3.add(src, v3.mul(d, head * i / 2)); p[1] = 1 + (i / 2) * .1; splat(p, { r: .18 + .07 * F.lvl, heat: .1 * k, vx: sv[0] / V.k(V.p(p)?.[2] || 10) * .4, vy: sv[1] / V.k(V.p(p)?.[2] || 10) * .4 - 1 }); }
      light(v3.add(src, v3.mul(d, .3)), PAL.fire || '#ff8a2a', 2.2 + F.lvl * .6, 2.2, DT * 1.5); light(v3.add(src, v3.mul(d, head * .6)), PAL.fire || '#ff8a2a', 2 + F.lvl * .6, 2.6, DT * 1.5);
      // burn what the fire reaches
      for (const f of G.foes) {
        if (f.dead || f.act.kind === 'burn' || f.act.kind === 'drop' && f.y > 1) continue;
        const rel = [f.pos[0] - F.from[0], f.pos[2] - F.from[2]], uu = rel[0] * d[0] + rel[1] * d[2], off = Math.abs(rel[0] * d[2] - rel[1] * d[0]);
        if (uu > .3 && uu < head && off < .7 + uu * .12 * F.lvl) {
          const last = F.hit.get(f.id) || -9; if (G.t - last < .3) continue; F.hit.set(f.id, G.t);
          f.hp -= F.lvl >= 2 ? 2 : 1; f.flash = 1;
          if (f.hp <= 0) { f.act = { kind: 'burn', t0: G.t, u: 0 }; G.stats.jutsuKills++; sfx('roar', { x: panOf(f.pos), k: .25, d: .4 }); }
          else { f.act = { kind: 'stagger', t0: G.t, kb: [d[0], d[2]] }; }
        }
      }
      if (u < .05) G.fx.decals.push({ kind: 'scorch', x: src[0] + d[0] * 2, z: src[2] + d[2] * 2, r: .8 + F.lvl * .3, seed: F.seed, born: G.t, life: 9, a: .6 });
    }
  }
  function updCuts() {
    const C = G.fx.cuts; for (let i = C.length - 1; i >= 0; i--) {
      const c = C[i]; if (G.t < c.at) continue; C.splice(i, 1);
      const f = c.f; if (f.dead) continue;
      f.hp -= c.dmg; f.flash = 1;
      const p = v3.add(f.pos, [0, 1, 0]);
      spark(p, 14, PAL.chakra, 7, { vx: c.dir[0] * 4, vz: c.dir[2] * 4 }); light(p, PAL.chakra, 6, 2.5, .15); shake(.35, .15);
      if (f.hp <= 0) { kill(f, 'cut', [c.dir[0], c.dir[2]]); hitstop(c.src === 'dash' ? .05 : .03); }
      else { f.act = { kind: 'stagger', t0: G.t, kb: [c.dir[0], c.dir[2]] }; sfx('clink', { x: panOf(p) }); spark(p, 8, PAL.spark || '#ffd9a0', 5); hitstop(.04); }
    }
  }
  function kill(f, how, dir, o = {}) {
    if (f.dead) return; f.dead = G.t; f.deathKind = how; f.deathDir = dir; f.cutAng = Math.atan2(dir[1] || .001, dir[0] || .001) + (hash(f.seed, 3) - .5) * .8;
    G.kills++; G.stats.kills[f.kind] = (G.stats.kills[f.kind] || 0) + 1;
    G.combo++; G.comboT = G.t; G.best = Math.max(G.best, G.combo);
    if (G.hero.act.kind !== 'ult') G.gauge = Math.min(100, G.gauge + (f.K.gauge || 9) + Math.min(6, G.combo));
    const p = v3.add(f.pos, [0, .9, 0]), wood = f.H.D.wood;
    splinters(p, how === 'burn' ? 4 : 6 + (f.K.mass || 1) * 4, how === 'burn' ? '#2a1d15' : wood, dir, how === 'burn' ? 2 : 4.5);
    G.fx.papers.push({ x: p[0], y: 1.6, z: p[2], born: G.t, life: 2.6, seed: f.seed, vx: dir[0] * 1.5, vz: dir[1] * 1.5, burn: how === 'burn' || how === 'ult' });
    if (how !== 'burn') { sfx('crack', { x: panOf(p), k: .8 }); sfx('cut', { x: panOf(p), k: .8 }); glyphPop(D.powers.dash.glyph, v3.add(p, [0, 1.1, 0]), 46, PAL.chakra, .55, { rise: .3, rot: (hash(f.seed, 9) - .5) * .5 }); }
    else { for (let i = 0; i < 8; i++) spark(p, 1, PAL.ember || '#ffa040', 2.5, { up: 3, life: 1.2, g: -1.5 }); }
    for (let i = 0; i < 3; i++) splat(v3.add(f.pos, [(R0() - .5) * .5, .5 + R0(), (R0() - .5) * .5]), { r: .3, smoke: .45, vx: dir[0] * 3, vy: -1.5 });
    if (!o.ult) { const n = G.foes.filter(x => x.dead === G.t).length; if (n >= 3) { impactFrame(1, 2); G.ca = .012; } }
  }
  function waves() {
    if (G.state !== 'play') return;
    const alive = G.foes.filter(f => !f.dead).length;
    if (G.queue.length && G.t > G.spawnT && alive < (A.maxAlive || 9)) { if (spawn(G.queue[0])) G.queue.shift(); G.spawnT = G.t + (A.spawnGap || .45); }
    if (!G.queue.length && alive === 0 && G.hero.act.kind !== 'ult') { if (!G.waveClear) G.waveClear = G.t; if (G.t - G.waveClear > 1) { G.waveClear = 0; nextWave(); } }
  }

  // a body whose planted feet are wider than its pose allows sinks its pelvis until both legs reach (it never stretches
  // a leg, and never slides a foot): a wide stance carried into a tall idle is a lower idle until the feet step in
  function seat(pose, Dz) {
    for (let i = 0; i < 8; i++) {
      const r = rigOf(pose, Dz), over = Math.max(r.legL, r.legR);
      if (over <= .003) return;
      pose.py -= (over + .006) / Dz.build.scale;
    }
  }

  // ---------- the bot (demo, attract) ----------
  function bot() {
    const h = G.hero, B = G.bot; if (G.t < B.next) { if (h.act.kind === 'charge' && G.t > B.releaseAt) { IN.release(); B.next = G.t + .5 + R0() * .4; } return; }
    if (h.act.kind === 'charge') { if (G.t > B.releaseAt) { IN.release(); B.next = G.t + .5; } return; }
    if (!['idle'].includes(h.act.kind)) return;
    const foes = G.foes.filter(f => !f.dead && !(f.act.kind === 'drop' && f.y > 1));
    B.next = G.t + .22 + R0() * .35;
    if (!foes.length) return;
    const P = D.powers.dash;
    if (G.gauge >= 100 && foes.length >= 4) { IN.ult(); B.next = G.t + 3.2; return; }
    // the best line for a dash
    let best = null;
    for (let i = 0; i < 24; i++) {
      const an = i / 24 * TAU, d = [Math.sin(an), 0, Math.cos(an)];
      let n = 0, far = 0;
      for (const f of foes) { const rel = [f.pos[0] - h.pos[0], f.pos[2] - h.pos[2]], u = rel[0] * d[0] + rel[1] * d[2], off = Math.abs(rel[0] * d[2] - rel[1] * d[0]); if (u > .3 && u < P.range - .6 && off < P.width) { n++; far = Math.max(far, u); } }
      const end = v3.add(h.pos, v3.mul(d, far + .9)); if (Math.hypot(end[0], end[2]) > A.radius - .7) n -= .5;
      if (n > 0 && (!best || n > best.n)) best = { n, d, far };
    }
    const threat = foes.some(f => f.act.kind === 'windup' && Math.hypot(f.pos[0] - h.pos[0], f.pos[2] - h.pos[2]) < 2.6);
    const close = foes.filter(f => Math.hypot(f.pos[0] - h.pos[0], f.pos[2] - h.pos[2]) < 2.6).length;
    // a charged power on a cluster when nobody is close
    if (!threat && close <= 1 && foes.length >= 3 && G.t - (B.lastCharge ?? -9) > 5 && R0() < .6) {
      B.lastCharge = G.t;
      const c = foes.reduce((s, f) => [s[0] + f.pos[0] / foes.length, 0, s[2] + f.pos[2] / foes.length], [0, 0, 0]);
      IN.chargeStart(c); B.releaseAt = G.t + D.powers.charge.levelT * (1.2 + R0() * 1.8); B.next = B.releaseAt; return;
    }
    if (best && (best.n >= 2 || threat || R0() < .8)) { IN.dashTo(v3.add(h.pos, v3.mul(best.d, best.far + .9))); return; }
    const n = foes.sort((a, b) => Math.hypot(a.pos[0] - h.pos[0], a.pos[2] - h.pos[2]) - Math.hypot(b.pos[0] - h.pos[0], b.pos[2] - h.pos[2]))[0];
    IN.dashTo(n.pos);
  }

  // ---------- drawing ----------
  function frame() {
    V = camView();
    const VM = mirror(V), VR = scaled(VM, refl.width / W);
    const t = G.t;
    // fluid follows the world: how far a fixed ground point moved on screen since the last frame
    const wp = G.worldPin || (G.worldPin = [0, 0, 0]), pinNow = V.p(wp);
    const shift = G.pinPrev && pinNow ? [pinNow[0] - G.pinPrev[0], pinNow[1] - G.pinPrev[1]] : [0, 0]; G.pinPrev = pinNow;
    const obs = [];
    for (const b of [G.hero, ...G.clones, ...G.foes.filter(f => !f.dead)]) { const r = b.H.rig(t); const c = V.p(r.chest), pe = V.p(r.pelvis); if (!c || !pe) continue; const k = V.k(c[2]); obs.push({ x: (c[0] + pe[0]) / 2, y: (c[1] + pe[1]) / 2, rx: .26 * k, ry: .5 * k }); }
    gpu.step(DT * (render ? 2 : 1) * (G.hitstop > 0 ? .15 : 1), shift, obs);

    // ----- base -----
    bctx.setTransform(1, 0, 0, 1, 0, 0); bctx.clearRect(0, 0, W, H);
    rctx.setTransform(1, 0, 0, 1, 0, 0); rctx.clearRect(0, 0, refl.width, refl.height);
    ectx.setTransform(1, 0, 0, 1, 0, 0); ectx.clearRect(0, 0, W, H);
    for (const d of G.fx.decals) decal(bctx, V, d, t - d.born);
    // shadows (the hero's is sharper; lantern light makes a second, softer one)
    const bodies = [G.hero, ...G.clones.filter(c => !c.gone), ...G.foes];
    for (const b of bodies) { const y = b.y || 0, a = b.dead ? clamp(1 - (t - b.dead) / 1.2) * .4 : .55 * clamp(1 - y / 3.4); if (a > .01) shadow(bctx, V, b.pos[0], b.pos[2], .55 * (b.K?.look?.build?.scale || 1), .38 * (b.K?.look?.build?.scale || 1), a); }
    for (const p of G.fx.debris) if (debrisAt(p, t - p.born).rest) drawSplinter(bctx, V, p, t - p.born, p.col);
    // actors sorted far → near: lanterns, grove, bodies
    const items = [];
    for (const L of lanterns) items.push({ z: V.depth(L.p), f: () => drawLantern(bctx, V, L, t, false), r: () => drawLantern(rctx, VR, L, t, true) });
    for (const g of grove) items.push({ z: V.depth(g.p), f: () => drawStalk(bctx, V, g, t), r: null });
    for (const f of G.foes) items.push({ z: V.depth(f.pos), f: () => drawFoe(bctx, V, f, t, false), r: () => drawFoe(rctx, VR, f, t, true) });
    for (const c of G.clones) if (!c.gone) items.push({ z: V.depth(c.pos), f: () => drawFighter(bctx, V, c.H, t, { rim: PAL.chakra }), r: () => drawFighter(rctx, VR, c.H, t, { rim: PAL.chakra }) });
    const h = G.hero, blink = h.act.kind === 'dash' && h.act.phase === 1;
    const hurtBlink = t < h.inv && h.act.kind !== 'dash' && h.act.kind !== 'ult' && Math.floor(t * 20) % 2 === 0;
    if (!blink) items.push({ z: V.depth(h.pos), f: () => drawFighter(bctx, V, h.H, t, { rim: heroRim(), alpha: hurtBlink ? .55 : 1 }), r: () => drawFighter(rctx, VR, h.H, t, { rim: heroRim() }) });
    items.sort((a, b) => b.z - a.z);
    for (const it of items) { it.f(); if (it.r) it.r(); }
    for (const p of G.fx.debris) if (!debrisAt(p, t - p.born).rest) drawSplinter(bctx, V, p, t - p.born, p.col);
    for (const p of G.fx.papers) drawPaper(bctx, V, p, t);
    drawLeaves(bctx, V, t);

    // ----- emit -----
    drawEmit(ectx, V, t, false);
    rctx.save(); rctx.globalAlpha = .7; drawEmit(rctx, VR, t, true); rctx.restore();

    // ----- lights -----
    const lights = [];
    for (const l of G.fx.lights) { const k = 1 - (t - l.born) / l.life; lights.push({ ...l, i: l.i * k }); }
    if (h.act.kind === 'charge') lights.push({ x: h.pos[0], y: 1, z: h.pos[2], col: PAL.chakra, i: 2.5 + h.act.lvl * 1.5, rad: 2.2 + h.act.lvl * .4 });
    if (h.act.kind === 'dash' || G.clones.length) { const r = h.H.rig(t); lights.push({ x: r.blade.tip[0], y: r.blade.tip[1], z: r.blade.tip[2], col: PAL.chakra, i: 2.5, rad: 1.5 }); }
    for (const L of lanterns) { const fl = .85 + .15 * sn(t * 6 + L.seed, L.seed); lights.push({ x: L.p[0], y: 1.1, z: L.p[2], col: A.lanternCol || '#ffb35a', i: (A.lanternI || 3.2) * fl, rad: 2.4, lantern: true, d: Math.hypot(L.p[0] - G.cam.at[0], L.p[2] - G.cam.at[2]) }); }
    lights.sort((a, b) => (a.lantern ? 1 : 0) - (b.lantern ? 1 : 0) || (a.d || 0) - (b.d || 0));

    const po = { flash: G.flash, ca: G.ca, impact: G.impact, sat: G.sat, radial: G.radial, rc: G.radialC, bloom: A.bloom ?? .85, exposure: A.exposure ?? 1.05, vignette: .75, lift: A.lift, gain: A.gain };
    gpu.render({ base, refl, emit, cam: V, lights, floor: A.floor, post: po, time: t });
    hud.update(G, D);
    G.frame++;
  }
  const heroRim = () => G.hero.act.kind === 'charge' ? PAL.chakra : D.hero.design.rim;

  function drawFoe(ctx, v, f, t, isRefl) {
    if (f.dead) {
      const age = t - f.dead, how = f.deathKind; if (age > 1.6) return;
      const r = f.H.rig(f.dead), cp = v.p(v3.lerp(r.pelvis, r.chest, .55)); if (!cp) return;
      const a = clamp(1 - (age - .9) / .7);
      if (how === 'burn') { ctx.save(); ctx.translate(0, Math.min(1, age / .8) * 30 * v.k(cp[2]) / 100); drawPuppet(ctx, v, f.H, f.dead, { char: 1, alpha: a * .9 }); ctx.restore(); return; }
      // cut in two along a line across the body; the top slides off along the cut and falls, the bottom folds down
      const ang = f.cutAng, n = [-Math.sin(ang), Math.cos(ang)], s = Math.min(age, .7), slide = s * 55 * (1 + age) * v.k(cp[2]) / 90, drop = age * age * 260 * v.k(cp[2]) / 90;
      ctx.save(); ctx.translate(Math.cos(ang) * slide, Math.sin(ang) * slide + drop * .6); ctx.translate(cp[0], cp[1]); ctx.rotate(age * (hash(f.seed, 2) - .5) * 2.4); ctx.translate(-cp[0], -cp[1]);
      drawPuppet(ctx, v, f.H, f.dead, { half: { n, c: cp, keep: -1 }, alpha: a, flash: Math.max(0, 1 - age * 6) }); ctx.restore();
      ctx.save(); ctx.translate(0, Math.min(age, .5) * 26 * v.k(cp[2]) / 90);
      drawPuppet(ctx, v, f.H, f.dead, { half: { n, c: cp, keep: 1 }, alpha: a, flash: Math.max(0, 1 - age * 6) }); ctx.restore();
      return;
    }
    const scale = f.act.kind === 'drop' ? clamp((G.t - f.born) / .3) : 1;
    drawPuppet(ctx, v, f.H, t, { flash: f.flash, glint: f.glint, char: f.char, alpha: scale });
  }

  // ---------- the emit layer ----------
  function drawEmit(ctx, v, t, isRefl) {
    const h = G.hero, F = G.fx, PALc = PAL.chakra;
    // lantern windows
    for (const L of lanterns) drawLanternLight(ctx, v, L, t);
    // puppet strings
    for (const f of G.foes) {
      const age = f.dead ? t - f.dead : 0; if (age > .6) continue;
      const r = f.H.rig(f.dead || t);
      for (const p of [r.head, r.wrL, r.wrR]) {
        const top = [p[0] + sn(t * .3, f.seed) * .3, 16, p[2]], A_ = v.p(p), B = v.p(f.dead ? v3.lerp(top, p, clamp(1 - age * 2.5)) : top);
        if (!A_ || !B) continue; const q = f.dead ? [v.p(v3.lerp(p, top, age * 2.2)) || A_, B] : [A_, B];
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(PAL.string || '#b9a6ff', (f.dead ? .6 * (1 - age / .6) : .5) * (isRefl ? .5 : 1)); ctx.lineWidth = Math.max(1, S * .8); ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); ctx.lineTo(q[1][0], q[1][1]); ctx.stroke(); ctx.restore();
      }
      // the windup's telegraph on the ground
      if (!f.dead && f.act.kind === 'windup' && !isRefl) {
        const K = f.K, k = clamp((t - f.act.t0) / K.windup), col = PAL.danger || '#ff4a2a';
        if (K.attack === 'smash') groundRing(ctx, v, f.pos, (K.reach || 2.2) * (.4 + .6 * k), 2, col, .4 + .5 * k);
        else { const L = K.attack === 'throw' ? 7 : (K.lunge || 1) + (K.reach || 1.4); const d = [Math.sin(f.yaw), 0, Math.cos(f.yaw)], a = v.p(v3.add(f.pos, [0, .03, 0])), b = v.p(v3.add(f.pos, v3.add(v3.mul(d, L * k), [0, .03, 0]))); if (a && b) glowLine(ctx, [a, b], 1.5, col, .3 + .5 * k); }
        const r = f.H.rig(t), tp = v.p(r.blade ? r.blade.tip : r.wrR); if (tp) glow(ctx, tp[0], tp[1], 18 * (1 + k), col, .5 * k);
      }
    }
    // kunai
    for (const k of G.projs) { if (k.dead && !k.deflect) continue; const a = v.p(k.pos), b = v.p(v3.sub(k.pos, v3.mul(v3.norm(k.vel), k.deflect ? .2 : 1.1))); if (!a || !b) continue; glowLine(ctx, [b, a], 1.4, PAL.danger || '#ff4a2a', k.dead ? .3 : .8); glow(ctx, a[0], a[1], 8, PAL.danger || '#ff4a2a', .6); }
    // afterimages: flat silhouettes in the chakra colour (one opaque draw each, then added at the ghost's alpha)
    for (const g of F.ghosts) {
      const age = t - g.born; if (age < 0) continue; const a = (1 - age / g.life) ** 1.5 * .55; if (a <= .01) continue;
      sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.clearRect(0, 0, W, H);
      const k = ctx.canvas.width / W; sctx.setTransform(k, 0, 0, k, 0, 0);
      drawFighter(sctx, isRefl ? mirror(V) : V, g.H, g.t, { flat: true, tone: PALc, noCloth: false });
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(scratch, 0, 0, ctx.canvas.width, ctx.canvas.height, 0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore();
    }
    // the dash lines: a band at chest height that thins and fades, speed lines, crackle while fresh
    for (const s of F.streaks) {
      const age = t - s.born, k = 1 - age / s.life, A_ = v.p(v3.add(s.a, [0, 1, 0])), B = v.p(v3.add(s.b, [0, 1, 0])); if (!A_ || !B) continue;
      const w = (s.ult ? 2.2 : 2.6 + s.hits * .8) * Math.max(.12, k * k) * v.k(A_[2]) / 70;
      const mid = [(A_[0] + B[0]) / 2, (A_[1] + B[1]) / 2];
      ribbon(ctx, [A_, mid, B], w, PALc, k * (s.ult && h.act.kind === 'ult' && G.t - h.act.t0 > 1.6 ? 1.6 : 1), { head: true });
      if (age < .18 && !isRefl) for (let i = 0; i < 3; i++) arc(ctx, A_, B, s.seed + i, t, { amp: .06, n: 14, w: .9, col: PALc, a: (1 - age / .18) * .7 });
      for (let i = 0; i < 4; i++) { const off = (hash(s.seed, i) - .5) * 1.1, y = .3 + hash(s.seed, i + 9) * 1.4; const a = v.p(v3.add(s.a, [0, y, 0])), b = v.p(v3.add(v3.lerp(s.a, s.b, .6 + .4 * hash(s.seed, i + 3)), [off * .2, y, off * .2])); if (a && b) glowLine(ctx, [a, b], .6, PALc, k * .35); }
    }
    // the blade's saber ribbon (only where it moves fast)
    for (const b of [h, ...G.clones]) {
      const S = (b.blade || []).filter(s => t - s.t < .12);
      if (S.length > 2) { let sp = 0; for (let i = 1; i < S.length; i++) sp += v3.dist(S[i].tip, S[i - 1].tip); if (sp > .35) bladeSweep(ctx, v, S.map(s => ({ ...s, age: (t - s.t) / .12 })), PALc, clamp((sp - .35) * 1.5)); }
    }
    // the hero's blade edge glows; charging lights the hands
    { const r = h.H.rig(t), A_ = v.p(r.blade.guard), B = v.p(r.blade.tip); if (A_ && B && h.act.kind !== 'dash' || (h.act.kind === 'dash' && h.act.phase !== 1 && A_ && B)) glowLine(ctx, [A_, B], 1.1, PALc, .55);
      if (h.act.kind === 'charge') { const u = t - h.act.t0, lv = h.act.lvl, hp = v.p(v3.lerp(r.wrL, r.wrR, .5)); if (hp) { glow(ctx, hp[0], hp[1], (26 + lv * 14) * v.k(hp[2]) / 70, PALc, .55 + .1 * Math.sin(u * 30)); if (!isRefl) for (let i = 0; i < 2 + lv; i++) { const an = hash(i, Math.floor(u * 14)) * TAU, rr = (.4 + .3 * lv) * v.k(hp[2]); arc(ctx, hp, [hp[0] + Math.cos(an) * rr, hp[1] + Math.sin(an) * rr * .8], i * 13 + 5, t, { amp: .25, n: 6, w: .8, col: PALc, a: .7 }); } }
        // aim marker on the ground
        if (!isRefl && h.act.aim) { const d = v3.norm([h.act.aim[0] - h.pos[0], 0, h.act.aim[2] - h.pos[2]]), L = D.powers.charge.len[Math.max(0, lv - 1)]; for (let i = 1; i <= 5; i++) { const p0 = v3.add(h.pos, v3.mul(d, L * i / 6)), sideV = [d[2], 0, -d[0]], w = .25 + i * .05; const P = [v3.add(p0, v3.add(v3.mul(sideV, -w), v3.mul(d, -.25))), p0, v3.add(p0, v3.add(v3.mul(sideV, w), v3.mul(d, -.25)))].map(q => v.p([q[0], .03, q[2]])); if (P.every(Boolean)) glowLine(ctx, P, 1.4, D.powers.charge.element === 'fire' ? (PAL.fire || '#ff8a2a') : PALc, .25 + .45 * ((u * 3 - i * .2) % 1 + 1) % 1); } }
      }
    }
    // clones' edges
    for (const c of G.clones) { if (c.gone) continue; const r = c.H.rig(t), A_ = v.p(r.blade.guard), B = v.p(r.blade.tip); if (A_ && B) glowLine(ctx, [A_, B], 1.1, PALc, .6); }
    // lightning lances
    for (const a of F.arcs) { const age = t - a.born, k = 1 - age / a.life, A_ = v.p(a.a), B = v.p(a.b); if (!A_ || !B) continue; for (let i = 0; i < 3; i++) arc(ctx, A_, B, a.seed + i * 7, t, { amp: .12, n: 18, w: a.w * k, col: PALc, a: k, branch: a.branch, hz: 30 }); }
    // sparks: short streaks along their velocity
    for (const s of F.sparks) {
      const age = t - s.born, x = s.x + s.vx * age, y = s.y + s.vy * age - .5 * s.g * age * age, z = s.z + s.vz * age; if (y < 0) continue;
      const a = v.p([x, y, z]), b = v.p([x - s.vx * .025, y - (s.vy - s.g * age) * .025, z - s.vz * .025]); if (!a || !b) continue;
      glowLine(ctx, [b, a], 1.1, s.col, 1 - age / s.life);
    }
    // ground rings
    for (const r of F.rings) { const age = t - r.born, k = age / r.life; groundRing(ctx, v, r.c, lerp(r.R0, r.R1, ease.out(k)), r.w * (1 - k), r.col, (1 - k) * .9); }
    if (isRefl) return;
    // glyph pops
    for (const g of F.glyphs) { const age = t - g.born, k = age / g.life, p = v.p(v3.add(g.p, [0, (g.rise || 0) * age, 0])); if (!p) continue; const sc = age < .08 ? 1.5 - age / .08 * .5 : 1; glyph(ctx, g.text, p[0], p[1], g.size * sc * S, g.col, k < .6 ? 1 : 1 - (k - .6) / .4, { rot: g.rot || 0 }); }
    // impact focus lines while the ultimate holds still
    if (h.act.kind === 'ult') { const u = t - h.act.t0, hp = v.p(v3.add(h.pos, [0, 1, 0])); if (hp && u > .3 && u < .7) focusLines(ctx, W, H, hp, 77, (1 - Math.abs(u - .5) / .2) * .5, PALc); if (hp && u > 1.65 && u < 2.0) focusLines(ctx, W, H, hp, 91 + Math.floor(u * 12), .5, '#ffffff'); }
  }

  // ---------- the arena: lanterns, grove, leaves ----------
  const lanterns = [], grove = [];
  { const n = A.lanterns || 8; for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, r = A.radius + .6; lanterns.push({ p: [Math.cos(a) * r, 0, Math.sin(a) * r], seed: i * 17 + 3, yaw: a }); } }
  { const R = rng(91); const n = A.grove ?? 60; for (let i = 0; i < n; i++) { const a = R() * TAU, r = A.radius + 3 + R() * 6; grove.push({ p: [Math.cos(a) * r, 0, Math.sin(a) * r], h: 7 + R() * 6, w: .05 + R() * .05, lean: [(R() - .5) * .25, (R() - .5) * .25], seed: i }); } }
  // a stone lantern: pedestal, post, platform, firebox, roof — each a box with its visible faces shaded by the moon
  function prism(ctx, v, c, y0, y1, w0, w1, col, k = 1, yaw = 0) {
    const cs = Math.cos(yaw), sn_ = Math.sin(yaw), at = (dx, y, dz) => [c[0] + dx * cs - dz * sn_, y, c[2] + dx * sn_ + dz * cs];
    const B = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const lo = B.map(([x, z]) => at(x * w0, y0, z * w0)), hi = B.map(([x, z]) => at(x * w1, y1, z * w1));
    const faces = [];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, n = v3.norm(v3.cross(v3.sub(hi[i], lo[i]), v3.sub(lo[j], lo[i]))); faces.push({ q: [lo[i], lo[j], hi[j], hi[i]], n: v3.mul(n, -1) }); }
    faces.push({ q: hi, n: [0, 1, 0] });
    const moon = v3.norm([-.5, .8, -.4]);
    for (const f of faces) { const mid = f.q.reduce((s, p) => v3.add(s, v3.mul(p, .25)), [0, 0, 0]); if (!v.faces(mid, f.n)) continue; const P = f.q.map(p => v.p(p)); if (P.some(x => !x)) continue; const l = clamp(.35 + v3.dot(f.n, moon) * .5, .15, 1) * k; ctx.fillStyle = mix('#07090c', col, l); ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); for (const p of P) ctx.lineTo(p[0], p[1]); ctx.closePath(); ctx.fill(); ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = .8; ctx.stroke(); }
  }
  function drawLantern(ctx, v, L, t, isRefl) {
    const s = A.lanternLook || {}, col = s.stone || '#545a64', p = L.p, yw = L.yaw;
    prism(ctx, v, p, 0, .16, .34, .3, col, .8, yw); prism(ctx, v, p, .16, .7, .1, .085, col, .9, yw); prism(ctx, v, p, .7, .8, .27, .27, col, 1, yw);
    prism(ctx, v, p, .8, 1.18, .19, .19, '#2a2a2e', 1, yw);
    prism(ctx, v, p, 1.18, 1.3, .42, .38, col, .85, yw); prism(ctx, v, p, 1.3, 1.52, .38, .04, col, .8, yw);
  }
  function drawLanternLight(ctx, v, L, t) {
    const p = v.p([L.p[0], 1.01, L.p[2]]); if (!p) return; const k = v.k(p[2]), fl = .85 + .15 * sn(t * 6 + L.seed, L.seed);
    glow(ctx, p[0], p[1], .55 * k, A.lanternCol || '#ffb35a', .4 * fl);
    // the paper windows facing the lens
    const cs = Math.cos(L.yaw), snn = Math.sin(L.yaw), rot = (x, z) => [x * cs - z * snn, x * snn + z * cs];
    for (const [ax, az] of [[0, -.195], [.195, 0], [0, .195], [-.195, 0]]) { const [dx, dz] = rot(ax, az), c = [L.p[0] + dx, 1.0, L.p[2] + dz]; if (!v.faces(c, [dx * 5, 0, dz * 5])) continue; const tg = rot(az ? 1 : 0, ax ? 1 : 0); const q = [[-.11, .86], [.11, .86], [.11, 1.12], [-.11, 1.12]].map(([a, y]) => v.p([c[0] + tg[0] * a, y, c[2] + tg[1] * a])); if (q.some(x => !x)) continue; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(A.lanternCol || '#ffb35a', .85 * fl); ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); for (const x of q) ctx.lineTo(x[0], x[1]); ctx.closePath(); ctx.fill(); ctx.restore(); }
  }
  function drawStalk(ctx, v, g, t) {
    const sway = sn(t * .35, g.seed) * .25, top = [g.p[0] + g.lean[0] * g.h + sway, g.h, g.p[2] + g.lean[1] * g.h], a = v.p(g.p), b = v.p(top); if (!a || !b) return;
    const k = v.k(a[2]), dd = Math.hypot(g.p[0] - G.cam.at[0], g.p[2] - G.cam.at[2]), fog = clamp((dd - A.radius) / 12);
    ctx.strokeStyle = mix(A.groveCol || '#1b2a24', A.floor.fog, fog * .85); ctx.lineWidth = Math.max(1, g.w * k); ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    ctx.strokeStyle = mix('#3c5146', A.floor.fog, fog * .85); ctx.lineWidth = Math.max(1, g.w * k * 1.3);
    for (let i = 1; i < 7; i++) { const u = i / 7, q = v.p(v3.lerp(g.p, top, u)); if (!q) continue; ctx.beginPath(); ctx.moveTo(q[0] - g.w * k * .7, q[1]); ctx.lineTo(q[0] + g.w * k * .7, q[1]); ctx.stroke(); }
  }
  function drawPaper(ctx, v, p, t) {
    const age = t - p.born, fall = Math.min(1.6, age * .55 + .15 * Math.sin(age * 5 + p.seed)), x = p.x + p.vx * Math.min(age, 1) + Math.sin(age * 3 + p.seed) * .3, z = p.z + p.vz * Math.min(age, 1), y = Math.max(.01, p.y - fall);
    const q = v.p([x, y, z]); if (!q) return; const k = v.k(q[2]), a = clamp(1 - (age - 2) / .6);
    const burn = p.burn ? clamp(age / 1.2) : 0;
    ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(Math.sin(age * 4 + p.seed) * .9); ctx.scale(1, .55 + .45 * Math.abs(Math.sin(age * 6 + p.seed)));
    ctx.globalAlpha = a * (1 - burn * .9); ctx.fillStyle = mix(D.foeLook?.paper || PUPPET.paper, '#2a1a10', burn); ctx.fillRect(-.05 * k, -.1 * k, .1 * k, .2 * k);
    ctx.strokeStyle = rgba(D.foeLook?.glyph || PUPPET.glyph, .8); ctx.lineWidth = Math.max(.6, .008 * k); ctx.beginPath(); ctx.arc(0, -.04 * k, .025 * k, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  const leafR = rng(5), leaves = Array.from({ length: A.leaves ?? 26 }, (_, i) => ({ x: (leafR() - .5) * 30, z: (leafR() - .5) * 30, y0: 2 + leafR() * 8, sp: .35 + leafR() * .4, seed: i, col: (A.leafCols || ['#b8432c', '#d0702e', '#8f2f24'])[i % 3], ph: leafR() * 50 }));
  function drawLeaves(ctx, v, t) {
    for (const L of leaves) {
      const cyc = 10 / L.sp, u = ((t + L.ph) % cyc) / cyc, y = L.y0 * (1 - u) + .02, x = L.x + Math.sin(t * .8 + L.seed) * .6 + G.cam.at[0] * .0 + u * 2, z = L.z + Math.cos(t * .6 + L.seed) * .4;
      const wx = ((x - G.cam.at[0] + 15) % 30 + 30) % 30 - 15 + G.cam.at[0], wz = ((z - G.cam.at[2] + 15) % 30 + 30) % 30 - 15 + G.cam.at[2];
      const q = v.p([wx, y, wz]); if (!q) continue; const k = v.k(q[2]), s = .06 * k, flip = Math.sin(t * 5 + L.seed * 3);
      ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(t * 1.3 + L.seed); ctx.scale(1, .3 + .7 * Math.abs(flip)); ctx.globalAlpha = .85 * clamp(u * 10) * clamp((1 - u) * 20);
      ctx.fillStyle = flip > 0 ? L.col : mix(L.col, '#000', .35); ctx.beginPath(); for (let i = 0; i < 5; i++) { const an = i / 5 * TAU - Math.PI / 2, r = i % 2 ? s * .55 : s; ctx.lineTo(Math.cos(an) * r, Math.sin(an) * r); ctx.lineTo(Math.cos(an + .63) * s * .3, Math.sin(an + .63) * s * .3); } ctx.closePath(); ctx.fill(); ctx.restore();
    }
  }
  function hullOf(pts) { const p = pts.filter(Boolean).map(q => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p; const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = []; for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); } for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); } return lo.slice(0, -1).concat(up.slice(0, -1)); }

  // ---------- loop and contract ----------
  reset(seed); V = camView();
  let last = performance.now(), acc = 0, fpsS = [];
  function loop(now) {
    const dt = Math.min(.1, (now - last) / 1000); last = now; acc += dt; let n = 0;
    while (acc >= DT && n < 6) { update(); acc -= DT; n++; }
    if (n === 6) acc = 0;
    const t0 = performance.now(); frame(); fpsS.push(performance.now() - t0); if (fpsS.length > 120) fpsS.shift();
    requestAnimationFrame(loop);
  }
  // the contract: window.game + step() for render/check
  const api = {
    get G() { return G; }, D, IN, reset, update, frame, V: () => V, W: () => W, H: () => H,
    step(frames = 1, sub = 2) { for (let i = 0; i < frames; i++) { for (let j = 0; j < sub; j++) update(); frame(); } return G.t; },
    sim(seconds) { const n = Math.round(seconds / DT); for (let i = 0; i < n; i++) update(); return G.t; },
    hashState() { let s = `${G.t.toFixed(3)}|${G.kills}|${G.wave}|${G.gauge.toFixed(2)}|${G.hero.hp}|`; s += G.hero.pos.map(x => x.toFixed(3)).join(','); for (const f of G.foes) s += `|${f.id}:${f.kind}:${f.pos[0].toFixed(3)},${f.pos[2].toFixed(3)}:${f.act.kind}`; let h = 0; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(16); },
    limits() { const out = []; const h = G.hero; const r = h.H.rig(G.t); out.push(...limitsOf(h.H.pose(G.t), r, h.H.D).map(x => `hero (${h.act.kind}): ` + x)); for (const f of G.foes) { if (f.dead || f.y > .01) continue; out.push(...limitsOf(f.H.pose(G.t), f.H.rig(G.t), f.H.D).map(x => `${f.kind} (${f.act.kind}): ` + x)); } return out; },
    // for check.mjs: every body on the ground this tick — root, act, and each foot (planted where in the world, where the rig put the ankle)
    motion() {
      const out = [], t = G.t;
      const body = (who, b) => {
        if (!b || b.dead || b.gone || (b.y || 0) > .001 || !b.F) return;
        const r = b.H.rig(t), ft = [];
        for (const [A, ank] of [[b.F.L, r.ankL], [b.F.R, r.ankR]]) ft.push({ planted: !b.F.free && !A.sw, w: A.w && [...A.w], ank: [ank[0], ank[2]], ay: ank[1] });
        out.push({ who, id: b.id ?? who, act: b.act?.kind || 'clone', x: b.pos[0], z: b.pos[2], free: b.F.free, feet: ft, pose: b.pose && { py: b.pose.py || 0, arch: b.pose.arch || 0, hp: b.pose.hp || 0 } });
      };
      body('hero', G.hero); G.clones.forEach((c, i) => body('clone' + i, c)); for (const f of G.foes) body(f.kind, f);
      return out;
    },
    sound: () => SOUND,
    // the clip's track: every sound logged from game time `from` for `seconds` → base64 WAV (+ peak, for check.mjs)
    async audio(from, seconds) {
      const r = await renderAudio(SOUND.map(e => ({ ...e, t: e.t - from })), seconds);
      let bin = ''; for (let i = 0; i < r.wav.length; i += 0x8000) bin += String.fromCharCode.apply(null, r.wav.subarray(i, i + 0x8000));
      return { b64: btoa(bin), peak: r.peak, nan: r.nan, events: SOUND.filter(e => e.t >= from && e.t < from + seconds).length };
    },
    frameMs: () => fpsS.reduce((a, b) => a + b, 0) / (fpsS.length || 1),
    lights: () => lanterns.length,
  };
  window.game = api;
  window.FPS = 30; window.DURATION = +(Q.get('dur') || 60);
  if (!render) requestAnimationFrame(loop); else { frame(); }
  window.__ready = true;
  return api;
}

// ---------- HUD (DOM) ----------
function makeHud(root, D, o) {
  const el = document.createElement('div'); el.className = 'fsa-hud'; root.appendChild(el);
  const T = D.text || {};
  el.innerHTML = `
  <div class="fsa-top"><div class="fsa-stats"><span class="fsa-wave"></span><span class="fsa-kills"></span><span class="fsa-combo"></span></div><div class="fsa-hp"></div></div>
  <div class="fsa-banner"></div>
  <div class="fsa-title"><div class="fsa-kanji">${D.title.kanji || ''}</div><div class="fsa-name">${D.title.name}</div><div class="fsa-sub">${D.title.sub || ''}</div><div class="fsa-start">${T.start || 'Tap to start'}</div><div class="fsa-help">${T.help || ''}</div></div>
  <button class="fsa-ult" aria-label="${D.powers.ult.name}"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" class="bg"/><circle cx="50" cy="50" r="44" class="fg" pathLength="100"/></svg><span>${D.powers.ult.glyph}</span><small>${D.powers.ult.name}</small></button>
  <div class="fsa-hint">${T.hint || ''}</div>
  <div class="fsa-mark">${D.mark || ''}</div>`;
  const $ = s => el.querySelector(s);
  const st = document.createElement('style'); st.textContent = HUD_CSS(D); document.head.appendChild(st);
  if (o.render) el.classList.add('render');
  const ultBtn = $('.fsa-ult'), fg = $('.fsa-ult .fg');
  let lastKey = '';
  return {
    ultBtn,
    update(G, D) {
      const key = [G.state, G.wave, G.kills, G.combo, G.hero.hp, Math.round(G.gauge), G.banner && Math.floor((G.t - G.banner.born) * 10)].join('|'); if (key === lastKey) return; lastKey = key;
      el.classList.toggle('title', G.state === 'title'); el.classList.toggle('over', G.state === 'over');
      $('.fsa-wave').textContent = `${(D.text?.wave || 'WAVE')} ${G.wave}`; $('.fsa-kills').textContent = `${G.kills} ${(D.text?.kills || 'down')}`;
      $('.fsa-combo').textContent = G.combo > 1 ? `${G.combo} ${(D.text?.combo || 'chain')}` : ''; $('.fsa-combo').classList.toggle('on', G.combo > 1);
      $('.fsa-hp').innerHTML = Array.from({ length: D.hero.hp || 5 }, (_, i) => `<i class="${i < G.hero.hp ? 'on' : ''}"></i>`).join('');
      fg.style.strokeDashoffset = 100 - G.gauge; ultBtn.classList.toggle('ready', G.gauge >= 100);
      const b = G.banner, bt = b ? G.t - b.born : 9, ban = $('.fsa-banner');
      if (G.state === 'over') { ban.textContent = D.text?.over || 'DEFEATED · tap to retry'; ban.style.opacity = 1; }
      else { ban.textContent = b ? b.text : ''; ban.style.opacity = bt < 1.8 ? Math.min(1, bt * 4, (1.8 - bt) * 3) : 0; }
    },
  };
}
const HUD_CSS = D => `
.fsa-out{position:absolute;inset:0;touch-action:none;display:block}
.fsa-hud{position:absolute;inset:0;pointer-events:none;font:600 14px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif;color:#e8eef5;letter-spacing:.04em;text-shadow:0 1px 6px rgba(0,0,0,.6)}
.fsa-top{position:absolute;left:16px;right:16px;top:14px;display:flex;justify-content:space-between;align-items:flex-start}
.fsa-stats{display:flex;gap:14px;align-items:baseline}.fsa-wave{font-weight:800;color:${D.palette.chakra}}.fsa-kills{opacity:.85}
.fsa-combo{font-weight:900;font-size:18px;color:#fff;opacity:0;transform:scale(.9);transition:all .12s}.fsa-combo.on{opacity:1;transform:scale(1)}
.fsa-hp{display:flex;gap:6px}.fsa-hp i{width:18px;height:6px;border-radius:3px;background:rgba(255,255,255,.18)}.fsa-hp i.on{background:${D.palette.chakra};box-shadow:0 0 8px ${D.palette.chakra}}
.fsa-banner{position:absolute;left:0;right:0;top:20%;text-align:center;font-size:clamp(22px,4vw,44px);font-weight:900;letter-spacing:.35em;opacity:0;color:#fff}
.fsa-title{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;background:radial-gradient(ellipse at center,rgba(0,0,0,.05),rgba(0,0,0,.55))}
.fsa-hud.title .fsa-title{display:flex}.fsa-hud.title .fsa-top,.fsa-hud.title .fsa-hint{opacity:0}
.fsa-kanji{font:900 clamp(64px,12vw,150px)/1 "Noto Serif CJK JP","Hiragino Mincho ProN","Yu Mincho",serif;color:#fff;text-shadow:0 0 30px ${D.palette.chakra},0 0 4px ${D.palette.chakra}}
.fsa-name{font-size:clamp(22px,3.4vw,38px);font-weight:900;letter-spacing:.6em;margin:10px 0 4px .6em}.fsa-sub{opacity:.75;font-weight:500;letter-spacing:.2em}
.fsa-start{margin-top:28px;font-weight:800;letter-spacing:.3em;animation:fsaP 1.6s infinite}.fsa-help{margin-top:14px;max-width:520px;text-align:center;opacity:.7;font-weight:500;font-size:12.5px;line-height:1.6;padding:0 20px}
@keyframes fsaP{50%{opacity:.35}}
.fsa-ult{position:absolute;right:18px;bottom:18px;width:84px;height:84px;border:0;border-radius:50%;background:rgba(10,14,22,.55);color:#fff;pointer-events:auto;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0}
.fsa-ult svg{position:absolute;inset:0;transform:rotate(-90deg)}.fsa-ult circle{fill:none;stroke-width:6}.fsa-ult .bg{stroke:rgba(255,255,255,.12)}.fsa-ult .fg{stroke:${D.palette.chakra};stroke-dasharray:100;stroke-dashoffset:100;stroke-linecap:round}
.fsa-ult span{font:900 30px/1 "Noto Serif CJK JP","Hiragino Mincho ProN",serif;position:relative}.fsa-ult small{position:relative;font-size:9px;letter-spacing:.12em;opacity:.8;margin-top:3px}
.fsa-ult.ready{box-shadow:0 0 24px ${D.palette.chakra};animation:fsaP 1s infinite}
.fsa-hint{position:absolute;left:16px;bottom:16px;max-width:60%;font-weight:500;font-size:12px;opacity:.7}
.fsa-mark{position:absolute;left:0;right:0;bottom:10px;text-align:center;font-weight:600;font-size:13px;letter-spacing:.12em;opacity:0}
.fsa-hud.render .fsa-mark{opacity:.75}.fsa-hud.render .fsa-hint{opacity:0}
.fsa-hud.over .fsa-banner{opacity:1}
@media (max-width:600px){.fsa-ult{width:72px;height:72px}.fsa-hint{display:none}}
`;
