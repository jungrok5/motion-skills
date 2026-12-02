// __TITLE__ — a new painted cinemagraph. This skeleton is the contract, not a look: a sky, a far layer, one lit place on
// the ground, weather, a loop. Replace all of it from BRIEF.md — the place, its light, the weather, the life, the words.
// references/LOOK.md (painting) · references/LIFE.md (what moves) · references/BRIEF.md (the form and the review).
import { film } from 'pc/film.js';

film({
  title: 'Replace: __TITLE__',
  kicker: 'Replace: place · weather · hour',
  caption: 'Replace: one line about who this light is for.',
  size: [1920, 1080],           // or [1080, 1920] for a phone
  duration: 10,
  seed: 1,
  loop: true,                   // every motion returns to its start at t = duration (seamless); events then must too
  bg: '#141b36',
  camera: [{ t: 0, x: 0, y: 0, zoom: 1 }],       // held (it still breathes); a non-loop film may push in ≤ 1.16
  layers: [
    { name: 'sky', par: 0, paint: (p, k) => k.sky(p, { top: '#1a2248', bottom: '#5c6aa3' }) },
    { name: 'far', par: .35, blur: 2, paint: (p, k) => {
      k.tower(p, { x: 200, base: 800, w: 320, h: 520, color: '#4b5890', live: 2 });
      k.tower(p, { x: 1300, base: 800, w: 360, h: 560, side: -50, color: '#47548a', live: 2 });
      p.haze('#a9b4de', .4, 260, 800);
    } },
    { name: 'place', par: 1, paint: (p, k) => {
      k.ground(p, { y: 800, color: '#a9aee0', far: '#727ab9' });
      p.light('window', { x: 960, y: 640, r: 180, color: '#ffc896', a: .5, reach: 520, k: .8, sx: 1.4, sy: .7 });
      p.rect(800, 540, 320, 260, { color: '#7a5a6e', brush: 6, dir: 90, alpha: [.2, .45], rough: .3 });
      p.rect(840, 580, 240, 150, { color: '#ffe0b8', brush: 5, alpha: [.15, .3] });
      p.snowcap(790, 1130, 540, { h: 20 });
      p.pool(960, 820, 300, 60, '#ffc896', .6);
    } },
  ],
  weather: { kind: 'snow', amount: 1 },
  events: [],
  life: { windows: 2 },
});
