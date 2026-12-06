// anime-music-video · voice.js — a singer made of code: a glottal pulse (KLGLOTT88 flow with spectral tilt and breath)
// sent through a one-dimensional vocal tract of lossy tubes (Kelly–Lochbaum scattering, two half-steps a sample) with a
// nasal branch at the velum and turbulence born at constrictions. Tongue, lips, velum and consonant closures move the
// tube areas over time; Japanese morae (ka, shi, tsu, n …) are articulated from a small phonetic table, so a lyric line
// written as "mora:pitch:eighths" is sung.
//
//   const pcm = sing(notes, { sr: 48000, e8: .1875, voice: VOICES.lead })   // notes: [{mora, pitch, t (eighths), d}]
// Voices: lead (a light chest-head voice), low, choir (built from several), whisper (no voicing).
import { clamp, lerp, mtof, midi, rng, biquad, coef, TAU } from './dsp.js';

export const VOICES = {
  lead: { n: 38, tense: .62, breath: .06, vib: .28, vibRate: 5.6, octave: 0, gain: 1, scoop: .35 },
  low: { n: 44, tense: .55, breath: .05, vib: .22, vibRate: 5.2, octave: 0, gain: 1, scoop: .25 },
  child: { n: 34, tense: .66, breath: .08, vib: .2, vibRate: 6, octave: 0, gain: .9, scoop: .4 },
  whisper: { n: 40, tense: .5, breath: 1, vib: 0, vibRate: 5, octave: 0, gain: 1.1, whisper: true, scoop: 0 },
};
// vowel targets: tongue index / tongue diameter (smaller = higher tongue), lips (1 open .. 0.3 rounded); tuned for n = 44
export const VOW = { a: { ti: 12.6, td: 2.55, lip: 1.05, g: 1.55 }, i: { ti: 27.6, td: 2.08, lip: .95, g: 2.6 }, u: { ti: 22.5, td: 2.18, lip: .62, g: .46 }, e: { ti: 25.5, td: 2.52, lip: 1, g: 1.12 }, o: { ti: 15.2, td: 2.32, lip: .5, g: .4 } };
// (g: loudness compensation — a rounded tube radiates louder; measured with scripts/voice-check.mjs)
// consonants: place (tube index at n = 44), closure diameter, kind, voiced, nasal
export const CONS = {
  k: { ci: 23.5, cd: 0, kind: 'stop' }, g: { ci: 23.5, cd: 0, kind: 'stop', voiced: 1 },
  t: { ci: 36, cd: 0, kind: 'stop' }, d: { ci: 36, cd: 0, kind: 'stop', voiced: 1 },
  p: { ci: 42.5, cd: 0, kind: 'stop' }, b: { ci: 42.5, cd: 0, kind: 'stop', voiced: 1 },
  s: { ci: 37, cd: .32, kind: 'fric' }, z: { ci: 37, cd: .34, kind: 'fric', voiced: 1 },
  sh: { ci: 34.5, cd: .4, kind: 'fric', lip: .7 }, j: { ci: 34.5, cd: .42, kind: 'fric', voiced: 1, lip: .75 },
  ch: { ci: 34.5, cd: 0, kind: 'affr', lip: .7 }, ts: { ci: 36.5, cd: 0, kind: 'affr' },
  h: { kind: 'asp' }, f: { ci: 42, cd: .42, kind: 'fric' },
  n: { ci: 36, cd: 0, kind: 'nasal', voiced: 1 }, m: { ci: 42.5, cd: 0, kind: 'nasal', voiced: 1 },
  r: { ci: 35.5, cd: .08, kind: 'tap', voiced: 1 },
  y: { kind: 'glide', v: 'i', voiced: 1 }, w: { kind: 'glide', v: 'u', lip: .35, voiced: 1 },
};
// a mora → [consonant(s), vowel]; also: N (moraic nasal), Q (geminate gap), r (rest), a bare vowel
export function parseMora(m) {
  m = m.toLowerCase();
  if (m === 'n' || m === 'nn') return { c: null, v: 'N' };
  if (m === 'q') return { c: null, v: 'Q' };
  const v = m.slice(-1); let c = m.slice(0, -1);
  if (!'aiueo'.includes(v)) throw new Error('mora must end in a vowel: ' + m);
  if (c === 'shy' || c === 'sy') c = 'sh'; if (c === 'jy' || c === 'zy') c = 'j'; if (c === 'chy' || c === 'ty') c = 'ch';
  const pal = c.length > 1 && c.endsWith('y') && CONS[c.slice(0, -1)] ? c.slice(0, -1) : null;   // kya, ryu, nyo …
  return { c: pal || c || null, pal: !!pal, v };
}

