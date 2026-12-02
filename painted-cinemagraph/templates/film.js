// __TITLE__ — a new painted cinemagraph. This skeleton is the form, not a look: the low 3/4 camera, blocks leaving the
// frame at the top, a snow field, one lit place (here a placeholder box) throwing its light onto the snow, a snowstorm,
// a loop. Replace the place and everything about it from BRIEF.md — what it is, its light, its life, the words.
// references/LOOK.md (painting, light, the form) · references/LIFE.md (what moves) · references/BRIEF.md (the review).
import { film } from 'pc/film.js';
import { view, box } from 'pc/persp.js';

const cam = view({ W: 1920, H: 1080, f: 1500, horizon: .57, eye: 1.4 });     // keep: the style's eye
const place = box(cam, { x: -1.8, z: 12.5, w: 5, d: 3, h: 2.6, yaw: -18 });   // replace: your place, in metres
const S = cam.s(12.5);

film({
  title: 'Replace: __TITLE__',
  kicker: 'Replace: place · weather · hour',
  caption: 'Replace: one line about who this light is for.',
  size: [1920, 1080],           // or [1080, 1920] for a phone (move the horizon and the place)
  duration: 10,
  seed: 1,
  loop: true,                   // every motion returns to its start at t = duration (seamless)
  bg: '#7d93bb',
  camera: [{ t: 0, x: 0, y: 0, zoom: 1 }],       // held (it breathes); a non-loop film may push in ≤ 1.16
  layers: [
    { name: 'blocks', par: .3, repaint: { brushes: [15, 6.5], threshold: 22, dir: 90, spread: 10, follow: false, aspect: 1.35 }, paint: (p, k) => {
      p.rect(-400, -300, 2700, 1300, { color: '#6d88b2', to: '#93a8cb', brush: 40, dir: -30, alpha: [.25, .5], lit: 0 });
      k.block(p, cam, { x: -36, z: 95, w: 44, h: 80, yaw: 26, color: '#5876a6', lit: .2, live: 2, bay: 2.4, floor: 2.6, gx: .5, gy: .5 });
      k.block(p, cam, { x: 10, z: 120, w: 36, h: 90, yaw: -6, color: '#6684b0', lit: .2, live: 2, bay: 2.4, floor: 2.6, gx: .5, gy: .5 });
      k.block(p, cam, { x: 46, z: 95, w: 38, h: 80, yaw: -24, color: '#5470a2', lit: .22, live: 2, bay: 2.4, floor: 2.6, gx: .5, gy: .5 });
      p.haze('#a7b9d8', .12, 0, cam.hy + 40, .32);
    } },
    { name: 'street', par: 1, paint: (p, k) => {
      k.snowfield(p, cam, { color: '#93a5c9', far: '#8296bf', drift: '#b4c2de', trackColor: '#7489b4' });
      p.light('place', { ...((q) => ({ x: q[0], y: q[1] }))(place.front.at(.5, .5)), r: S * 2.6, color: '#ffc8a0', a: .5, kind: 'fluo', reach: S * 4.5, k: .85, sx: 1.6, sy: .7 });
      k.solid(p, place, { color: '#c98f7a', top: '#e8eef8', brush: 5 });
      p.face(place.front, .1, .1, .9, .8, { color: '#ffe8d2', to: '#ffb88a', brush: 4, alpha: [.3, .5], lit: .3 });
      p.snowline([place.front.at(0, 1), place.front.at(1, 1)], { h: S * .35, taper: 2.4 });
      k.spill(p, cam, place.front, { u0: .05, u1: .95, drop: .6, spread: .4 });
      p.ground(-200, cam.hy, 2300, 500);
    } },
    { name: 'near', par: 1.35, paint: (p) => {
      p.mound(-300, 700, 1080, 70, { color: '#b6c3df', to: '#7f93bd', depth: 300 });
      p.mound(1350, 2250, 1090, 90, { color: '#b1bfdc', to: '#7b8fba', depth: 300 });
    } },
  ],
  weather: { kind: 'snow', amount: 1.1, wind: -70 },
  events: [],
  life: { windows: 2 },
});
