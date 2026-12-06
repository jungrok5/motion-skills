// anime-music-video · mix.js — the song as data, and the mix. song() reads a song written as bars, chords, sections and
// lyric lines in "mora:pitch:eighths" and returns the object film.js plays: lines with note times for the subtitles, and
// render() — voices sung by voice.js, the band arranged by band.js, picture events turned into sound by sfx.js, then a
// sidechain duck, reverb sends, bus compression and a −1 dBFS limiter. Same samples in the browser (♪) and in Node (MP4).
//
//   export const SONG = song({ bpm: 160, bars: 36, seed: 4,
//     chords: ['Dm', 'Dm', 'Bb', 'C', …],                      // one per bar ('N' = no chord)
//     sections: [['intro', 0, 'calm'], ['verse', 4, 'warm'], …],   // styles: calm warm dread action sad ritual stop wrath outro
//     lines: [['v1', 4, 'lead', '灯せ', 'Light it', 'to:D4:2 mo:F4:2 se:A4:4 r:2 …'], …] });
// A token is mora:pitch:eighths — `ka:A4:2`, a glide `yo:A4>C5:4`, a rest `r:2`, the small tsu `Q:1`, the moraic n `n:D4:2`.
// A line starts at its bar (fractions allowed: 4.5 = beat 3 of bar 4). Voices: lead, low, child, whisper, choir, lead+choir.
import { db, rng, addPan, addInto, reverb, compress, limit, filt, rms, coef, clamp } from './dsp.js';
import { sing, choir, VOICES, parseMora } from './voice.js';
import { renderBand } from './band.js';
import { FX, MAP, LEVEL } from './sfx.js';

export function parseLine(str, startE8) {
  const notes = []; let t = startE8;
  for (const tok of str.trim().split(/\s+/)) {
    const p = tok.split(':'); let mora = p[0], pitch = p[1], d = +p[p.length - 1];
    if (p.length === 2) pitch = null;
    if (!(d > 0)) throw new Error(`bad token "${tok}" (mora:pitch:eighths)`);
    if (mora === 'r' || mora === '-') { t += d; continue; }
    if (mora !== 'Q' && mora !== 'q') parseMora(mora);   // throws on a bad mora
    notes.push({ mora, pitch: pitch || (notes.length ? notes[notes.length - 1].pitch : 'A4'), t, d });
    t += d;
  }
  return notes;
}

export function song(def) {
  const S = { bpm: 160, seed: 1, key: 'D minor', mix: {}, ...def };
  S.beat = 60 / S.bpm; S.e8 = S.beat / 2; S.bar = S.beat * 4; S.dur = S.bars * S.bar;
  S.lines = (def.lines || []).map(([id, bar, voice, ja, en, str]) => ({ id, bar, voice, ja, en, notes: parseLine(str, bar * 8) }));
  S.render = o => renderSong(S, o);
  return S;
}

