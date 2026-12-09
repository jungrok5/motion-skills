// flash-step-arena · audio.js — every sound synthesised with WebAudio (no samples): blink whoosh, blade ring, cut,
// wood crack, fire roar, charge hum, seal click, smoke puff, taiko, gong, sheathe click, kunai whistle, hurt, wind bed.
// The game calls sfx(name, { x: −1…1 pan, k: 0…1 strength }) at the frame the thing happens. Silent until the first tap
// (browsers start audio on a gesture). In render mode the game logs every call instead (time, name, options) and
// renderAudio(log, seconds) plays the same log through the same synth offline, so the MP4 sounds like the game.
// Math.random below only shapes noise grains and ring lengths — sound, never the game state.
let ac = null, out = null, noiseBuf = null, verb = null, bed = null, hum = null, off = false, base = 0;
export function audioOn() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  init(new AC());
}
function init(ctx) {
  ac = ctx;
  // bus → glue compressor → gain → a hard limiter (many cuts and roars at once never clip)
  const lim = ac.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .12; const post = ac.createGain(); post.gain.value = .85; lim.connect(post); post.connect(ac.destination);
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5;
  const g = ac.createGain(); g.gain.value = .8; comp.connect(g); g.connect(lim); out = comp;
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; }
  // a short room
  verb = ac.createConvolver(); const L = ac.sampleRate * 1.6, ir = ac.createBuffer(2, L, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < L; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3.2); }
  verb.buffer = ir; const vg = ac.createGain(); vg.gain.value = .22; verb.connect(vg); vg.connect(out);
  // night wind bed
  bed = noise(0, 9999, 'bandpass', 380, .5, .035); bed.f.frequency.setValueAtTime(380, ac.currentTime);
  const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .07; lg.gain.value = 160; lfo.connect(lg); lg.connect(bed.f.frequency); lfo.start();
}
const now = () => off ? base : ac.currentTime;
const live = () => ac && (off || ac.state === 'running');
function bus(pan = 0, wet = .3) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(out); if (wet > 0) { const w = ac.createGain(); w.gain.value = wet; p.connect(w); w.connect(verb); } return p; }
function noise(t0, dur, type, freq, q, gain, pan = 0, wet = .2) {
  const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ac.createGain(); g.gain.value = gain; src.connect(f); f.connect(g); g.connect(bus(pan, wet));
  const t = now() + t0; src.start(t, Math.random() * 1.5); if (dur < 9999) src.stop(t + dur + .05);
  return { src, f, g, t };
}
function tone(t0, dur, type, f0, f1, gain, pan = 0, wet = .3, att = .004) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; const t = now() + t0;
  o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(bus(pan, wet)); o.start(t); o.stop(t + dur + .05); return o;
}
const env = (n, a, peak, dur) => { const t = n.t; n.g.gain.setValueAtTime(0, t); n.g.gain.linearRampToValueAtTime(peak, t + a); n.g.gain.exponentialRampToValueAtTime(.0001, t + dur); };

