// anime-music-video · song.mjs — the song alone (no picture): WAV, optional stems, and a spectrogram to look at.
//   node <skill>/scripts/song.mjs song.js                    → out/song.wav + out/song-spectrum.png
//   node <skill>/scripts/song.mjs song.js --stems            → also out/song-vox.wav, -band, -fx
// Picture events are not known here (the film adds its sound effects in render.mjs); --events events.json adds them.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { execSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const file = args.find(a => a.endsWith('.js'));
if (!file || !existsSync(file)) { console.error('usage: song.mjs song.js [--stems] [--events events.json] [--out out/song.wav]'); process.exit(1); }
const { SONG } = await import(pathToFileURL(resolve(file)).href), { wav, peak, rms } = await import(pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), '..', 'lib', 'dsp.js')).href);
const out = resolve(opt('out', 'out/song.wav')), sr = +opt('rate', 48000); mkdirSync(dirname(out), { recursive: true });
const events = opt('events') ? JSON.parse(readFileSync(opt('events'), 'utf8')) : [];
const t0 = Date.now(), o = await SONG.render({ sr, events, stems: args.includes('--stems'), onProgress: k => process.stdout.write(`\r  ${Math.round(k * 100)}%`) });
writeFileSync(out, wav(o[0], o[1], sr));
console.log(`\n${out}  (${SONG.dur.toFixed(2)} s, ${SONG.bars} bars at ${SONG.bpm} BPM, peak ${peak(o[0]).toFixed(2)}, rms ${rms(o[0]).toFixed(3)}, ${((Date.now() - t0) / 1000).toFixed(1)} s)`);
if (o.stems) for (const [k, [L, R]] of Object.entries(o.stems)) { const f = out.replace(/\.wav$/, `-${k}.wav`); writeFileSync(f, wav(L, R, sr)); console.log(f); }
const png = out.replace(/\.wav$/, '-spectrum.png');
try { execSync(`ffmpeg -y -loglevel error -i "${out}" -lavfi "showspectrumpic=s=1600x500:legend=1:scale=log:fscale=log" "${png}"`); console.log(png); } catch { console.log('(no ffmpeg: no spectrogram)'); }