const tick = () => new Promise(r => setTimeout(r, 0));
// o: { events (from film.events()), sr, dur, onProgress(k), stems (return stems too) }
export async function renderSong(S, o = {}) {
  const sr = o.sr || 48000, dur = o.dur || S.dur, N = Math.ceil(sr * dur), mk = () => [new Float32Array(N), new Float32Array(N)];
  const M = { vox: 3, band: -3, sfx: 0, verb: -14, duck: 4, ...S.mix }, prog = o.onProgress || (() => { });
  const lines = S.lines.filter(l => l.notes.length), steps = lines.length + 3; let done = 0;
  const step = async () => { prog(++done / steps); await tick(); };
  // ---- voices
  const vox = mk(), vsend = mk();
  for (const l of lines) {
    const parts = [], v = l.voice || 'lead';
    if (v === 'choir' || v.includes('+choir')) for (const c of choir(l.notes, { sr, e8: S.e8 })) parts.push({ ...c, g: v === 'choir' ? .9 : .45 });
    const base = v.replace('+choir', ''); if (base !== 'choir') parts.push({ ...sing(l.notes, { sr, e8: S.e8, voice: VOICES[base] || VOICES.lead, seed: hashStr(l.id) }), pan: 0, g: base === 'whisper' ? .8 : 1 });
    for (const p of parts) addPan(vox[0], vox[1], p.buf, p.at, p.g * db(M.vox), p.pan);
    await step();
  }
  for (const ch of vox) { filt(ch, 'hp', 110, .7, 0, sr); filt(ch, 'peak', 3000, .9, 2.5, sr); filt(ch, 'highshelf', 9000, .7, -3, sr); }
  compress(vox[0], vox[1], sr, { th: -20, ratio: 3, attack: .004, release: .09, makeup: 4 });
  addInto(vsend[0], vox[0], 0, .9); addInto(vsend[1], vox[1], 0, .9);
  // ---- band
  const B = renderBand(S, sr, dur); await step();
  const band = mk(), bsend = mk();
  const lv = { drums: 0, bass: 0, gtr: -1, keys: -2, strings: -1, synth: -3, ...(S.levels || {}) };
  for (const [k, [L, R]] of Object.entries(B)) { const g = db(lv[k] + M.band); addInto(band[0], L, 0, g); addInto(band[1], R, 0, g); if (k === 'keys' || k === 'strings' || k === 'synth') { addInto(bsend[0], L, 0, g * .6); addInto(bsend[1], R, 0, g * .6); } }
  // ---- sound effects from picture events
  const fx = mk(), map = { ...MAP, ...(S.sfx || {}) }, R = rng(S.seed + 99);
  for (const e of o.events || []) {
    const fnm = map[e.kind]; if (!fnm) continue;
    for (const [off, name, opt] of fnm(e)) {
      const make = FX[name]; if (!make) continue;
      const b = make(sr, { seed: Math.floor(R() * 1e6), ...(opt || {}) });
      addPan(fx[0], fx[1], b, Math.round((e.t + off) * sr), db((LEVEL[name] ?? -12) + (e.db || 0) + M.sfx), e.pan || 0);
    }
  }
  await step();
  // ---- duck the band under the voice and under big hits (sidechain), then sum with reverb
  const env = new Float32Array(N), at = coef(.01, sr), rl = coef(.18, sr); let e = 0;
  for (let i = 0; i < N; i++) { const x = Math.max(Math.abs(vox[0][i]), Math.abs(fx[0][i]) * .6); e = x > e ? at * e + (1 - at) * x : rl * e + (1 - rl) * x; env[i] = e; }
  const ref = Math.max(1e-4, rms(env) * 2.2), dk = db(-M.duck);
  for (let i = 0; i < N; i++) { const g = 1 - (1 - dk) * clamp(env[i] / ref); band[0][i] *= g; band[1][i] *= g; }
  const sendL = new Float32Array(N), sendR = new Float32Array(N);
  for (let i = 0; i < N; i++) { sendL[i] = vsend[0][i] + bsend[0][i] + fx[0][i] * .4; sendR[i] = vsend[1][i] + bsend[1][i] + fx[1][i] * .4; }
  const [wl, wr] = reverb(sendL, sendR, sr, { decay: .84, damp: .4, pre: .03, size: 1.1 });
  const out = mk(), wg = db(M.verb);
  for (let i = 0; i < N; i++) { out[0][i] = vox[0][i] + band[0][i] + fx[0][i] + wl[i] * wg; out[1][i] = vox[1][i] + band[1][i] + fx[1][i] + wr[i] * wg; }
  // ---- master: glue compression, a gentle tilt, fades at the ends, limiter
  filt(out[0], 'hp', 28, .7, 0, sr); filt(out[1], 'hp', 28, .7, 0, sr);
  compress(out[0], out[1], sr, { th: -14, ratio: 2.2, attack: .012, release: .2, makeup: 3 });
  const pk = Math.max(rms(out[0]), rms(out[1])), norm = .2 / Math.max(1e-5, pk); for (const ch of out) for (let i = 0; i < N; i++) ch[i] *= norm;
  const fo = Math.round(sr * Math.min(1.5, dur * .1)); for (const ch of out) for (let i = 0; i < fo; i++) ch[N - 1 - i] *= i / fo;
  limit(out[0], out[1], sr, db(-1));
  await step();
  if (o.stems) out.stems = { vox, band, fx, verb: [wl, wr] };
  return out;
}
function hashStr(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) % 100000 + 1; }
