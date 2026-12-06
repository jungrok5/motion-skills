// anime-music-video · sfx.js — sound effects synthesised from noise and oscillators, and the map from picture events
// (what a shot declares: [[beat, 'impact', { pan }]]) to sounds. MAP[kind](e) → list of [offset s, effect, options];
// a film can override or add kinds in its song (song.sfx). [] = deliberately silent.
import { clamp, lerp, rng, biquad, db, TAU } from './dsp.js';

const n = (sr, s) => new Float32Array(Math.ceil(sr * s));
export const FX = {
  whoosh(sr, o) { const d = o.d || .5, b = n(sr, d), R = rng(o.seed || 1); let f = 0; for (let i = 0; i < b.length; i++) { const u = i / b.length; if (i % 64 === 0) f = biquad('bp', lerp(o.f0 || 400, o.f1 || 2400, Math.sin(Math.PI * u * .9)), 1.4, 0, sr); b[i] = (R() * 2 - 1) * Math.sin(Math.PI * u) ** 1.5; } const F = biquad('bp', 1200, .5, 0, sr); for (let i = 0; i < b.length; i++) b[i] = F(b[i]) * 1.6; return b; },
  hit(sr, o) { const d = .35, b = n(sr, d), R = rng(o.seed || 2), lp = biquad('lp', 2400, .7, 0, sr); let ph = 0; for (let i = 0; i < b.length; i++) { const t = i / sr; ph += (70 + 140 * Math.exp(-t * 30)) / sr; b[i] = Math.sin(TAU * ph) * Math.exp(-t * 11) + lp(R() * 2 - 1) * Math.exp(-t * 45) * .9; } return b; },
  impact(sr, o) { const d = o.d || 1.8, b = n(sr, d), R = rng(o.seed || 3), lp = biquad('lp', 900, .7, 0, sr), hp = biquad('hp', 2000, .7, 0, sr); let ph = 0; for (let i = 0; i < b.length; i++) { const t = i / sr; ph += (38 + 90 * Math.exp(-t * 9)) / sr; b[i] = Math.tanh(Math.sin(TAU * ph) * 2.2) * Math.exp(-t * 2.4) * .9 + lp(R() * 2 - 1) * Math.exp(-t * 6) * .9 + hp(R() * 2 - 1) * Math.exp(-t * 28) * .6; } return b; },
  slash(sr, o) { const d = .45, b = n(sr, d), R = rng(o.seed || 4); let F = null; for (let i = 0; i < b.length; i++) { const t = i / sr, u = t / d; if (i % 48 === 0) F = biquad('bp', lerp(7000, 2200, u), 2.5, 0, sr); b[i] = F(R() * 2 - 1) * Math.exp(-t * 9) * 1.8 + Math.sin(TAU * 3100 * t) * Math.exp(-t * 14) * .12; } return b; },
  fire(sr, o) { const d = o.d || 1.5, b = n(sr, d), R = rng(o.seed || 5), lp = biquad('lp', 500, .7, 0, sr), bp = biquad('bp', 3000, .8, 0, sr); for (let i = 0; i < b.length; i++) { const t = i / sr, env = Math.min(1, t / .15) * Math.min(1, (d - t) / .3); const cr = R() < .0012 ? (R() * 2 - 1) * 3 : 0; b[i] = (lp(R() * 2 - 1) * 1.4 + bp(cr)) * env; } return b; },
  flash(sr, o) { const d = 1.2, b = n(sr, d), R = rng(o.seed || 6); const fs = [2637, 3136, 3951, 5274]; for (let i = 0; i < b.length; i++) { const t = i / sr; let s = 0; fs.forEach((f, k) => { const t0 = k * .05; if (t > t0) s += Math.sin(TAU * f * (t - t0)) * Math.exp(-(t - t0) * 5) * .2; }); b[i] = s + (R() * 2 - 1) * Math.exp(-t * 20) * .2; } return b; },
  riser(sr, o) { const d = o.d || 2, b = n(sr, d), R = rng(o.seed || 7); let F = null; for (let i = 0; i < b.length; i++) { const u = i / b.length; if (i % 64 === 0) F = biquad('bp', lerp(300, 6000, u * u), 1.2, 0, sr); b[i] = F(R() * 2 - 1) * u * u * 1.6 + Math.sin(TAU * lerp(200, 900, u * u) * i / sr) * u * .15; } return b; },
  boom(sr, o) { const d = 2.4, b = n(sr, d); let ph = 0; for (let i = 0; i < b.length; i++) { const t = i / sr; ph += (32 + 30 * Math.exp(-t * 3)) / sr; b[i] = Math.sin(TAU * ph) * Math.exp(-t * 1.6) * Math.min(1, t / .01); } return b; },
  glass(sr, o) { const d = 1.4, b = n(sr, d), R = rng(o.seed || 8); for (let k = 0; k < 40; k++) { const t0 = Math.pow(R(), 2) * .9, f = 2500 + R() * 6000, a = .25 * (1 - t0); for (let i = Math.round(t0 * sr); i < b.length; i++) { const t = i / sr - t0; if (t > .25) break; b[i] += Math.sin(TAU * f * t) * Math.exp(-t * 30) * a; } } const hp = biquad('hp', 3000, .7, 0, sr); for (let i = 0; i < b.length; i++) b[i] += hp(R() * 2 - 1) * Math.exp(-i / sr * 8) * .4; return b; },
  step(sr, o) { const d = .18, b = n(sr, d), R = rng(o.seed || 9), lp = biquad('lp', 900, .7, 0, sr); for (let i = 0; i < b.length; i++) { const t = i / sr; b[i] = lp(R() * 2 - 1) * Math.exp(-t * 40) * 1.4; } return b; },
  rain(sr, o) { const d = o.d || 3, b = n(sr, d), R = rng(o.seed || 10), lp = biquad('lp', 5000, .5, 0, sr), hp = biquad('hp', 400, .5, 0, sr); for (let i = 0; i < b.length; i++) { const t = i / sr, env = Math.min(1, t / .5, (d - t) / .5); b[i] = hp(lp(R() * 2 - 1)) * .35 * env + (R() < .002 ? (R() - .5) * .8 : 0); } return b; },
  wind(sr, o) { const d = o.d || 3, b = n(sr, d), R = rng(o.seed || 11); let F = null; for (let i = 0; i < b.length; i++) { const t = i / sr; if (i % 128 === 0) F = biquad('bp', 500 + 300 * Math.sin(t * 1.3) + 200 * Math.sin(t * 3.1), 3, 0, sr); b[i] = F(R() * 2 - 1) * 1.4 * Math.min(1, t / .6, (d - t) / .6); } return b; },
  bell(sr, o) { const d = 4, b = n(sr, d), f = o.f || 220; for (let i = 0; i < b.length; i++) { const t = i / sr, e = Math.exp(-t * 1.1); b[i] = (Math.sin(TAU * f * t + 2.5 * e * Math.sin(TAU * f * 2.76 * t)) * .6 + Math.sin(TAU * f * 2.0 * t) * .2 * Math.exp(-t * 2)) * e; } return b; },
  heartbeat(sr, o) { const d = .9, b = n(sr, d); for (const [t0, a] of [[0, 1], [.2, .7]]) { let ph = 0; for (let i = Math.round(t0 * sr); i < b.length; i++) { const t = i / sr - t0; ph += 55 / sr; b[i] += Math.sin(TAU * ph) * Math.exp(-t * 14) * a; } } return b; },
  paper(sr, o) { const d = .4, b = n(sr, d), R = rng(o.seed || 12), bp = biquad('bp', 3500, .7, 0, sr); for (let i = 0; i < b.length; i++) { const u = i / b.length; b[i] = bp(R() * 2 - 1) * Math.sin(Math.PI * u) * (R() < .3 ? 1.6 : .6); } return b; },
  brush(sr, o) { const d = o.d || .6, b = n(sr, d), R = rng(o.seed || 13), bp = biquad('bp', 1800, .5, 0, sr); for (let i = 0; i < b.length; i++) { const u = i / b.length; b[i] = bp(R() * 2 - 1) * Math.sin(Math.PI * u) ** .5 * 1.2; } return b; },
  chime(sr, o) { const d = 2.5, b = n(sr, d), fs = o.fs || [1568, 2349, 3136]; fs.forEach((f, k) => { for (let i = Math.round(k * .07 * sr); i < b.length; i++) { const t = i / sr - k * .07; b[i] += Math.sin(TAU * f * t) * Math.exp(-t * 2.5) * .25; } }); return b; },
  crowd(sr, o) { const d = o.d || 4, b = n(sr, d), R = rng(o.seed || 14); let F = null; for (let i = 0; i < b.length; i++) { const t = i / sr; if (i % 256 === 0) F = biquad('bp', 500 + 400 * R(), 4, 0, sr); b[i] = F(R() * 2 - 1) * (.6 + .4 * Math.sin(t * 7 + R())) * Math.min(1, t / .8, (d - t) / .8); } return b; },
  drop(sr, o) { const d = .5, b = n(sr, d); let ph = 0; for (let i = 0; i < b.length; i++) { const t = i / sr; ph += (900 + 1400 * Math.exp(-t * 40)) / sr; b[i] = Math.sin(TAU * ph) * Math.exp(-t * 18) * .6; } return b; },
  thunder(sr, o) { const d = 3, b = n(sr, d), R = rng(o.seed || 15), lp = biquad('lp', 300, .7, 0, sr); for (let i = 0; i < b.length; i++) { const t = i / sr; b[i] = lp(R() * 2 - 1) * 3 * Math.exp(-t * 1.2) * (1 + Math.sin(t * 13) * .4) * Math.min(1, t / .03); } return b; },
};
// picture event kind → sounds. e = { t, kind, pan, db, d, ... }. Add your own kinds in song.sfx.
export const MAP = {
  cut: () => [], silence: () => [], title: () => [], beat: () => [],
  whoosh: e => [[0, 'whoosh', { d: e.d || .45 }]], dash: e => [[-.1, 'whoosh', { d: .4, f0: 600, f1: 3500 }]],
  hit: () => [[0, 'hit']], punch: () => [[-.05, 'whoosh', { d: .15, f0: 900, f1: 3000 }], [0, 'hit']],
  impact: () => [[0, 'impact'], [0, 'boom']], flash: () => [[0, 'impact'], [0, 'flash']],
  slash: () => [[0, 'slash']], fire: e => [[0, 'fire', { d: e.d || 1.5 }]], ignite: e => [[0, 'whoosh', { d: .3, f0: 200, f1: 1200 }], [.05, 'fire', { d: e.d || 1.2 }]],
  riser: e => [[0, 'riser', { d: e.d || 2 }]], boom: () => [[0, 'boom']], shatter: () => [[0, 'glass']],
  step: () => [[0, 'step']], rain: e => [[0, 'rain', { d: e.d || 3 }]], wind: e => [[0, 'wind', { d: e.d || 3 }]],
  bell: e => [[0, 'bell', { f: e.f || 196 }]], heartbeat: () => [[0, 'heartbeat']], page: () => [[0, 'paper']], brush: e => [[0, 'brush', { d: e.d || .6 }]],
  chime: () => [[0, 'chime']], crowd: e => [[0, 'crowd', { d: e.d || 4 }]], drop: () => [[0, 'drop']], thunder: () => [[0, 'thunder']],
  lantern: () => [[0, 'chime', { fs: [2093, 2637] }]],
};
export const LEVEL = { whoosh: -12, hit: -9, impact: -6, slash: -11, fire: -14, flash: -12, riser: -14, boom: -8, glass: -12, step: -18, rain: -18, wind: -18, bell: -12, heartbeat: -10, paper: -16, brush: -16, chime: -16, crowd: -22, drop: -14, thunder: -10 };
