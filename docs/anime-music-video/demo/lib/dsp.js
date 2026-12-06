// anime-music-video · dsp.js — small sound tools shared by voice.js, band.js, sfx.js and mix.js. Plain JS, no DOM:
// the same code renders in the browser (live ♪) and in Node (the MP4's soundtrack), sample for sample.
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, k) => a + (b - a) * k;
export const db = x => Math.pow(10, x / 20);
export const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// 'C#4' | 'Bb3' → midi number
export function midi(n) { if (typeof n === 'number') return n; const m = /^([A-G])([#b]?)(-?\d)$/.exec(n.trim()); if (!m) throw new Error('bad note ' + n); return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); }
// chord symbol → midi notes (root in octave 3): 'Dm', 'F/A', 'A7', 'Bbmaj7', 'Gm7', 'Csus4', 'D5', 'A7b9', 'N' (no chord)
export function chord(sym, oct = 3) {
  if (!sym || sym === 'N') return { root: null, notes: [] };
  const [main, bass] = sym.split('/'), m = /^([A-G][#b]?)(.*)$/.exec(main), root = midi(m[1] + oct) % 12 + 12 * (oct + 1), q = m[2];
  let iv = [0, 4, 7];
  if (/^m(?!aj)/.test(q)) iv = [0, 3, 7]; if (/dim/.test(q)) iv = [0, 3, 6]; if (/sus4/.test(q)) iv = [0, 5, 7]; if (/sus2/.test(q)) iv = [0, 2, 7]; if (/^5/.test(q)) iv = [0, 7, 12];
  if (/maj7/.test(q)) iv.push(11); else if (/7/.test(q)) iv.push(10); if (/b9/.test(q)) iv.push(13); if (/add9|(?<!b)9/.test(q) && !/b9/.test(q)) iv.push(14);
  const b = bass ? midi(bass + (oct)) % 12 + 12 * oct : root - 12;
  return { root, bass: b, notes: iv.map(i => root + i) };
}
// seeded random (mulberry32)
export function rng(seed = 1) { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// a biquad (RBJ) as a closure: kind lp | hp | bp | peak | notch | lowshelf | highshelf
export function biquad(kind, f, q = .707, gain = 0, sr = 48000) {
  const w = TAU * clamp(f, 5, sr * .49) / sr, c = Math.cos(w), s = Math.sin(w), a = s / (2 * q), A = Math.pow(10, gain / 40);
  let b0, b1, b2, a0, a1, a2;
  if (kind === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
  else if (kind === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
  else if (kind === 'bp') { b0 = a; b1 = 0; b2 = -a; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
  else if (kind === 'notch') { b0 = 1; b1 = -2 * c; b2 = 1; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
  else if (kind === 'peak') { b0 = 1 + a * A; b1 = -2 * c; b2 = 1 - a * A; a0 = 1 + a / A; a1 = -2 * c; a2 = 1 - a / A; }
  else if (kind === 'lowshelf') { const r = 2 * Math.sqrt(A) * a; b0 = A * ((A + 1) - (A - 1) * c + r); b1 = 2 * A * ((A - 1) - (A + 1) * c); b2 = A * ((A + 1) - (A - 1) * c - r); a0 = (A + 1) + (A - 1) * c + r; a1 = -2 * ((A - 1) + (A + 1) * c); a2 = (A + 1) + (A - 1) * c - r; }
  else { const r = 2 * Math.sqrt(A) * a; b0 = A * ((A + 1) + (A - 1) * c + r); b1 = -2 * A * ((A - 1) + (A + 1) * c); b2 = A * ((A + 1) + (A - 1) * c - r); a0 = (A + 1) - (A - 1) * c + r; a1 = 2 * ((A - 1) - (A + 1) * c); a2 = (A + 1) - (A - 1) * c - r; }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return x => { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}
// filter a whole buffer in place
export function filt(buf, kind, f, q, gain, sr) { const F = biquad(kind, f, q, gain, sr); for (let i = 0; i < buf.length; i++) buf[i] = F(buf[i]); return buf; }
// one-pole smoothing coefficient for a time constant (s)
export const coef = (tau, sr) => Math.exp(-1 / (Math.max(1e-5, tau) * sr));
// add src into dst at sample offset with gain (and optional pan into a stereo pair)
export function addInto(dst, src, at = 0, g = 1) { const n = Math.min(src.length, dst.length - at); for (let i = Math.max(0, -at); i < n; i++) dst[at + i] += src[i] * g; }
export function addPan(L, R, src, at, g, pan = 0) { const a = (pan + 1) * Math.PI / 4, gl = Math.cos(a) * g * 1.414, gr = Math.sin(a) * g * 1.414; addInto(L, src, at, gl); addInto(R, src, at, gr); }
export function peak(b) { let m = 0; for (let i = 0; i < b.length; i++) { const v = Math.abs(b[i]); if (v > m) m = v; } return m; }
export function rms(b, a = 0, n = b.length) { let s = 0; const e = Math.min(b.length, a + n); for (let i = a; i < e; i++) s += b[i] * b[i]; return Math.sqrt(s / Math.max(1, e - a)); }
// a stereo reverb: 8 comb filters + 4 allpasses per side (Schroeder–Moorer), decay 0..1, damp 0..1 → [L, R] wet
export function reverb(inL, inR, sr, o = {}) {
  const n = inL.length, decay = o.decay ?? .82, damp = o.damp ?? .35, pre = Math.round((o.pre ?? .02) * sr), k = sr / 44100, size = o.size ?? 1;
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617], aps = [556, 441, 341, 225];
  const side = (inp, spread) => {
    const out = new Float32Array(n);
    const cb = combs.map(d => ({ b: new Float32Array(Math.round((d + spread) * k * size)), i: 0, f: 0 }));
    for (let i = 0; i < n; i++) { const x = (i >= pre ? inp[i - pre] : 0) * .015; let s = 0; for (const c of cb) { const y = c.b[c.i]; c.f = y * (1 - damp) + c.f * damp; c.b[c.i] = x + c.f * decay; c.i = (c.i + 1) % c.b.length; s += y; } out[i] = s; }
    for (const d of aps) { const b = new Float32Array(Math.round((d + spread) * k * size)); let j = 0; for (let i = 0; i < n; i++) { const y = b[j], x = out[i]; b[j] = x + y * .5; out[i] = y - x * .5; j = (j + 1) % b.length; } }
    return out;
  };
  return [side(inL, 0), side(inR, 23)];
}
// a feed-forward compressor with makeup (stereo-linked), in place
export function compress(L, R, sr, o = {}) {
  const th = db(o.th ?? -18), ratio = o.ratio ?? 3, at = coef(o.attack ?? .005, sr), rl = coef(o.release ?? .12, sr), mk = db(o.makeup ?? 0); let env = 0;
  for (let i = 0; i < L.length; i++) { const x = Math.max(Math.abs(L[i]), Math.abs(R ? R[i] : 0)); env = x > env ? at * env + (1 - at) * x : rl * env + (1 - rl) * x; const g = env > th ? Math.pow(env / th, 1 / ratio - 1) : 1; L[i] *= g * mk; if (R) R[i] *= g * mk; }
}
// a look-ahead brickwall limiter at ceiling (linear), in place
export function limit(L, R, sr, ceil = db(-1), look = .004) {
  const la = Math.round(look * sr), n = L.length, g = new Float32Array(n).fill(1);
  for (let i = 0; i < n; i++) { const x = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (x > ceil) { const need = ceil / x; for (let j = Math.max(0, i - la); j <= i; j++) g[j] = Math.min(g[j], lerp(1, need, (j - (i - la)) / la)); } }
  let s = 1; const rl = coef(.08, sr); for (let i = 0; i < n; i++) { s = g[i] < s ? g[i] : rl * s + (1 - rl) * g[i]; L[i] *= s; R[i] *= s; }
  for (let i = 0; i < n; i++) { L[i] = clamp(L[i], -ceil, ceil); R[i] = clamp(R[i], -ceil, ceil); }
}
// 16-bit PCM WAV bytes (Uint8Array) from stereo Float32
export function wav(L, R, sr) {
  const n = L.length, b = new ArrayBuffer(44 + n * 4), v = new DataView(b), w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, Math.round(clamp(L[i], -1, 1) * 32767), true); v.setInt16(46 + i * 4, Math.round(clamp(R[i], -1, 1) * 32767), true); }
  return new Uint8Array(b);
}
