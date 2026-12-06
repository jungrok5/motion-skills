// anime-music-video · voice-check.mjs — measures the singer, so a change to voice.js (or a new voice) is heard by numbers:
//   1. vowel formants: the tract's impulse response for each vowel shape, F1/F2 against Japanese vowel ranges
//   2. pitch: a sung scale, f0 by autocorrelation in the middle of each note, against the written note (± 25 cents)
//   3. loudness: each vowel sung on one pitch; the loudest / quietest RMS must stay under 2× (VOW[v].g compensates)
//   node <skill>/scripts/voice-check.mjs [--voice lead|low|child] [--wav out/voice-check.wav]
import { writeFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const lib = join(dirname(fileURLToPath(import.meta.url)), '..', 'lib');
const { Tract, VOW, VOICES, sing } = await import(pathToFileURL(join(lib, 'voice.js')).href);
const { mtof, midi, rms, wav } = await import(pathToFileURL(join(lib, 'dsp.js')).href);
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const V = VOICES[opt('voice', 'lead')], sr = 48000; let bad = 0;
const fail = m => { bad++; console.log('FAIL ' + m); };
// 1 · formants
const RANGE = { a: [[650, 950], [1100, 1550]], i: [[220, 420], [2100, 3100]], u: [[280, 480], [950, 1500]], e: [[380, 620], [1750, 2450]], o: [[380, 620], [700, 1150]] };
const out = [];
for (const v of 'aiueo') {
  const T = new Tract(sr, 44); T.shape(VOW[v]); for (let i = 0; i < 400; i++) T.move(.01, .01);
  const N = 8192, y = new Float64Array(N); for (let i = 0; i < N; i++) y[i] = T.step(i === 0 ? 1 : 0, 0, 0);
  const mag = []; for (let f = 100; f < 4000; f += 10) { let re = 0, im = 0; const w = 2 * Math.PI * f / sr; for (let i = 0; i < N; i++) { re += y[i] * Math.cos(w * i); im -= y[i] * Math.sin(w * i); } mag.push([f, Math.hypot(re, im)]); }
  const pk = []; for (let i = 1; i < mag.length - 1; i++) if (mag[i][1] > mag[i - 1][1] && mag[i][1] > mag[i + 1][1]) pk.push(mag[i][0]);
  const [r1, r2] = RANGE[v], ok = pk[0] >= r1[0] && pk[0] <= r1[1] && pk[1] >= r2[0] && pk[1] <= r2[1];
  out.push(`${v} F1 ${pk[0]} F2 ${pk[1]}`); if (!ok) fail(`vowel ${v}: F1 ${pk[0]} (${r1.join('–')}), F2 ${pk[1]} (${r2.join('–')})`);
}
if (out.length && !bad) console.log('ok   vowel formants · ' + out.join(' · '));
// 2 · pitch
const scale = ['D4', 'E4', 'F4', 'G4', 'A4', 'C5', 'D5'], e8 = .1875, notes = scale.map((p, i) => ({ mora: 'a', pitch: p, t: i * 4, d: 4 }));
const s = sing(notes, { sr, e8, voice: V, seed: 3 }); let worst = 0;
scale.forEach((p, i) => {
  const mid = Math.round(((i * 4 + 2) * e8) * sr) - s.at, n = 4096, x = s.buf.subarray(mid - n / 2, mid + n / 2), f0 = mtof(midi(p));
  let best = 0, lag = 0; for (let L = Math.floor(sr / (f0 * 1.3)); L < sr / (f0 * .77); L++) { let c = 0; for (let k = 0; k < n - L; k++) c += x[k] * x[k + L]; if (c > best) { best = c; lag = L; } }
  // parabolic refinement
  const ac = L => { let c = 0; for (let k = 0; k < n - L; k++) c += x[k] * x[k + L]; return c; }, a = ac(lag - 1), b = ac(lag), c = ac(lag + 1), d = (a - c) / (2 * (a - 2 * b + c) || 1);
  const cents = 1200 * Math.log2((sr / (lag + d)) / f0); worst = Math.max(worst, Math.abs(cents));
});
if (worst > 25) fail(`pitch off by ${worst.toFixed(0)} cents`); else console.log(`ok   pitch within ${worst.toFixed(0)} cents over ${scale.join(' ')}`);
// 3 · loudness
const L = {}; for (const v of 'aiueo') { const r = sing([{ mora: v, pitch: 'A4', t: 0, d: 6 }], { sr, e8, voice: V, seed: 1 }); L[v] = rms(r.buf, Math.round(.4 * sr), Math.round(.5 * sr)); }
const spread = Math.max(...Object.values(L)) / Math.min(...Object.values(L));
if (spread > 2) fail(`vowel loudness spread ${spread.toFixed(2)}× (> 2×): ${JSON.stringify(Object.fromEntries(Object.entries(L).map(([k, v]) => [k, +v.toFixed(3)])))}`);
else console.log(`ok   vowel loudness spread ${spread.toFixed(2)}×`);
if (opt('wav')) { const f = resolve(opt('wav')); writeFileSync(f, wav(s.buf, s.buf, sr)); console.log(f); }
console.log(bad ? `${bad} problem(s)` : 'ok');
process.exit(bad ? 1 : 0);
