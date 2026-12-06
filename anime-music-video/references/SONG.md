# SONG — notation, voices, band, sound effects, mix

The song is data (`song.js`) rendered by code (`lib/voice.js`, `band.js`, `sfx.js`, `mix.js`). The same render runs in
the browser (the live page's ♪ button) and in Node (`render.mjs`, `song.mjs`), so what you hear on the page is what the
MP4 carries.

## song.js
```js
import { song } from './lib/mix.js';
export const SONG = song({
  title: '灯せ · Light It', bpm: 160, bars: 36, seed: 7,
  chords: ['Dm', 'Dm', 'Bb', 'C', …],                 // one per bar: Dm F/A A7 Bbmaj7 Gm7 Csus4 D5 A7b9 · 'N' = none
  sections: [['intro', 0, 'calm'], ['verse', 4, 'warm'], …],   // [name, first bar, style]
  lines: [['v1', 4, 'lead', '暗い路地に 灯りひとつ', 'In the dark lane, a single light',
           'ku:D4:1 ra:F4:1 i:A4:2 ro:G4:1 ji:F4:1 ni:E4:2 a:F4:1 ka:G4:1 ri:A4:2 hi:C5:1 to:A4:1 tsu:A4:4'], …],
  mix: { vox: 3, band: -3, sfx: 0, verb: -14, duck: 4 },   // optional, dB
  levels: { drums: 0, bass: 0, gtr: -1, keys: -2, strings: -1, synth: -3 },
  sfx: { myKind: e => [[0, 'chime', { fs: [880, 1320] }]] }, // optional: your own picture-event kinds
});
```
- **Tokens** `mora:pitch:eighths`. Mora: `ka ki ku ke ko`, `sa shi su …`, `ta chi tsu …`, `na ni …`, `ha hi fu …`,
  `ma …`, `ya yu yo`, `ra …`, `wa`, `ga za da ba pa` rows, `kya ryu sho …`, a bare vowel `a i u e o`, `n` (moraic n,
  nasal at the next consonant's place), `Q` (small tsu: a held closure), `r` (a rest, no pitch: `r:2`). Pitch: `A4`,
  `C#5`, `Bb3`, a glide `E4>D4` (bends in the second half). Eighths: 1 = a half beat.
- **A line starts at its bar** (8 eighths a bar; `26.5` = beat 3 of bar 26). Lines may not overlap in one voice.
- **Words.** Write Japanese that a singer could sing — one mora per note, long vowels on held notes, the consonant
  *before* the beat (voice.js places consonants ahead of the vowel onset, so the vowel lands on the beat). Give every
  line its English; the English is the subtitle track.
- **Voices:** `lead` (light chest-head voice), `low`, `child`, `whisper` (unvoiced — for the stop-time), `choir`
  (four singers, detuned and panned), `lead+choir` (doubles the lead for choruses).
- **Melody shape** of the genre: verse in the middle of the range, stepwise; pre-chorus low and tense (a semitone push
  at the end: `A4>Bb4`); chorus high, leaps of a fourth/fifth on the title word; the last chorus up a tone (write new
  chords and pitches — the arranger follows the chords you give).

## Band styles (`sections[i][2]`)
| style | drums | bass | guitars | keys / strings | other |
|---|---|---|---|---|---|
| `calm` | — | whole notes, soft | — | piano arpeggio, strings pad (low) | bell on section start |
| `warm` | kick 1 · 3&, snare 2 · 4, hats 8ths | quarters | clean arpeggio (plucked) | piano chord per bar, strings | |
| `dread` | four-on-floor kick + toms, snare roll into the next section | quarters | power chords from the 3rd bar | strings tremolo | |
| `action` | rock beat (kick 1, 2&, 3, 3&), crash every 2 bars, fills | 8ths | double-tracked distorted power chords, accents on 1, 2&, 4 | strings an octave up | 16th synth arp |
| `sad` | half-time (kick 1, snare 3) | whole notes | — | piano, strings | |
| `ritual` | taiko | | | | temple bell |
| `stop` | one hit on beat 1 | one note | one chord | — | silence after |
| `wrath` | `action` with 16th hats | 8ths | as `action` | | |
| `outro` | — | soft | — | piano arpeggio | |
Every section start rings a bell; every section end gets a fill and a reverse swell.

## Sound effects from the picture
Shots declare `events: [[beat, kind, opts]]`; render.mjs (and the live ♪) turn them into sounds with `sfx.js` `MAP`:
`whoosh dash hit punch impact flash slash fire ignite riser boom shatter step rain wind bell heartbeat page brush chime
crowd drop thunder lantern`; `cut silence title beat` are silent markers. Options: `d` (length s), `db`, `pan` (−1…1),
`f` (bell pitch). Give every hit an event; let weather run under whole shots (`rain` with `d`).

## The mix (mix.js)
vox (EQ: high-pass 110 Hz, +2.5 dB at 3 kHz, compression) · band stems · sfx → the band **ducks** under the voice and
the big hits (−4 dB) → one plate reverb on vox, keys, strings, synth and sfx → bus compression → normalise → fade the
last 1.5 s → limiter at −1 dBFS. `check.mjs` fails on NaN, a peak over 1 or silence.

## Checking by ear and by numbers
- `node <skill>/scripts/song.mjs song.js` → `out/song.wav` and `out/song-spectrum.png`: sections must look different, the
  voice's harmonics must stand above the band in the 300 Hz–3 kHz band, the stop-time must be dark.
- `node <skill>/scripts/voice-check.mjs` after any change to voice.js: formants of a i u e o in range, pitch within
  25 cents, the vowels within 2× loudness of each other.
