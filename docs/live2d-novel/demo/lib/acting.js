// live2d-novel · acting.js: the director for one character. Turns the story's cues (expression, gaze,
// gesture, line of dialogue) plus a living idle into rig params for any time t.
// The idle grammar follows live2d-forge's acting_director (MIT © 2026 Peng Xiao): a breath that is not a
// sine (inhale 32 % · hold 10 % · exhale 46 % · pause 12 % of 4.2 s), micro-saccades every 1.8–4 s,
// blinks drawn as frames (half → closed → half), never tweened. Everything is seeded: no Math.random.
//
// Cues (story seconds): { t, expr } · { t, look: [x, y] | 'front' | 'left' | 'right' | 'down' | 'away' | 'up' }
//   { t, act: 'nod'|'nod2'|'shake'|'startle'|'sigh'|'laugh'|'tilt'|'lean'|'turn'|'down'|'reset', amt?, dir? }
//   { t0, t1, speak: 'text', cps? }

import { E, clamp, lerp, smooth, noise, keys } from './principles.js';
import { Springs, STEP } from './physics.js';

export function rng(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// breath: 0 (empty) .. 1 (full), the forge's four-phase cycle
export function breathWave(t, period = 4.2, phase = 0) {
  const u = ((t / period + phase) % 1 + 1) % 1;
  if (u < 0.32) return E.sine(u / 0.32);
  if (u < 0.42) return 1;
  if (u < 0.88) return 1 - E.inOut((u - 0.42) / 0.46);
  return 0;
}

const PASSING = ['surprised'];   // moods that do not hold: they settle back to neutral on their own
const LOOK = { front: [0, 0], left: [-0.8, 0.05], right: [0.8, 0.05], down: [0, 0.8], up: [0, -0.7], away: [-0.9, 0.35] };

// gestures: f(u seconds since start, amt, dir) -> additive deltas; dur in seconds
export const ACTS = {
  nod: { dur: 0.8, f: (u, a = 1) => ({ pitch: a * (u < 0.1 ? -1.6 * E.out(u / 0.1) : u < 0.27 ? lerp(-1.6, 6.5, E.inOut((u - 0.1) / 0.17)) : u < 0.47 ? lerp(6.5, -1, E.inOut((u - 0.27) / 0.2)) : lerp(-1, 0, E.inOut((u - 0.47) / 0.33))), bob: a * (u > 0.12 && u < 0.4 ? 1.2 * Math.sin(Math.PI * (u - 0.12) / 0.28) : 0) }) },
  nod2: { dur: 1.1, f: (u, a = 1) => ({ pitch: a * (u < 0.5 ? ACTS.nod.f(u * 1.55, 0.8).pitch : ACTS.nod.f((u - 0.5) * 1.3, 0.6).pitch) }) },
  shake: { dur: 1.0, f: (u, a = 1) => ({ yaw: a * 7 * Math.sin(u / 1.0 * Math.PI * 4) * (1 - E.in(u / 1.0)) * smooth(u / 0.08), pitch: a * 1.5 * smooth(u / 0.2) * (1 - smooth((u - 0.7) / 0.3)) }) },
  startle: { dur: 1.1, f: (u, a = 1, d = 1) => {
    // a flinch: a 2-frame dip, a 4-frame jolt up and toward the sound, then a long settle
    const ant = u < 0.07 ? E.out(u / 0.07) : 1 - E.out3((u - 0.07) / 0.1);
    const up = u < 0.07 ? 0 : u < 0.21 ? E.out3((u - 0.07) / 0.14) : 1 - E.inOut((u - 0.21) / 0.89) * 0.75;
    return { bob: a * (-2 * Math.max(0, ant) * (u < 0.17 ? 1 : 0) + 4 * up), pitch: a * (1.6 * (u < 0.07 ? E.out(u / 0.07) : 0) - 4 * up), yaw: a * d * 4.5 * up, lean: -a * d * 0.7 * up };
  } },
  sigh: { dur: 2.6, f: (u, a = 1) => {
    const inh = u < 0.9 ? E.sine(u / 0.9) : u < 1.1 ? 1 : 1 - E.inOut((u - 1.1) / 1.5);
    return { breathAdd: a * 0.9 * inh, pitch: a * 4 * smooth((u - 1.0) / 0.9) * (1 - smooth((u - 2.0) / 0.6)), bob: a * (-1.2 * inh + 1.5 * smooth((u - 1.1) / 1.0) * (1 - smooth((u - 2.1) / 0.5))), eyes: u > 1.1 && u < 2.3 ? 'half' : null };
  } },
  laugh: { dur: 1.2, f: (u, a = 1) => ({ bob: a * 1.6 * Math.abs(Math.sin(u * Math.PI * 4.2)) * (1 - E.in(u / 1.2)), pitch: a * (-2.5 * smooth(u / 0.15) * (1 - smooth((u - 0.9) / 0.3))), roll: a * 1.5 * Math.sin(u * Math.PI * 2.1) * (1 - u / 1.2) }) },
};
// holds: set a pose that stays until the next hold or 'reset' (keyed with anticipation + settle)
const HOLDS = {
  tilt: (a = 1, d = 1) => ({ roll: 6 * a * d, yaw: 2 * a * d, pitch: 1.5 * a }),
  lean: (a = 1, d = 1) => ({ lean: -2.2 * a * d, bodyTurn: 0.8 * a * d, pitch: 2 * a, yaw: 4 * a * d }),
  turn: (a = 1, d = -1) => ({ yaw: 14 * a * d, bodyTurn: 0.9 * a * d, roll: -2 * a * d }),
  down: (a = 1) => ({ pitch: 8 * a, roll: 1.5 * a }),
  up: (a = 1) => ({ pitch: -6 * a }),
  reset: () => ({}),
};
const HOLD_CH = ['yaw', 'pitch', 'roll', 'lean', 'bodyTurn'];

export class Actor {
  constructor(rig, { seed = 1, wind = 0, side = 0 } = {}) {
    this.rig = rig; this.seed = seed; this.wind = wind; this.side = side;
    this.cues = []; this.springs = new Springs(undefined, rig.L.face.w / 280);
    this.simT = 0; this._dirty = true;
  }
  cue(c) { this.cues.push(c); this._dirty = true; return this; }
  setCues(list) { this.cues = list.slice(); this._dirty = true; }

  // ---------------------------------------------------------------- precompute from cues
  _build() {
    const C = [...this.cues].sort((a, b) => (a.t ?? a.t0) - (b.t ?? b.t0));
    // expressions: swap at the closed frame of a blink that starts just before the cue
    this.exprs = [{ t: -1e9, e: 'neutral' }];
    this.forcedBlinks = [];
    for (const c of C) if (c.expr !== undefined) {
      const quick = c.expr === 'surprised' || c.expr === 'happy' || c.cut;
      if (quick) this.exprs.push({ t: c.t, e: c.expr });
      else { this.forcedBlinks.push(c.t - 0.07); this.exprs.push({ t: c.t + 0.02, e: c.expr }); }
      // a passing mood (a gasp) settles back to neutral by itself, with a blink: 2 s after it starts, or 1 s after the
      // line it is said with ends, unless another expression comes first
      if (PASSING.includes(c.expr)) {
        let end = c.t + 2.0;
        for (const sp of C) if (sp.speak && sp.t0 <= c.t + 0.3 && sp.t1 > c.t) end = Math.max(end, sp.t1 + 1.0);
        if (!C.some(d => d.expr !== undefined && d.t > c.t && d.t <= end)) { this.forcedBlinks.push(end - 0.07); this.exprs.push({ t: end + 0.02, e: 'neutral' }); }
      }
    }
    this.exprs.sort((a, b) => a.t - b.t);
    // gaze targets with the eyes leading and the head following
    this.looks = [{ t: -1e9, v: [0, 0] }];
    for (const c of C) if (c.look !== undefined) {
      const v = typeof c.look === 'string' ? LOOK[c.look] : c.look;
      const prev = this.looks[this.looks.length - 1].v;
      if (Math.hypot(v[0] - prev[0], v[1] - prev[1]) > 0.55) this.forcedBlinks.push(c.t + 0.02);
      this.looks.push({ t: c.t, v });
    }
    // holds: keyed channel track
    const hk = [{ t: -1, e: 'inOut', yaw: 0, pitch: 0, roll: 0, lean: 0, bodyTurn: 0 }];
    let cur = { yaw: 0, pitch: 0, roll: 0, lean: 0, bodyTurn: 0 };
    this.acts = [];
    for (const c of C) if (c.act) {
      if (ACTS[c.act]) this.acts.push({ t: c.t, a: ACTS[c.act], amt: c.amt ?? 1, dir: c.dir ?? 1 });
      else if (HOLDS[c.act]) {
        const tgt = { yaw: 0, pitch: 0, roll: 0, lean: 0, bodyTurn: 0, ...HOLDS[c.act](c.amt ?? 1, c.dir ?? (c.act === 'turn' ? -1 : 1)) };
        // timing by weight: the further the pose travels (lean moves the whole body, so it counts 3×), the longer;
        // letting go of a pose (reset) is slower than taking it
        let big = 0; for (const k of HOLD_CH) big = Math.max(big, Math.abs(tgt[k] - cur[k]) * (k === 'lean' ? 3 : k === 'bodyTurn' ? 4 : 1));
        const dur = c.dur ?? clamp(0.42 + 0.06 * big, 0.55, 1.3) * (c.act === 'reset' ? 1.3 : 1);
        // anticipation: a small move the other way, then the pose, a little past it, settle
        const ant = {}, over = {};
        for (const k of HOLD_CH) { ant[k] = cur[k] - (tgt[k] - cur[k]) * 0.08; over[k] = tgt[k] + (tgt[k] - cur[k]) * 0.07; }
        hk.push({ t: c.t, e: 'inOut', ...cur }, { t: c.t + dur * 0.22, e: 'out', ...ant }, { t: c.t + dur * 0.8, e: 'inOut', ...over }, { t: c.t + dur * 1.35, e: 'inOut', ...tgt });
        cur = tgt;
      }
    }
    this.hold = keys(hk);
    // speech: mouth frames from the text
    this.speech = [];
    for (const c of C) if (c.speak) this.speech.push({ t0: c.t0, t1: c.t1, frames: mouthFrames(c.speak, c.t0, c.t1, c.cps) });
    // blinks: seeded schedule + forced
    const r = rng(this.seed * 7919 + 13), bl = [];
    for (let t = 0.6 + r() * 2; t < 3600; ) { bl.push(t); if (r() < 0.15) bl.push(t + 0.32); t += 2.5 + r() * 3.0; if (bl.length > 4000) break; }
    for (const f of this.forcedBlinks) { for (let i = bl.length - 1; i >= 0; i--) if (Math.abs(bl[i] - f) < 0.6) bl.splice(i, 1); bl.push(f); }
    this.blinks = bl.sort((a, b) => a - b);
    // saccades: every 1.8–4 s a small jump around the gaze target
    const rs = rng(this.seed * 104729 + 7), sc = [{ t: 0, v: [0, 0] }];
    for (let t = 1 + rs() * 2; t < 3600; t += 1.8 + rs() * 2.2) sc.push({ t, v: [(rs() - 0.5) * 0.26, (rs() - 0.5) * 0.16] });
    this.saccades = sc;
    this._dirty = false;
  }

  _at(list, t) { let lo = 0, hi = list.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (list[m].t <= t) lo = m; else hi = m - 1; } return lo; }

  exprAt(t) { return this.exprs[this._at(this.exprs, t)].e; }

  eyesAt(t, expr) {
    if (expr === 'happy') return 'open';               // its eyes are already shut
    // a blink: half 0.05 s, closed 0.09 s, half 0.07 s (2 · 3 · 2 frames at 30 fps)
    const b = this.blinks; let lo = 0, hi = b.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (b[m] <= t) lo = m; else hi = m - 1; }
    for (const s of [b[lo], b[lo - 1]]) {
      if (s === undefined) continue; const d = t - s;
      if (d >= 0 && d < 0.05) return 'half';
      if (d >= 0.05 && d < 0.14) return 'closed';
      if (d >= 0.14 && d < 0.21) return 'half';
    }
    return 'open';
  }

  // gaze: eyes jump fast (60 ms), the head follows later and slower
  gazeAt(t) {
    const L = this.looks, i = this._at(L, t), a = L[Math.max(0, i - 1)].v, b = L[i].v, t0 = L[i].t;
    const eyeU = E.out((t - t0) / 0.07), headU = E.inOut((t - t0 - 0.12) / 0.55);
    const eye = [lerp(a[0], b[0], eyeU), lerp(a[1], b[1], eyeU)], head = [lerp(a[0], b[0], headU), lerp(a[1], b[1], headU)];
    const S = this.saccades, j = this._at(S, t), sa = S[Math.max(0, j - 1)].v, sb = S[j].v, su = E.out((t - S[j].t) / 0.05);
    eye[0] += lerp(sa[0], sb[0], su); eye[1] += lerp(sa[1], sb[1], su);
    return { eye, head };
  }

  mouthAt(t) {
    for (const s of this.speech) if (t >= s.t0 && t < s.t1 + 0.2) {
      const f = s.frames; let k = 'rest';
      for (let i = 0; i < f.length && f[i].t <= t; i++) k = f[i].m;
      return k;
    }
    return 'rest';
  }
  speakingAt(t) { return this.speech.some(s => t >= s.t0 && t < s.t1); }

  // base pose (no physics): T story time for cues, w world time for the idle
  base(T, w = T) {
    if (this._dirty) this._build();
    const s = this.seed, expr = this.exprAt(T);
    const g = this.gazeAt(T);
    const locked = expr !== 'neutral' && expr !== 'shy';
    const h = this.hold(T);
    // idle: slow wandering, a breath, a weight shift now and then
    const idle = {
      yaw: 1.4 * noise(w * 0.13, s) + 0.5 * noise(w * 0.41, s + 3),
      pitch: 0.9 * noise(w * 0.11, s + 5) + 0.3 * noise(w * 0.37, s + 9),
      roll: 1.1 * noise(w * 0.09, s + 11),
      lean: 0.45 * noise(w * 0.05, s + 17),
    };
    const P = {
      yaw: h.yaw + idle.yaw + g.head[0] * 9, pitch: h.pitch + idle.pitch + g.head[1] * 6, roll: h.roll + idle.roll,
      lean: h.lean + idle.lean, bodyTurn: h.bodyTurn + g.head[0] * 0.25,
      breath: breathWave(w, 4.2, (s % 7) / 7), bob: 0,
      eyeX: locked ? 0 : clamp(g.eye[0] - g.head[0] * 0.35, -1, 1), eyeY: locked ? 0 : clamp(g.eye[1] - g.head[1] * 0.3, -1, 1),
    };
    // speech: a small accent on stressed syllables
    if (this.speakingAt(T)) for (const sp of this.speech) if (T >= sp.t0 && T < sp.t1) {
      for (const f of sp.frames) if (f.stress && T >= f.t && T < f.t + 0.35) { const u = (T - f.t) / 0.35; P.pitch += 1.4 * Math.sin(Math.PI * u) * (1 - u * 0.3); }
    }
    let eyesOverride = null;
    for (const a of this.acts) {
      const u = T - a.t; if (u < 0 || u > a.a.dur) continue;
      const d = a.a.f(u, a.amt, a.dir);
      for (const k in d) if (k === 'breathAdd') P.breath += d[k]; else if (k === 'eyes') { if (d[k]) eyesOverride = d[k]; } else P[k] = (P[k] || 0) + d[k];
    }
    // joint limits: layered acting (a look, a hold, idle, an accent) can add up past what a flat painting
    // can turn; a soft limit keeps small angles exact and bends big sums under the limit
    const soft = (x, L) => L * Math.tanh(x / L);
    P.yaw = soft(P.yaw, 16);
    P.pitch = soft(P.pitch, P.pitch < 0 ? 6 : 11);   // a painted chin lifts less than it drops
    P.roll = soft(P.roll, 9); P.lean = soft(P.lean, 3.6); P.bodyTurn = soft(P.bodyTurn, 2.3);
    let eyes = this.eyesAt(T, expr);
    if (eyesOverride && eyes === 'open') eyes = eyesOverride;
    return { P, vis: { expr, eyes, mouth: this.mouthAt(T), talk: this.speech.some(sp => T >= sp.t0 && T < sp.t1 + 0.2), open: this.openHold(T) } };
  }

  // may a mood's open mouth (a laugh, a gasp) stay open while silent? Only for a beat: 1.6 s after the mood starts or
  // after this character stops talking, and through a laugh. Held longer it reads as a frozen face, so the painted
  // rest mouth comes back (the mood's eyes and brows stay).
  openHold(T) {
    const HOLD = 1.6, e = this.exprs[this._at(this.exprs, T)];
    if (T - e.t < HOLD) return true;
    for (const sp of this.speech) if (T >= sp.t1 && T - sp.t1 < HOLD + 0.2) return true;
    for (const a of this.acts) if (a.a === ACTS.laugh && T >= a.t && T < a.t + a.a.dur + 0.4) return true;
    return false;
  }

  _anchors(P) {
    const R = this.rig, hc = R.hc, D = Math.PI / 180;
    const lean = P.lean * D, ry = R.bottom - hc.y;
    const hx = hc.x + Math.sin(P.yaw * D) * R.R.x * 0.55 + Math.sin(P.roll * D) * (hc.y - R.neck.y) + Math.sin(lean) * -ry + P.bodyTurn * 5;
    const hy = hc.y - Math.sin(P.pitch * D) * R.R.y * 0.4 - P.breath * 1.6 - P.bob;
    const bx = R.hc.x + Math.sin(lean) * -(R.bottom - R.waistY) * 0.5 + P.bodyTurn * 3;
    const cx = R.hc.x + Math.sin(lean) * -(R.bottom - R.shoulderY) + P.bodyTurn * 4.5 + Math.sin(P.yaw * D) * 6;
    return { head: [hx, hy], body: [bx, R.waistY - P.bob * 0.5], chest: [cx, R.shoulderY - P.breath * 2 - P.bob] };
  }

  windAt(w) {
    const W = this.wind; if (!W) return 0;
    return W * (0.55 + 0.35 * noise(w * 0.31, this.seed + 21) + 0.22 * noise(w * 1.9, this.seed + 23) + 0.1 * noise(w * 4.3, this.seed + 29));
  }

  // full params at (T, w): physics integrated on the world clock from 0 (re-run if time went back)
  at(T, w = T, Tof = null) {
    if (this._dirty) this._build();
    if (w < this.simT - 1e-9) { this.springs.reset(); this.simT = 0; }
    while (this.simT + STEP <= w) {
      this.simT += STEP;
      const Ts = Tof ? Tof(this.simT) : this.simT;
      const b = this.base(Ts, this.simT).P;
      this.springs.step(this._anchors(b), this.windAt(this.simT));
    }
    const out = this.base(T, w);
    out.P.hair = this.springs.get();
    return out;
  }
}

