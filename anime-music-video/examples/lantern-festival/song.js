// 灯せ · Light It — the song of the worked example (original words and melody). 160 BPM, D minor, 36 bars ≈ 54 s;
// the last chorus goes up a tone to E minor. Read by film.html (♪ in the browser) and by scripts/song.mjs (the WAV).
import { song } from '../../lib/mix.js';

export const SONG = song({
  title: '灯せ · Light It', bpm: 160, bars: 36, seed: 7, key: 'D minor → E minor',
  chords: [
    'Dm', 'Dm', 'Bb', 'C',                    // 0  intro — one lantern in the rain
    'Dm', 'Bb', 'F', 'C', 'Gm', 'A',          // 4  verse — the girl and her friend at the stall
    'Bb', 'C', 'A', 'A',                      // 10 pre — the soot moth comes, the lanterns gutter
    'Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'A', 'A', // 14 chorus — they fight it with the festival fire
    'Gm', 'Dm', 'Bb', 'A',                    // 22 bridge — the fire is out; a hand held
    'A', 'A',                                 // 26 stop — "now."
    'Em', 'C', 'G', 'D', 'Em', 'C',           // 28 final chorus, up a tone — every lantern at once
    'Em', 'Em',                               // 34 outro — the sky full of lights
  ],
  sections: [['intro', 0, 'calm'], ['verse', 4, 'warm'], ['pre', 10, 'dread'], ['chorus', 14, 'action'], ['bridge', 22, 'sad'],
    ['stop', 26, 'stop'], ['final', 28, 'wrath'], ['outro', 34, 'outro']],
  lines: [
    ['v1', 4, 'lead', '暗い路地に 灯りひとつ', 'In the dark lane, a single light', 'ku:D4:1 ra:F4:1 i:A4:2 ro:G4:1 ji:F4:1 ni:E4:2 a:F4:1 ka:G4:1 ri:A4:2 hi:C5:1 to:A4:1 tsu:A4:4'],
    ['v2', 7, 'lead', '消えないで まだ歌える', "Don't go out — I can still sing", 'ki:A4:1 e:G4:1 na:F4:1 i:G4:1 de:A4:4 ma:D5:1 da:C5:1 u:A4:1 ta:G4:1 e:F4:1 ru:E4>D4:5'],
    ['p1', 10, 'low', '影が来る 息を止めて', 'The shadow comes — hold your breath', 'ka:D4:2 ge:D4:1 ga:F4:1 ku:E4:2 ru:A3:2 i:D4:2 ki:D4:1 o:F4:1 to:G4:2 me:A4:2 te:A4>Bb4:8'],
    ['c1', 14, 'lead', '灯せ 灯せ 夜を焼いて', 'Light it, light it — burn the night', 'to:A4:1 mo:A4:1 se:D5:2 to:A4:1 mo:A4:1 se:E5:2 yo:F5:2 ru:E5:1 o:D5:1 ya:C5:2 i:A4:1 te:A4:5'],
    ['c2', 18, 'lead', 'ふたりの火で 明日へ', 'With the fire of two, on to tomorrow', 'fu:F5:1 ta:E5:1 ri:D5:2 no:C5:1 hi:D5:3 de:A4:2 a:Bb4:2 su:A4:2 e:G4>A4:10'],
    ['b1', 22, 'lead', '震える手を 離さないで', "Don't let go of my shaking hand", 'fu:D5:2 ru:C5:1 e:Bb4:1 ru:A4:4 te:G4:2 o:A4:2 ha:Bb4:2 na:A4:2 sa:G4:2 na:F4:2 i:E4:2 de:A4:6'],
    ['s1', 26.5, 'whisper', 'いま', 'Now.', 'i:A4:2 ma:A4:6'],
    ['f1', 28, 'lead+choir', '灯せ 灯せ 空を焼いて', 'Light it, light it — set the sky alight', 'to:B4:1 mo:B4:1 se:E5:2 to:B4:1 mo:B4:1 se:F#5:2 so:G5:2 ra:F#5:1 o:E5:1 ya:D5:2 i:B4:1 te:B4:5'],
    ['f2', 31, 'lead+choir', '消えない火で 明日へ', 'With a fire that will not go out, to tomorrow', 'ki:G5:1 e:F#5:1 na:E5:1 i:D5:1 hi:E5:4 de:B4:2 a:C5:2 su:B4:2 e:A4>B4:10'],
    ['o1', 34, 'choir', 'あかり', 'Light.', 'a:E4:4 ka:G4:4 ri:B4:8'],
  ],
});
