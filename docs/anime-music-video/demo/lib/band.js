// anime-music-video · band.js — the band, played by code: drums, bass, distorted power-chord guitars (plucked strings),
// piano, a string section, a synth arp, bells, taiko — and an arranger that writes their parts from the song's chords and
// section styles (the TV-anime opening grammar: calm intro → warm verse → dread build → action chorus → half-time sorrow →
// ritual → stop-time → wrath chorus up a key → quiet outro). Pure JS, deterministic, same output in browser and Node.
import { clamp, lerp, mtof, midi, chord, rng, biquad, filt, addInto, addPan, db, TAU } from './dsp.js';

// ---------------------------------------------------------------- one-shots and voices
const cache = new Map();
const once = (key, fn) => { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); };
const buf = (sr, s) => new Float32Array(Math.ceil(sr * s));
export const DRUM = {
  kick: sr => once('k' + sr, () => { const b = buf(sr, .45); let ph = 0; for (let i = 0; i < b.length; i++) { const t = i / sr, f = 45 + 110 * Math.exp(-t * 28); ph += f / sr; b[i] = Math.sin(TAU * ph) * Math.exp(-t * 7.5) + (i < sr * .004 ? .6 * (1 - i / (sr * .004)) : 0); } return b; }),
  snare: sr => once('s' + sr, () => { const R = rng(3), b = buf(sr, .3), bp = biquad('bp', 1900, .7, 0, sr), hp = biquad('hp', 700, .7, 0, sr); let ph = 0; for (let i = 0; i < b.length; i++) { const t = i / sr; ph += (185 + 40 * Math.exp(-t * 40)) / sr; b[i] = Math.sin(TAU * ph) * Math.exp(-t * 22) * .55 + hp(bp(R() * 2 - 1)) * Math.exp(-t * 14) * 1.6; } return b; }),
  hat: sr => once('h' + sr, () => { const R = rng(5), b = buf(sr, .07), hp = biquad('hp', 7800, .8, 0, sr); for (let i = 0; i < b.length; i++) b[i] = hp(R() * 2 - 1) * Math.exp(-i / sr * 70) * .6; return b; }),
  open: sr => once('o' + sr, () => { const R = rng(6), b = buf(sr, .35), hp = biquad('hp', 7000, .8, 0, sr); for (let i = 0; i < b.length; i++) b[i] = hp(R() * 2 - 1) * Math.exp(-i / sr * 9) * .5; return b; }),
  crash: sr => once('c' + sr, () => { const R = rng(7), b = buf(sr, 2.2), hp = biquad('hp', 4200, .6, 0, sr), pk = biquad('peak', 6500, 2, 6, sr); for (let i = 0; i < b.length; i++) { const t = i / sr; b[i] = pk(hp(R() * 2 - 1)) * Math.exp(-t * 2.2) * (1 - Math.exp(-t * 400)) * .55; } return b; }),
  tom: sr => once('t' + sr, () => { const b = buf(sr, .5); let ph = 0; for (let i = 0; i < b.length; i++) { const t = i / sr; ph += (95 + 60 * Math.exp(-t * 18)) / sr; b[i] = Math.sin(TAU * ph) * Math.exp(-t * 6) * .9; } return b; }),
  taiko: sr => once('tk' + sr, () => { const R = rng(9), b = buf(sr, 1.4), lp = biquad('lp', 600, .7, 0, sr); let ph = 0; for (let i = 0; i < b.length; i++) { const t = i / sr; ph += (62 + 40 * Math.exp(-t * 12)) / sr; b[i] = Math.sin(TAU * ph) * Math.exp(-t * 3.2) + lp(R() * 2 - 1) * Math.exp(-t * 30) * .8; } return b; }),
  clap: sr => once('cl' + sr, () => { const R = rng(11), b = buf(sr, .3), bp = biquad('bp', 1300, .9, 0, sr); for (let i = 0; i < b.length; i++) { const t = i / sr, e = [0, .011, .022].reduce((s, o) => s + (t >= o ? Math.exp(-(t - o) * 90) : 0), 0) + Math.exp(-t * 16) * .4; b[i] = bp(R() * 2 - 1) * e * 1.5; } return b; }),
};
// plucked string (Karplus–Strong) with brightness and palm mute
function pluck(sr, f, dur, o = {}) {
  const R = rng(o.seed || 1), n = Math.ceil(sr * dur), b = new Float32Array(n), P = Math.max(2, Math.round(sr / f)), line = new Float32Array(P);
  for (let i = 0; i < P; i++) line[i] = (R() * 2 - 1) * (o.bright ?? .8) + (R() * 2 - 1) * (1 - (o.bright ?? .8)) * .3;
  const damp = o.mute ? .48 : .499 * (o.sustain ?? 1); let j = 0, last = 0;
  for (let i = 0; i < n; i++) { const a = line[j], nx = line[(j + 1) % P], v = (a + nx) * damp + (last - a) * 0; line[j] = v; last = a; b[i] = a; j = (j + 1) % P; }
  const rel = Math.round(sr * .03); for (let i = 0; i < Math.min(rel, n); i++) b[n - 1 - i] *= i / rel;
  return b;
}
// a supersaw voice (strings / pads): several detuned saws, slow attack, low-passed
function saws(sr, f, dur, o = {}) {
  const n = Math.ceil(sr * (dur + (o.rel ?? .4))), b = new Float32Array(n), dets = o.det || [-11, -4, 0, 5, 12], ph = dets.map((_, i) => i / dets.length), lp = biquad('lp', o.cut || 2600, .6, 0, sr), att = o.att ?? .25, rel = o.rel ?? .4;
  for (let i = 0; i < n; i++) {
    const t = i / sr; let s = 0;
    for (let k = 0; k < dets.length; k++) { ph[k] += f * Math.pow(2, dets[k] / 1200) / sr; ph[k] -= Math.floor(ph[k]); s += ph[k] * 2 - 1; }
    const env = Math.min(1, t / att) * (t > dur ? Math.max(0, 1 - (t - dur) / rel) : 1) * (o.trem ? .6 + .4 * Math.sin(TAU * o.trem * t) : 1);
    b[i] = lp(s / dets.length) * env;
  }
  return b;
}
// piano-ish: partials with slight inharmonicity, each decaying faster the higher it is, a hammer click
function piano(sr, f, dur, o = {}) {
  const n = Math.ceil(sr * (dur + .6)), b = new Float32Array(n), B = .0004, parts = 9;
  for (let k = 1; k <= parts; k++) { const fk = f * k * Math.sqrt(1 + B * k * k); if (fk > sr * .45) break; const a = 1 / Math.pow(k, 1.15) * (k === 1 ? 1 : .8), dk = 1.6 + k * .9; let ph = 0;
    for (let i = 0; i < n; i++) { const t = i / sr; ph += fk / sr; b[i] += Math.sin(TAU * ph) * a * Math.exp(-t * dk) * (t > dur ? Math.exp(-(t - dur) * 12) : 1); } }
  for (let i = 0; i < Math.min(n, sr * .004); i++) b[i] += (Math.sin(i * 1.7) * .3) * (1 - i / (sr * .004));
  return b;
}
// FM bell (glints, temple bells)
function bell(sr, f, dur, o = {}) { const n = Math.ceil(sr * dur), b = new Float32Array(n), r = o.ratio || 3.5, I = o.index || 2.2; for (let i = 0; i < n; i++) { const t = i / sr, e = Math.exp(-t * (o.decay || 2.5)); b[i] = Math.sin(TAU * f * t + I * e * Math.sin(TAU * f * r * t)) * e; } return b; }
// bass: saw + sub sine through an enveloped low-pass
function bass(sr, f, dur, o = {}) {
  const n = Math.ceil(sr * (dur + .05)), b = new Float32Array(n); let ph = 0, z = 0; const drive = o.drive ?? 1.6;
  for (let i = 0; i < n; i++) { const t = i / sr; ph += f / sr; ph -= Math.floor(ph); const cut = 180 + 1400 * Math.exp(-t * 9), k = 1 - Math.exp(-TAU * cut / sr); z += ((ph * 2 - 1) - z) * k; const env = Math.min(1, t / .004) * (t > dur ? Math.max(0, 1 - (t - dur) / .05) : 1); b[i] = Math.tanh((z * .7 + Math.sin(TAU * ph) * .6) * drive) * env; }
  return b;
}
const distort = (b, k = 9) => { for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * k) * .5; return b; };

