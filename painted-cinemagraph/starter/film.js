// Last Bus — the starter: a bus shelter in a snowstorm at the foot of apartment blocks, seen low and at 3/4, its tube
// and lightbox flooding the snow pink-white, two vending machines humming beside it, a lamp post rising out of frame.
// A new topic gets its own place, light and life in this same form — see references/BRIEF.md.
import { film } from 'pc/film.js';
import { view } from 'pc/persp.js';

const cam = view({ W: 1920, H: 1080, f: 1500, horizon: .57, eye: 1.4 });
const BLOCK = '#5876a6', VEIL = '#a7b9d8';

film({
  title: 'Last Bus',
  kicker: 'Snowfall · 11:48 pm',
  caption: 'The shelter keeps its light on for whoever is still out.',
  size: [1920, 1080],
  duration: 14,
  seed: 21,
  bg: '#7d93bb',
  camera: [{ t: 0, x: -10, y: 4, zoom: 1 }, { t: 14, x: 14, y: -4, zoom: 1.06, e: 'inOut' }],
  layers: [
    { name: 'blocks', par: .3, repaint: { brushes: [15, 6.5], threshold: 22, dir: 90, spread: 10, follow: false, aspect: 1.35 }, paint: (p, k) => {
      // what shows between the blocks is snow in the air, not sky
      p.rect(-400, -300, 2700, 1300, { color: '#6d88b2', to: '#93a8cb', brush: 40, dir: -30, alpha: [.25, .5], lit: 0 });
      k.block(p, cam, { x: -14, z: 150, w: 30, h: 100, yaw: 12, color: '#6a86b2', lit: .18, live: 1, bay: 2.4, floor: 2.6, gx: .5, gy: .5 });
      k.block(p, cam, { x: 6, z: 130, w: 34, h: 90, yaw: -6, color: '#6684b0', lit: .2, live: 3, bay: 2.4, floor: 2.6, gx: .5, gy: .5 });
      k.block(p, cam, { x: -38, z: 95, w: 44, h: 80, yaw: 28, color: BLOCK, lit: .2, live: 3, bay: 2.4, floor: 2.6, gx: .5, gy: .5 });
      k.block(p, cam, { x: 44, z: 92, w: 38, h: 80, yaw: -24, color: '#5470a2', lit: .22, live: 3, bay: 2.4, floor: 2.6, gx: .5, gy: .5 });
      k.block(p, cam, { x: 12, z: 110, w: 26, h: 80, yaw: 8, color: '#607eac', lit: .2, live: 2, bay: 2.4, floor: 2.6, gx: .5, gy: .5 });
      p.haze(VEIL, .12, 0, cam.hy + 40, .32);
    } },
    { name: 'near-blocks', par: .62, repaint: { brushes: [15, 6.5, 3.4], dir: 90, spread: 10, follow: false, aspect: 1.4 }, paint: (p, k) => {
      k.block(p, cam, { x: -34, z: 52, w: 22, h: 40, yaw: 34, color: '#4e6a9e', lit: .24, live: 3, bay: 2.6, gx: .48, gy: .48 });
      k.block(p, cam, { x: 30, z: 60, w: 18, h: 34, yaw: -30, color: '#5470a4', lit: .22, live: 2, bay: 2.6, gx: .48, gy: .48 });
      p.haze(VEIL, .12, 0, cam.hy + 30, .38);
    } },
    { name: 'street', par: 1, paint: (p, k) => {
      k.snowfield(p, cam, { color: '#93a5c9', far: '#8296bf', drift: '#b4c2de', trackColor: '#7489b4', tracks: [[[-30, 30], [-6, 16], [2, 8.6], [4, 5]], [[-30, 31], [-5.4, 16.4], [2.8, 8.8], [5, 5.2]]], drifts: [[-9, 11, 4, .5], [9, 12, 5, .45]] });
      // a dark low band behind the shelter (hedges, a fence, parked cars under snow): the light reads against it
      for (let x = -40; x < 40; x += 3 + p.r() * 4) { const z = 26 + p.r() * 6, [sx, sy] = cam.P(x, 0, z), sc = cam.s(z), w = (2.5 + p.r() * 4) * sc, h = (.7 + p.r() * .9) * sc;
        const top = p.mound(sx - w / 2, sx + w / 2, sy, h, { color: p.pick(['#425787', '#3c5081', '#4a5f90']), to: '#34477a', depth: 10, brush: 5, round: .7 });
        p.snowline(top.filter((_, i) => i % 2 === 0), { h: sc * .22, taper: 2, color: '#d9e2f2' }); }
      // a low shop at the right edge, shut for the night
      const shop = k.solid(p, k.box(cam, { x: 13.5, z: 22, w: 12, d: 6, h: 3.6, yaw: 12 }), { color: '#6d84b0', side: '#5a6e9c', top: '#dfe6f4', brush: 5 });
      for (const u of [.12, .42, .72]) p.face(shop.front, u, 0, u + .18, .62, { color: '#34406a', brush: 3, alpha: [.4, .6] });
      p.face(shop.front, .44, .7, .6, .86, { color: '#f4cf8e', brush: 2, alpha: [.6, .9], lit: 0 });   // a lit transom over the door
      p.snowline([shop.front.at(0, 1), shop.front.at(1, 1)], { h: 12, taper: 3 });
      // the lamp post, rising out of frame; wires across
      k.post(p, cam, { x: 6.2, z: 13.5, h: 11, color: '#4b5072', wires: [[-.6, [-200, 140], 60], [.6, [2200, 80], 30]], lamp: { id: 'lamp', dx: -1.2, dy: 1.4, color: '#ffcf96', kind: 'steady', k: .5 } });
      // footprints toward the shelter, stopping short of its lit bank
      for (let i = 0; i < 7; i++) { const zz = 5.6 + i * .55, xx = -1.2 + Math.sin(i * 1.3) * .25 + (i % 2 ? .18 : -.18), [sx, sy] = cam.P(xx, 0, zz), s = cam.s(zz); p.ellipse(sx, sy, s * .11, s * .035, { color: '#6f84b0', brush: 2, alpha: [.4, .6] }); }
      // the shelter, then the machines in front of its right end
      k.shelter3(p, cam, { x: -2.2, z: 12.5, yaw: -18, roof: '#cf9f3a', light: '#ffc39c', spill: '#ecb3ab', glass: '#f6bf9f', bench: '#9a5a36', ad: '#ffe3cc', adLight: '#ffd9bf',
        poster: (p, f) => { p.face(f, .2, .45, .8, .8, { color: '#e8716a', brush: 3, alpha: [.3, .5], lit: .2 }); p.face(f, .2, .2, .8, .27, { color: '#4b5a8c', brush: 2 }); } });
      k.vend(p, cam, { x: 1.45, z: 11.7, yaw: -18, color: '#e598bd', id: 'vend-pink', light: '#ffd9e4' });
      k.vend(p, cam, { x: 2.45, z: 11.4, yaw: -18, color: '#93c0e4', id: 'vend-blue', light: '#e4f1ff', goods: ['#ffffff', '#3a7bd5', '#f2c14e', '#e25a4f'] });
      p.ground(-200, cam.hy, 2300, 500);
    } },
    { name: 'near', par: 1.35, paint: (p) => {
      p.mound(-300, 700, 1080, 70, { color: '#b6c3df', to: '#7f93bd', depth: 300 });
      p.mound(1350, 2250, 1090, 90, { color: '#b1bfdc', to: '#7b8fba', depth: 300 });
    } },
  ],
  weather: { kind: 'snow', amount: 1.1, wind: -75, gusts: [{ at: 5.5, dur: 3, k: 1.2 }] },
  events: [
    { do: 'windows', at: 1.6, n: 3, stagger: 2.4 },
    { do: 'flicker', light: 'shelter-tube', at: 2.8, dur: .7 },
    { do: 'sweep', layer: 'street', at: 4.2, dur: 3.6, from: [2400, 900], to: [-500, 860], r: 620, flat: .24, color: '#fff0d0', a: .5 },
    { do: 'slide', ledge: 'shelter-roof', x: .82, w: 40, at: 8.9, ant: .8 },
  ],
  life: { windows: 5 },
  grade: { vignette: .28, grain: .05, bloom: .08, tone: '#2c3a66' },
});