// ---------------------------------------------------------------- the tube
export class Tract {
  constructor(sr, n) {
    this.sr = sr; this.n = n; this.s = n / 44;
    this.blade = Math.round(10 * this.s); this.tip = Math.round(32 * this.s); this.lipStart = Math.round(39 * this.s); this.vel = Math.round(17 * this.s);
    const z = () => new Float64Array(n);
    this.R = z(); this.L = z(); this.jR = new Float64Array(n + 1); this.jL = new Float64Array(n + 1); this.d = z(); this.A = z(); this.rest = z(); this.tgt = z();
    for (let i = 0; i < n; i++) { const d = i < 7 * this.s ? .6 : i < this.blade ? 1.1 : 1.5; this.rest[i] = d; this.d[i] = d; }
    this.nn = Math.round(28 * this.s); this.nR = new Float64Array(this.nn); this.nL = new Float64Array(this.nn); this.njR = new Float64Array(this.nn + 1); this.njL = new Float64Array(this.nn + 1); this.nA = new Float64Array(this.nn);
    for (let i = 0; i < this.nn; i++) { const dd = 2 * i / this.nn, d = dd < 1 ? .4 + 1.6 * dd : .5 + 1.5 * (2 - dd); this.nA[i] = Math.min(d, 1.9) ** 2; }
    this.velum = .01; this.lipOut = 0; this.noseOut = 0; this.fade = .9993;
  }
  // target diameters from articulation: tongue (ti, td), lips (0.2..1.1), a constriction (ci, cd) or none
  shape(a) {
    const n = this.n, s = this.s, T = this.tgt, ti = a.ti * s, td = a.td;
    for (let i = 0; i < n; i++) T[i] = this.rest[i];
    const fixed = 2 + (td - 2) / 1.5;
    for (let i = this.blade; i < this.lipStart; i++) { const t = 1.1 * Math.PI * (ti - i) / (this.tip - this.blade); let c = (1.5 - fixed + 1.7) * Math.cos(t); if (i === this.blade - 2 || i === this.lipStart - 1) c *= .8; if (i === this.blade || i === this.lipStart - 2) c *= .94; T[i] = 1.5 - c; }
    for (let i = this.lipStart; i < n; i++) T[i] = 1.5 * a.lip;
    if (a.cd !== undefined && a.cd !== null && a.ci) {
      const ci = a.ci * s, w = (ci > 25 * s ? 5 : 8) * s;
      for (let i = 0; i < n; i++) { const r = Math.abs(i - ci); if (r < w) { const dd = a.cd + (1.5) * Math.pow(r / w, 2) * 1.2; if (dd < T[i]) T[i] = Math.max(0, dd); } }
    }
    this.velumT = a.velum ?? .01;
  }
  // move the walls toward the target (articulator speed), then areas and nothing else
  move(dt, speed) {
    const k = 1 - Math.exp(-dt / speed);
    for (let i = 0; i < this.n; i++) { this.d[i] += (this.tgt[i] - this.d[i]) * k; this.A[i] = Math.max(0, this.d[i]) ** 2; }
    this.velum += (this.velumT - this.velum) * (1 - Math.exp(-dt / .02)); this.nA[0] = this.velum * this.velum;
  }
  // one sample: glottal input g, turbulence noise (amplitude, position)
  step(g, noise, nPos) {
    const n = this.n, R = this.R, L = this.L, jR = this.jR, jL = this.jL, A = this.A, v = this.vel, nR = this.nR, nL = this.nL, njR = this.njR, njL = this.njL, nA = this.nA;
    let out = 0, nose = 0;
    for (let h = 0; h < 2; h++) {
      jR[0] = L[0] * .75 + g; jL[n] = R[n - 1] * -.85;
      for (let i = 1; i < n; i++) {
        if (i === v) { const sum = A[i - 1] + A[i] + nA[0] + 1e-9, p = 2 * (A[i - 1] * R[i - 1] + A[i] * L[i] + nA[0] * nL[0]) / sum; jR[i] = p - L[i]; jL[i] = p - R[i - 1]; njR[0] = p - nL[0]; continue; }
        const al = A[i - 1], ar = A[i], sum = al + ar; if (sum < 1e-9) { jR[i] = -L[i]; jL[i] = -R[i - 1]; continue; }
        const p = 2 * (al * R[i - 1] + ar * L[i]) / sum; jR[i] = p - L[i]; jL[i] = p - R[i - 1];
      }
      if (noise) { const i = Math.min(n - 1, Math.max(1, Math.round(nPos * this.s))); jR[i] += noise * .5; jL[i] += noise * .5; }
      for (let i = 0; i < n; i++) { R[i] = jR[i] * this.fade; L[i] = jL[i + 1] * this.fade; }
      out = R[n - 1];
      // nose
      njL[this.nn] = nR[this.nn - 1] * -.85;
      for (let i = 1; i < this.nn; i++) { const al = nA[i - 1], ar = nA[i], p = 2 * (al * nR[i - 1] + ar * nL[i]) / (al + ar + 1e-9); njR[i] = p - nL[i]; njL[i] = p - nR[i - 1]; }
      for (let i = 0; i < this.nn; i++) { nR[i] = njR[i] * this.fade; nL[i] = njL[i + 1] * this.fade; }
      nose = nR[this.nn - 1];
    }
    return out + nose;
  }
}