// ---------------------------------------------------------------- the arranger
// song: { bpm, bars, chords (one per bar), sections: [[name, startBar, style]], key }
// returns a list of notes per instrument: { inst, t (s), d (s), m (midi) | drum, v (0..1), pan }
export function arrange(song) {
  const beat = 60 / song.bpm, bar = beat * 4, E = [], R = rng(song.seed || 5);
  const styleAt = b => { let s = song.sections[0]; for (const x of song.sections) if (x[1] <= b) s = x; return s[2]; };
  const secStart = b => { let s = song.sections[0]; for (const x of song.sections) if (x[1] <= b) s = x; return s[1]; };
  const nextStyle = b => styleAt(b + 1);
  const hit = (inst, t, v = 1, o = {}) => E.push({ inst, t, d: o.d || .1, v, pan: o.pan || 0, m: o.m });
  for (let b = 0; b < song.bars; b++) {
    const st = styleAt(b), t0 = b * bar, C = chord(song.chords[b] || 'N'), into = b - secStart(b), last = nextStyle(b) !== st, nb = (k) => t0 + k * beat;
    const roots = C.root === null ? [] : [C.bass];
    // ---- drums
    if (st === 'warm' || st === 'action' || st === 'wrath') {
      const full = st !== 'warm';
      for (const k of full ? [0, 1.5, 2, 2.5] : [0, 2.5]) hit('kick', nb(k), k === 0 ? 1 : .85);
      for (const k of [1, 3]) hit('snare', nb(k), full ? 1 : .7);
      for (let k = 0; k < (st === 'wrath' ? 16 : 8); k++) { const kk = k * (st === 'wrath' ? .25 : .5); hit(full && kk % 1 === .5 ? 'open' : 'hat', nb(kk), (kk % 1 === 0 ? .8 : .55) * (full ? 1 : .7), { pan: .25 }); }
      if (full && into % 2 === 0) hit('crash', nb(0), into === 0 ? 1 : .7, { pan: -.3 });
      if (last) for (let k = 0; k < 8; k++) hit(k < 4 ? 'snare' : 'tom', nb(2 + k * .25), .55 + k * .06);
    }
    if (st === 'dread') {
      for (let k = 0; k < 4; k++) hit('kick', nb(k), .8 + .05 * into); hit('tom', nb(3.5), .6);
      if (into % 2 === 1) hit('tom', nb(1.5), .5);
      if (last) { for (let k = 0; k < 8; k++) hit('snare', nb(2 + k * .25), .4 + k * .08); }
    }
    if (st === 'sad') { hit('kick', nb(0), .7); hit('snare', nb(2), .55); for (let k = 0; k < 4; k++) hit('hat', nb(k), .35, { pan: .25 }); }
    if (st === 'ritual') { for (const k of [0, 1.5, 2, 3]) hit('taiko', nb(k), k === 0 ? 1 : .7, { pan: k === 1.5 ? -.3 : .2 }); if (into % 2 === 1) hit('clap', nb(3.5), .5); }
    if (st === 'stop') { hit('kick', nb(0), 1); hit('crash', nb(0), 1); hit('snare', nb(0), 1); }
    // ---- bass
    if (C.root !== null) {
      if (st === 'action' || st === 'wrath') for (let k = 0; k < 8; k++) E.push({ inst: 'bass', t: nb(k * .5), d: beat * .45, m: roots[0] - 12 + (k === 7 ? 12 : 0), v: .85 });
      else if (st === 'warm' || st === 'dread') for (let k = 0; k < 4; k++) E.push({ inst: 'bass', t: nb(k), d: beat * (st === 'dread' ? 1 : .9), m: roots[0] - 12, v: .75 });
      else if (st === 'stop') E.push({ inst: 'bass', t: nb(0), d: beat * .9, m: roots[0] - 12, v: 1 });
      else E.push({ inst: 'bass', t: nb(0), d: bar * .98, m: roots[0] - 12, v: st === 'calm' || st === 'outro' ? .5 : .7 });
    }
    // ---- guitars: power chords (root, fifth, octave)
    if (C.root !== null && (st === 'action' || st === 'wrath' || st === 'stop' || (st === 'dread' && into >= 2))) {
      const pc = [C.root - 12, C.root - 5, C.root];
      if (st === 'stop') E.push({ inst: 'gtr', t: nb(0), d: beat * 1.8, ch: pc, v: 1, mute: false });
      else for (let k = 0; k < 8; k++) { const acc = k === 0 || k === 3 || k === 6; E.push({ inst: 'gtr', t: nb(k * .5), d: beat * (acc ? .95 : .45), ch: pc, v: acc ? 1 : .7, mute: !acc }); }
    }
    // clean arpeggio (warm, sad, outro)
    if (C.root !== null && (st === 'warm' || st === 'calm' || st === 'outro' || st === 'sad')) {
      const ns = [C.notes[0], C.notes[1], C.notes[2], C.notes[0] + 12, C.notes[2] + 12, C.notes[1] + 12, C.notes[2], C.notes[1]];
      for (let k = 0; k < 8; k++) if (!(st === 'sad' && k % 2)) E.push({ inst: st === 'warm' ? 'clean' : 'piano', t: nb(k * .5), d: beat * (st === 'sad' ? 1.8 : .9), m: ns[k] + 12, v: .5 + (k === 0 ? .2 : 0), pan: (k % 2 ? .3 : -.3) });
    }
    // piano chords on the bar (warm, sad)
    if (C.root !== null && (st === 'warm' || st === 'sad' || st === 'outro')) for (const m of C.notes) E.push({ inst: 'piano', t: nb(0), d: bar * .95, m: m + 12, v: .45 });
    // ---- strings (everywhere but stop): chord pad, tremolo in dread
    if (C.root !== null && st !== 'stop') for (const m of C.notes) E.push({ inst: 'strings', t: t0, d: bar, m: m + (st === 'calm' ? 0 : 12), v: st === 'action' || st === 'wrath' ? .55 : st === 'calm' ? .4 : .45, trem: st === 'dread' ? 8 : 0 });
    // ---- synth arp 16ths (action, wrath)
    if (C.root !== null && (st === 'action' || st === 'wrath')) for (let k = 0; k < 16; k++) E.push({ inst: 'arp', t: nb(k * .25), d: beat * .22, m: C.notes[[0, 1, 2, 1][k % 4]] + 24 + (k % 8 === 7 ? 12 : 0), v: .3, pan: Math.sin(k) * .5 });
    // ---- bells: a glint on section starts, temple bell in ritual
    if (into === 0 && C.root !== null) E.push({ inst: 'bell', t: t0, d: 3, m: C.notes[0] + 24, v: .35 });
    if (st === 'ritual' && into % 2 === 0) E.push({ inst: 'bell', t: t0, d: 5, m: (C.root ?? 50) - 12, v: .6, temple: true });
    // reverse swell into a new section
    if (last) E.push({ inst: 'swell', t: t0 + bar - beat * 2, d: beat * 2, v: .6 });
  }
  return E;
}
// render the arrangement into stereo stems { drums, bass, gtr, keys, strings, synth } (each [L, R])
export function renderBand(song, sr, dur) {
  const N = Math.ceil(sr * dur), mk = () => [new Float32Array(N), new Float32Array(N)];
  const S = { drums: mk(), bass: mk(), gtr: mk(), keys: mk(), strings: mk(), synth: mk() }, E = arrange(song), R = rng(17);
  for (const e of E) {
    const at = Math.round(e.t * sr);
    if (DRUM[e.inst]) { const g = { kick: .9, snare: .55, hat: .22, open: .2, crash: .32, tom: .5, taiko: .85, clap: .3 }[e.inst] * e.v; addPan(S.drums[0], S.drums[1], DRUM[e.inst](sr), at, g, e.pan); continue; }
    if (e.inst === 'bass') { addPan(...S.bass, bass(sr, mtof(e.m), e.d), at, .32 * e.v, 0); continue; }
    if (e.inst === 'gtr') {
      for (const [side, seed] of [[-.7, 1], [.7, 2]]) {   // double-tracked, hard left and right
        const mix = new Float32Array(Math.ceil(sr * (e.d + .05)));
        e.ch.forEach((m, k) => addInto(mix, pluck(sr, mtof(m) * (1 + (side > 0 ? .0015 : -.001)), e.d + .05, { seed: seed * 10 + k + Math.floor(e.t * 7), mute: e.mute, bright: .95 }), Math.round(k * sr * .004), .5));
        distort(mix, e.mute ? 7 : 11); filt(mix, 'lp', 4200, .7, 0, sr); filt(mix, 'hp', 90, .7, 0, sr); filt(mix, 'peak', 1600, 1, 3, sr);
        addPan(...S.gtr, mix, at + (side > 0 ? Math.round(sr * .006) : 0), .34 * e.v, side);
      }
      continue;
    }
    if (e.inst === 'clean') { const p = pluck(sr, mtof(e.m), e.d + .4, { seed: Math.floor(e.t * 13), bright: .5, sustain: 1.001 }); filt(p, 'lp', 3200, .7, 0, sr); addPan(...S.keys, p, at, .22 * e.v, e.pan); continue; }
    if (e.inst === 'piano') { addPan(...S.keys, piano(sr, mtof(e.m), e.d), at, .14 * e.v, e.pan || 0); continue; }
    if (e.inst === 'strings') { addPan(...S.strings, saws(sr, mtof(e.m), e.d, { trem: e.trem, att: .3 }), at, .11 * e.v, (e.m % 3 - 1) * .4); continue; }
    if (e.inst === 'arp') { const b = saws(sr, mtof(e.m), e.d, { det: [-6, 6], att: .003, rel: .05, cut: 3800 }); addPan(...S.synth, b, at, .12 * e.v, e.pan); continue; }
    if (e.inst === 'bell') { addPan(...S.synth, bell(sr, mtof(e.m), e.d, e.temple ? { ratio: 2.76, index: 3, decay: .9 } : {}), at, (e.temple ? .25 : .12) * e.v, e.temple ? 0 : .4); continue; }
    if (e.inst === 'swell') { const n = Math.round(sr * e.d), b = new Float32Array(n), hp = biquad('hp', 3000, .7, 0, sr); for (let i = 0; i < n; i++) b[i] = hp(R() * 2 - 1) * Math.pow(i / n, 3) * .5; addPan(...S.drums, b, at, .3 * e.v, 0); }
  }
  return S;
}
