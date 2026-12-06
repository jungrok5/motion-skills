// The template's song: 8 bars at 160 BPM = 12 s. Replace everything: key, chords, sections, words (references/SONG.md).
// A token is mora:pitch:eighths (ka:A4:2 · a glide yo:A4>C5:4 · a rest r:2 · small tsu Q:1 · moraic n n:D4:2).
import { song } from '../lib/mix.js';

export const SONG = song({
  title: '火 · Spark', bpm: 160, bars: 8, seed: 2, key: 'A minor',
  chords: ['Am', 'F', 'Am', 'G', 'F', 'G', 'Am', 'Am'],
  sections: [['intro', 0, 'calm'], ['verse', 2, 'warm'], ['chorus', 4, 'action'], ['out', 7, 'outro']],
  lines: [
    ['v1', 2, 'lead', 'まだ消えない', 'It has not gone out', 'ma:A4:2 da:C5:2 ki:D5:2 e:C5:2 na:A4:2 i:G4>A4:6'],
    ['c1', 4, 'lead+choir', '燃えろ 燃えろ', 'Burn, burn', 'mo:E5:2 e:D5:1 ro:C5:5 mo:E5:2 e:G5:1 ro:E5:5 r:4'],
  ],
});