const SFX = {
  whoosh(p, k) { const n = noise(0, .28, 'bandpass', 900, 1.2, 0, p, .15); env(n, .04, .5 * k, .26); n.f.frequency.setValueAtTime(500, n.t); n.f.frequency.exponentialRampToValueAtTime(4200, n.t + .12); n.f.frequency.exponentialRampToValueAtTime(900, n.t + .26); },
  blink(p, k) { SFX.whoosh(p, k); tone(0, .18, 'sine', 1800, 5200, .05 * k, p, .4); },
  ring(p, k) { for (const [f, g] of [[2630, .06], [3810, .04], [5270, .03], [1720, .03]]) tone(0, .55 + Math.random() * .3, 'sine', f, f * .995, g * k, p, .5, .002); const n = noise(0, .05, 'highpass', 5000, .7, 0, p, .2); env(n, .002, .35 * k, .05); },
  cut(p, k) { const n = noise(0, .12, 'highpass', 2500, .8, 0, p, .25); env(n, .002, .55 * k, .11); tone(0, .1, 'triangle', 420, 120, .2 * k, p, .1); },
  crack(p, k) { const n = noise(0, .22, 'bandpass', 1400, 2.5, 0, p, .3); env(n, .002, .55 * k, .2); tone(0, .16, 'sine', 160, 55, .45 * k, p, .1); const m = noise(.03, .3, 'bandpass', 3000, 4, 0, p, .3); env(m, .002, .2 * k, .25); },
  thud(p, k) { tone(0, .3, 'sine', 120, 42, .5 * k, p, .15); const n = noise(0, .18, 'lowpass', 600, .7, 0, p, .1); env(n, .005, .3 * k, .18); },
  roar(p, k, d = 1) { const n = noise(0, d + .6, 'lowpass', 900, .8, 0, p, .35); env(n, .06, .55 * k, d + .55); n.f.frequency.setValueAtTime(500, n.t); n.f.frequency.linearRampToValueAtTime(1800, n.t + .15); n.f.frequency.exponentialRampToValueAtTime(380, n.t + d + .5);
    for (let i = 0; i < 18 * d; i++) { const c = noise(Math.random() * d, .03, 'highpass', 3000, .5, 0, p + (Math.random() - .5) * .4, .2); env(c, .001, .12 * k, .03); }
    tone(0, d + .3, 'sawtooth', 70, 48, .08 * k, p, .2, .05); },
  zap(p, k) { const n = noise(0, .35, 'highpass', 1800, .6, 0, p, .3); env(n, .002, .5 * k, .33); for (let i = 0; i < 5; i++) tone(i * .02, .06, 'square', 1200 + Math.random() * 2400, 300, .05 * k, p, .2); tone(0, .4, 'sine', 90, 40, .4 * k, p, .2); },
  seal(p, k) { tone(0, .07, 'square', 1250, 900, .07 * k, p, .35, .001); tone(0, .05, 'sine', 2400, 2000, .05 * k, p, .35, .001); },
  level(p, k) { tone(0, .9, 'sine', 330 * k, 330 * k, .14, p, .6); tone(0, .9, 'sine', 495 * k, 495 * k, .07, p, .6); const n = noise(0, .5, 'bandpass', 2400, 1, 0, p, .5); env(n, .02, .15, .45); },
  poof(p, k) { const n = noise(0, .4, 'lowpass', 1400, .7, 0, p, .3); env(n, .01, .45 * k, .38); n.f.frequency.setValueAtTime(2600, n.t); n.f.frequency.exponentialRampToValueAtTime(300, n.t + .35); },
  taiko(p, k) { tone(0, .55, 'sine', 95, 52, .75 * k, p, .35, .003); const n = noise(0, .09, 'lowpass', 900, .6, 0, p, .3); env(n, .002, .35 * k, .09); },
  gong(p, k) { for (const [f, g] of [[110, .3], [220.6, .16], [331, .1], [522, .06], [707, .05]]) tone(0, 3.2, 'sine', f, f * .995, g * k, p, .7, .01); },
  sheathe(p, k) { const n = noise(0, .35, 'bandpass', 3600, 3, 0, p, .2); env(n, .25, .12 * k, .33); tone(.33, .05, 'square', 1900, 1500, .12 * k, p, .3, .001); tone(.34, .12, 'sine', 3200, 3100, .06 * k, p, .5); },
  boom(p, k) { tone(0, 1.4, 'sine', 70, 30, .9 * k, p, .5, .004); const n = noise(0, 1.1, 'lowpass', 2200, .7, 0, p, .6); env(n, .005, .6 * k, 1.05); n.f.frequency.exponentialRampToValueAtTime(200, n.t + 1); },
  throw(p, k) { tone(0, .25, 'sine', 2400, 900, .06 * k, p, .2, .01); const n = noise(0, .2, 'bandpass', 3000, 6, 0, p, .2); env(n, .01, .12 * k, .2); },
  clink(p, k) { tone(0, .25, 'triangle', 3100, 3000, .12 * k, p, .4, .001); tone(0, .2, 'sine', 4700, 4650, .06 * k, p, .4, .001); },
  hurt(p, k) { tone(0, .25, 'sawtooth', 220, 90, .18 * k, p, .2); const n = noise(0, .2, 'lowpass', 1200, .7, 0, p, .1); env(n, .004, .4 * k, .2); },
  windup(p, k) { tone(0, .4, 'triangle', 300, 900, .05 * k, p, .3, .2); },
  land(p, k) { tone(0, .2, 'sine', 90, 45, .35 * k, p, .1); const n = noise(0, .25, 'lowpass', 500, .6, 0, p, .2); env(n, .004, .3 * k, .24); },
};
export function sfx(name, o = {}) { if (!live() || !SFX[name]) return; SFX[name](o.x || 0, o.k ?? 1, o.d); }
// the charge hum: rises with the charge level, stops on release
export function humSet(on, k = 0) {
  if (!live()) return;
  if (on && !hum) {
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o1.type = 'sawtooth'; o2.type = 'sawtooth'; o1.frequency.value = 110; o2.frequency.value = 110.8; f.type = 'lowpass'; f.frequency.value = 400; f.Q.value = 6; g.gain.value = 0;
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(bus(0, .4)); o1.start(); o2.start();
    const n = noise(0, 9999, 'bandpass', 1800, 1.5, 0, 0, .4);
    hum = { o1, o2, f, g, n };
  }
  if (!hum) return;
  const t = now();
  if (on) { hum.g.gain.setTargetAtTime(.05 + .05 * k, t, .05); hum.f.frequency.setTargetAtTime(400 + 1600 * k, t, .08); hum.o1.frequency.setTargetAtTime(110 * (1 + k * .5), t, .1); hum.o2.frequency.setTargetAtTime(110.8 * (1 + k * .5), t, .1); hum.n.g.gain.setTargetAtTime(.04 + .08 * k, t, .05); }
  else { hum.g.gain.setTargetAtTime(0, t, .05); hum.n.g.gain.setTargetAtTime(0, t, .05); const h = hum; hum = null; if (off) { h.o1.stop(t + .4); h.o2.stop(t + .4); h.n.src.stop(t + .4); } else setTimeout(() => { try { h.o1.stop(); h.o2.stop(); h.n.src.stop(); } catch (e) { } }, 400); }
}
// log = [{ t, n: name | 'hum', o: options | { on, k } }] in seconds from the start of the clip → a 16-bit stereo WAV (bytes)
export async function renderAudio(log, seconds, rate = 48000) {
  const prev = { ac, out, noiseBuf, verb, bed, hum };
  off = true; base = 0; hum = null; init(new OfflineAudioContext(2, Math.ceil(seconds * rate), rate));
  for (const e of log) { if (e.t < 0 || e.t >= seconds) continue; base = e.t; if (e.n === 'hum') humSet(e.o.on, e.o.k); else sfx(e.n, e.o); }
  const buf = await ac.startRendering();
  off = false; ({ ac, out, noiseBuf, verb, bed, hum } = prev);
  const n = buf.length, L = buf.getChannelData(0), R = buf.getChannelData(1), dv = new DataView(new ArrayBuffer(44 + n * 4));
  const w = (o, str) => { for (let i = 0; i < str.length; i++) dv.setUint8(o + i, str.charCodeAt(i)); };
  w(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
  dv.setUint32(24, rate, true); dv.setUint32(28, rate * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, n * 4, true);
  let peak = 0;
  for (let i = 0; i < n; i++) { const a = Math.max(-1, Math.min(1, L[i])), b = Math.max(-1, Math.min(1, R[i])); peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); dv.setInt16(44 + i * 4, a * 32767, true); dv.setInt16(46 + i * 4, b * 32767, true); }
  return { wav: new Uint8Array(dv.buffer), peak, nan: Number.isNaN(peak) };
}