// ---------------------------------------------------------------- a sung line
// notes: [{ mora, pitch: 'A4' | 'C4>C#4' (glide), t, d }] in eighths from the song start; o: { sr, e8 (s per eighth), voice, seed, detune (cents), amp }
// returns { buf: Float32Array (mono), at: first sample in the song }
export function sing(notes, o = {}) {
  const sr = o.sr || 48000, e8 = o.e8 || .1875, V = { ...VOICES.lead, ...(o.voice || {}) }, R = rng(o.seed || 1), det = Math.pow(2, (o.detune || 0) / 1200);
  if (!notes.length) return { buf: new Float32Array(0), at: 0 };
  const t0 = notes[0].t * e8 - .25, t1 = Math.max(...notes.map(nn => (nn.t + nn.d) * e8)) + .35;
  const N = Math.ceil((t1 - t0) * sr), buf = new Float32Array(N), tract = new Tract(sr * 2 / 2, V.n);
  // segments: articulation over time (seconds from t0)
  const segs = [];   // {a, b, art: {ti, td, lip, ci, cd, velum}, voice: 0..1, asp, fric, fpos, speed}
  const ev = notes.map(nn => ({ ...nn, ...parseMora(nn.mora), on: nn.t * e8 - t0, off: (nn.t + nn.d) * e8 - t0 }));
  const pitch = []; // [{a, f0a, f0b, b}]
  let lastV = 'a';
  ev.forEach((e, k) => {
    const nx = ev[k + 1], legato = nx && Math.abs(nx.on - e.off) < 1e-3, rel = legato ? e.off : e.off - .04;
    const [pa, pb] = String(e.pitch).split('>'), m0 = midi(pa) + 12 * V.octave, m1 = pb ? midi(pb) + 12 * V.octave : m0;
    pitch.push({ a: e.on, b: e.off, m0, m1, legato });
    if (e.v === 'Q') { segs.push({ a: e.on - .02, b: e.off, art: { ...VOW[lastV], ...closureOf(nx), velum: .01 }, voice: 0, speed: .012 }); return; }
    if (e.v === 'N') { const pl = nx && nx.c ? CONS[nx.c] : null, ci = pl && pl.ci ? pl.ci : 23.5; segs.push({ a: e.on, b: rel, art: { ...VOW[lastV], ci, cd: 0, velum: .55 }, voice: 1, speed: .03 }); return; }
    const vw = VOW[e.v], C = e.c ? CONS[e.c] : null;
    if (C) consonant(segs, C, e, vw, lastV, V);
    const vs = { a: e.on, b: rel, art: { ...vw }, voice: 1, speed: .045 };
    if (C?.kind === 'glide' || e.pal) vs.art = { ...vw }, vs.speed = .05;
    segs.push(vs);
    if (!legato) segs.push({ a: rel, b: nx ? nx.on - .15 : rel + .3, art: { ...vw }, voice: 0, asp: V.whisper ? 0 : .015, speed: .06 });
    lastV = e.v;
  });
  segs.sort((a, b) => a.a - b.a);
  // control loop
  const blk = 32, dtb = blk / sr, tiltK = coef(1 / (TAU * lerp(900, 3200, V.tense)), sr), hp = biquad('hp', 60, .7, 0, sr), nf = biquad('bp', 2500, .6, 0, sr), nfS = biquad('hp', 3500, .8, 0, sr);
  let comp = 1, ph = 0, f0 = mtof(pitch[0].m0), vAmp = 0, asp = 0, fric = 0, fpos = 30, si = 0, tilt = 0, lastOut = 0, seg = segs[0], vibAmt = 0, pi = 0;
  for (let s = 0; s < N; s += blk) {
    const t = s / sr;
    while (si < segs.length - 1 && segs[si + 1].a <= t) si++;
    seg = segs[si]; const inSeg = t >= seg.a && t < seg.b;
    tract.shape(seg.art); tract.move(dtb, seg.speed || .04);
    const vT = inSeg ? seg.voice : 0, aT = inSeg ? (seg.asp || 0) : 0, fT = inSeg ? (seg.fric || 0) : 0;
    vAmp += (vT - vAmp) * (1 - Math.exp(-dtb / (vT > vAmp ? .018 : .03)));
    asp += (aT - asp) * (1 - Math.exp(-dtb / .008)); fric += (fT - fric) * (1 - Math.exp(-dtb / .006)); if (seg.fpos) fpos = seg.fpos;
    // pitch: scoop into the note, glide on legato, vibrato that grows on held notes, a little drift
    while (pi < pitch.length - 1 && pitch[pi + 1].a - .03 <= t) pi++;
    const P = pitch[pi], into = t - P.a, held = P.b - P.a, gl = P.m1 !== P.m0 ? clamp((into - held * .45) / (held * .5)) : 0;
    let m = lerp(P.m0, P.m1, gl * gl * (3 - 2 * gl)) - (V.scoop || 0) * Math.exp(-Math.max(0, into) / .05) * (into > -.02 ? 1 : 0);
    vibAmt += ((into > .28 ? V.vib : 0) - vibAmt) * (1 - Math.exp(-dtb / .25));
    m += vibAmt * Math.sin(TAU * V.vibRate * t + (o.seed || 0)) + (R() - .5) * .02;
    const fT0 = mtof(m) * det; f0 += (fT0 - f0) * (1 - Math.exp(-dtb / .025));
    comp += ((seg.art.g ?? comp) - comp) * (1 - Math.exp(-dtb / .03));
    const amp = (o.amp ?? 1) * V.gain * comp;
    for (let j = 0; j < blk && s + j < N; j++) {
      // glottal flow (KLGLOTT88: open quotient .6, a t² − b t³), differentiated by the tube; tilt filter softens it
      ph += f0 / sr; if (ph >= 1) ph -= 1;
      const oq = lerp(.75, .5, V.tense), x = ph / oq, flow = ph < oq ? (27 / 4) * (x * x - x * x * x) : 0;
      tilt = tilt * tiltK + flow * (1 - tiltK);
      const breath = (R() * 2 - 1) * (V.breath * (.4 + flow) + asp * 6) * (V.whisper ? 1 : .5);
      const g = V.whisper ? breath * 1.4 * Math.max(vAmp, asp * 4) : tilt * vAmp + breath * .5;
      const nz = fric > .001 ? nf(R() * 2 - 1) * fric * 1.6 : 0;
      let y = tract.step(g * .9, nz, fpos);
      y = y - lastOut * .0; lastOut = y;
      buf[s + j] = hp(y) * amp * .35;
    }
  }
  return { buf, at: Math.round(t0 * sr) };
}
// the closure a following stop needs (for Q, the geminate)
function closureOf(nx) { if (!nx || !nx.c) return {}; const C = CONS[nx.c]; return C && C.ci ? { ci: C.ci, cd: 0 } : {}; }
// consonant segments before the vowel onset e.on
function consonant(segs, C, e, vw, lastV, V) {
  const on = e.on, lip = C.lip ? { lip: C.lip } : {}, base = { ...vw, ...lip };
  switch (C.kind) {
    case 'stop': segs.push({ a: on - .075, b: on - .018, art: { ...base, ci: C.ci, cd: 0 }, voice: C.voiced ? .45 : 0, speed: .012 });
      segs.push({ a: on - .018, b: on + (C.voiced ? .004 : .028), art: { ...base }, voice: C.voiced ? .8 : 0, fric: C.voiced ? .25 : .6, fpos: C.ci + 1, asp: C.voiced ? 0 : .5, speed: .02 }); break;
    case 'fric': segs.push({ a: on - .11, b: on - .006, art: { ...base, ci: C.ci, cd: C.cd }, voice: C.voiced ? .55 : 0, fric: C.voiced ? .45 : 1, fpos: C.ci + 1, speed: .02 }); break;
    case 'affr': segs.push({ a: on - .11, b: on - .065, art: { ...base, ci: C.ci, cd: 0 }, voice: 0, speed: .012 });
      segs.push({ a: on - .065, b: on - .004, art: { ...base, ci: C.ci, cd: .36 }, voice: 0, fric: 1, fpos: C.ci + 1, speed: .015 }); break;
    case 'asp': segs.push({ a: on - .09, b: on - .004, art: { ...vw }, voice: 0, asp: .8, speed: .04 }); break;
    case 'nasal': segs.push({ a: on - .085, b: on - .004, art: { ...base, ci: C.ci, cd: 0, velum: .6 }, voice: 1, speed: .015 }); break;
    case 'tap': segs.push({ a: on - .03, b: on - .008, art: { ...base, ci: C.ci, cd: C.cd }, voice: .9, speed: .006 }); break;
    case 'glide': segs.push({ a: on - .07, b: on, art: { ...VOW[C.v], ...(C.lip ? { lip: C.lip } : {}), td: VOW[C.v].td - .05 }, voice: .9, speed: .02 }); break;
  }
  if (e.pal) segs.push({ a: on - .012, b: on + .03, art: { ...VOW.i, td: 2.02 }, voice: 1, speed: .015 });
  void lastV; void V;
}
// several singers on one line (a choir): detuned, different tract lengths, panned; returns stereo
export function choir(notes, o = {}) {
  const parts = o.parts || [{ voice: { ...VOICES.low }, detune: -7, pan: -.5, seed: 11 }, { voice: { ...VOICES.lead }, detune: 5, pan: .45, seed: 12 }, { voice: { ...VOICES.low, n: 46, octave: -1 }, detune: 0, pan: 0, seed: 13, amp: .7 }, { voice: { ...VOICES.lead, n: 36 }, detune: 9, pan: .1, seed: 14, amp: .6 }];
  return parts.map(p => ({ ...sing(notes, { ...o, voice: { ...p.voice, vib: (p.voice.vib || .2) * .7 }, detune: p.detune, seed: p.seed, amp: (p.amp ?? 1) * .55 }), pan: p.pan }));
}
