// Last Bus — the starter: a bus stop on a snowing night at the foot of apartment towers, a vending machine humming
// beside it, the ad panel's tube stuttering, a car's lights crossing the snow. Runs as it is.
// A new topic gets its own place, light, weather, life and words — see references/BRIEF.md.
import { film } from 'pc/film.js';

film({
  title: 'Last Bus',
  kicker: 'Snowfall · 11:48 pm',
  caption: 'The shelter keeps its light on for whoever is still out.',
  size: [1920, 1080],
  duration: 14,
  seed: 21,
  bg: '#141c3c',
  camera: [{ t: 0, x: -14, y: 4, zoom: 1 }, { t: 14, x: 18, y: -6, zoom: 1.065, e: 'inOut' }],
  layers: [
    { name: 'sky', par: 0, paint: (p, k) => k.sky(p, { top: '#18214a', bottom: '#6a76ad', horizon: .8, glow: [980, 700, 900], glowColor: '#9a86b8', glowA: .3 }) },
    { name: 'far', par: .32, blur: 2.4, paint: (p, k) => {
      const blocks = [[-120, 300, 560], [190, 230, 640], [430, 260, 520], [700, 210, 700], [1180, 280, 600], [1430, 240, 690], [1700, 300, 560]];
      for (const [x, w, h] of blocks) k.tower(p, { x, base: 820, w, h, side: w * .12, color: '#5160a0', cols: Math.round(w / 34), rows: Math.round(h / 34), lit: .26, live: 2, snow: 0 });
      p.haze('#aab6e0', .5, 200, 820);
    } },
    { name: 'mid', par: .62, blur: .9, paint: (p, k) => {
      k.tower(p, { x: -60, base: 830, w: 380, h: 600, side: 60, color: '#43518e', cols: 8, rows: 15, lit: .32, live: 3 });
      k.tower(p, { x: 1410, base: 830, w: 420, h: 640, side: -70, color: '#46559a', cols: 9, rows: 16, lit: .3, live: 3 });
      p.haze('#9eabd8', .32, 160, 830);
    } },
    { name: 'street', par: 1, paint: (p, k) => {
      k.ground(p, { y: 790, color: '#a7abe0', far: '#7179bb', tracks: [[[1980, 900], [1300, 910], [600, 922], [-60, 934]], [[1980, 960], [1200, 975], [500, 990], [-60, 1004]]] });
      k.tree(p, { x: 215, base: 830, h: 470, w: 13, depth: 4 });
      p.wire([1600, 395], [2100, 330], 40, { color: '#1c2138' }); p.wire([1600, 395], [-100, 250], 120, { color: '#1c2138' }); p.wire([1660, 395], [-100, 285], 140, { color: '#1c2138' });
      k.shelter(p, { x: 470, base: 850, w: 640, h: 330, adSide: 'right', ad: '#f8e4c0', light: '#ffc49c', r: 260, reach: 820, k: .95, a: .5, poolA: .8, frame: '#283055', bench: '#a0643c', glass: '#3f4d82',
        poster: (p, x, y, w, h) => { p.ellipse(x + w / 2, y + h * .4, w * .3, w * .3, { color: '#ea6f62', brush: 4, alpha: [.2, .4], lit: .2 }); p.rect(x + w * .18, y + h * .76, w * .64, 9, { color: '#3d4a7a', brush: 3 }); p.rect(x + w * .3, y + h * .84, w * .4, 6, { color: '#3d4a7a', brush: 3 }); } });
      k.vending(p, { x: 1150, base: 852, w: 112, h: 236, color: '#ec86a6', id: 'vending', light: '#ffc6c0', r: 200, reach: 520, k: .6 });
      k.vending(p, { x: 1268, base: 852, w: 112, h: 236, color: '#8fbde6', id: 'vending-2', light: '#dcefff', r: 200, reach: 420, k: .3, goods: ['#ffffff', '#3a7bd5', '#f2c14e', '#e25a4f', '#7cc47a'] });
      k.pole(p, { x: 1640, base: 860, h: 640, w: 14, arm: 110, lamp: { id: 'lamp', dx: -84, color: '#ffc98a', r: 170, reach: 620, k: .6, kind: 'steady', w: 34, pool: [1560, 880, 320, 70] } });
      p.ledge('lamp-arm', 1585, 1695, 262, { ground: 868 });
      p.ground(-100, 830, 2100, 300);
    } },
    { name: 'near', par: 1.35, blur: 1.6, paint: (p, k) => {
      p.mound(-260, 760, 1050, 80, { color: '#c4cbe9', to: '#6f7bb0', depth: 300 });
      p.mound(1240, 2200, 1066, 90, { color: '#bfc6e6', to: '#6b77ad', depth: 300 });
    } },
  ],
  weather: { kind: 'snow', amount: 1.05, wind: -26, gusts: [{ at: 5.5, dur: 3, k: 1.8 }] },
  events: [
    { do: 'flicker', light: 'shelter-ad', at: 2.8, dur: .7 },
    { do: 'windows', at: 1.6, n: 2, stagger: 3.4 },
    { do: 'slide', ledge: 'shelter-roof', x: .8, w: 40, at: 8.9, ant: .8 },
    { do: 'sweep', layer: 'street', at: 4.2, dur: 3.6, from: [2300, 930], to: [-400, 950], r: 560, flat: .24, color: '#fff0d0', a: .62 },
  ],
  life: { windows: 4 },
  grade: { vignette: .4, grain: .07 },
});