// text -> mouth frames, by syllable: each vowel group opens the mouth (a / i / o by its vowel) and the consonants
// or space after it close it. Anime lip flap: shapes switch, they are not tweened, and every shape holds at least
// 3 frames at 30 fps; when the text runs faster than that a syllable is dropped instead of letting the mouth drift
// behind the words. Lips meet on m / b / p; punctuation rests.
export function mouthFrames(text, t0, t1, cps) {
  const chars = [...text], n = chars.length, MIN = 0.1;   // shapes on threes (3 frames at 30 fps)
  const rate = cps || n / Math.max(0.3, t1 - t0), at = i => t0 + i / rate;
  const V = /[aeiouyàáâäãåèéêëìíîïòóôöõùúûü]/i;
  const shape = ch => 'aàáâäãå'.includes(ch) ? 'a' : 'oòóôöõuùúûü'.includes(ch) ? 'o' : 'i';   // e, i, y: the narrow shape
  const syl = [];
  for (let i = 0; i < n; ) {
    if (!V.test(chars[i])) { i++; continue; }
    const s = i; let best = chars[i].toLowerCase();
    while (i < n && V.test(chars[i])) { if ('aoàáâòóô'.includes(chars[i].toLowerCase())) best = chars[i].toLowerCase(); i++; }
    const prev = chars[s - 1] || ' ', wordStart = s === 0 || /[\s\W]/.test(prev) || /[\s\W]/.test(chars[s - 2] || ' ');
    syl.push({ t: at(s), end: at(i), m: shape(best), stress: wordStart && (/[A-Z]/.test(chars[s - 1] || chars[s]) || syl.length % 3 === 0), pause: /[.,!?;:…—]/.test(chars.slice(i, i + 2).join('')) });
  }
  const f = []; let cur = t0 - 1;
  for (const y of syl) {
    if (y.t < cur - 0.1 && !y.pause) continue;            // too far behind: drop this syllable (never the one before a pause)
    const on = Math.max(y.t, cur), off = Math.max(y.end, on + MIN) + (y.pause ? 0.06 : 0);
    f.push({ t: on, m: y.m, stress: y.stress });
    f.push({ t: off, m: 'rest', stress: false });
    cur = off + MIN;
  }
  f.push({ t: Math.max(at(n), cur - MIN), m: 'rest', stress: false });
  return f;
}
