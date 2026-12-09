// Spin Cycle — the worked example: a 24-hour coin laundry, a one-storey box at the end of a row of walk-ups, on the
// night of the first heavy snow. Same form as the starter (low 3/4 view, blocks leaving the frame, one warm place, a
// snowstorm), new topic: the washers tumble behind the glass, the neon on the fascia stutters, the dryer vent breathes
// steam into the snow, a parked car is going under. Designed from BRIEF.md — nothing in it is drawn by a kit it shares
// with the starter except the blocks, the post and the snow field.
import { film } from 'pc/film.js';
import { view, box } from 'pc/persp.js';

const cam = view({ W: 1920, H: 1080, f: 1500, horizon: .56, eye: 1.45 });
const VEIL = '#a9b9d8', NEON = '#ff6f93', ROOM = '#fff0d6';
// the laundry: one storey, its front turned a little to the right, its left wall (with the dryer vent) toward us
const SZ = 14.5, shop = box(cam, { x: -1.6, z: SZ, w: 7, d: 4.2, h: 3.3, yaw: 32 });
const S = cam.s(SZ);
const WASHERS = [.12, .24, .36, .48, .6].map(u => ({ c: shop.front.at(u, .27), r: S * .24 }));   // drum centres on the front face

film({
  title: 'Spin Cycle',
  kicker: 'Open 24 hours · first snow',
  caption: 'Somebody’s week, going round in the only bright room on the street.',
  size: [1920, 1080],
  duration: 15,
  seed: 8,
  bg: '#7e93ba',
  camera: [{ t: 0, x: 10, y: -4, zoom: 1.05 }, { t: 15, x: -10, y: 4, zoom: 1, e: 'inOut' }],   // a slow pull back
  layers: [
    { name: 'towers', par: .28, repaint: { brushes: [15, 6.5], threshold: 22, dir: 90, spread: 10, follow: false, aspect: 1.35 }, paint: (p, k) => {
      p.rect(-400, -300, 2700, 1300, { color: '#6f89b3', to: '#97abcd', brush: 40, dir: -30, alpha: [.25, .5], lit: 0 });
      k.block(p, cam, { x: -46, z: 120, w: 40, h: 100, yaw: 20, color: '#6683b0', lit: .2, live: 2, bay: 2.4, floor: 2.6, gx: .5, gy: .5 });
      k.block(p, cam, { x: 8, z: 150, w: 50, h: 110, yaw: -4, color: '#6f8bb6', lit: .17, live: 2, bay: 2.4, floor: 2.6, gx: .5, gy: .5 });
      k.block(p, cam, { x: 58, z: 130, w: 40, h: 100, yaw: -22, color: '#5c79a8', lit: .2, live: 2, bay: 2.4, floor: 2.6, gx: .5, gy: .5 });
      p.haze(VEIL, .12, 0, cam.hy + 40, .34);
    } },
    { name: 'walk-ups', par: .6, repaint: { brushes: [14, 6, 3.2], dir: 90, spread: 10, follow: false, aspect: 1.4 }, paint: (p, k) => {
      // a row of four-storey brick walk-ups (빌라) across the back, each its own brick and roof
      const row = [[-26, 34, 12, 14, '#6f7fa8'], [-12.5, 33, 10, 13, '#7d7896'], [-1, 36, 11, 14.5, '#677aa3'], [11, 34, 10, 13, '#76809f'], [22, 33, 12, 14, '#6a7ba4']];
      for (const [x, z, w, h, c] of row) {
        const b = k.block(p, cam, { x, z, w, d: 10, h, yaw: -6, color: c, side: '#56648e', lit: .22, live: 2, bay: 2.8, floor: 3.1, gx: .5, gy: .5, bands: 0, warm: ['#ffd88a', '#ffbf74', '#ffe3b0', '#f7b38a'] });
        p.snowline([b.front.at(0, 1), b.front.at(1, 1)], { h: cam.s(z) * .5, taper: 3, color: '#dfe6f4' });
        for (let f = 1; f < 4; f++) p.snowline([b.front.at(.05, f / 4.4), b.front.at(.95, f / 4.4)], { h: cam.s(z) * .12, taper: 6, color: '#cfd9ee', drip: 1 });   // snow on the balcony rails
      }
      p.haze(VEIL, .1, 0, cam.hy + 30, .32);
    } },
    { name: 'street', par: 1, paint: (p, k) => {
      k.snowfield(p, cam, { color: '#92a4c8', far: '#8196bf', drift: '#b6c4df', trackColor: '#7489b4', tracks: [[[30, 40], [8, 16], [3, 8], [1.5, 4]]], drifts: [[-9, 10, 5, .5]] });
      // a low wall of snowed-over hedges behind
      for (let x = -38; x < 38; x += 3 + p.r() * 4) { const z = 24 + p.r() * 5, [sx, sy] = cam.P(x, 0, z), sc = cam.s(z), w = (2.5 + p.r() * 4) * sc, h = (.6 + p.r() * .8) * sc;
        const top = p.mound(sx - w / 2, sx + w / 2, sy, h, { color: p.pick(['#3f5586', '#465b8c', '#3a4e80']), to: '#33467a', depth: 10, brush: 5, round: .7 });
        p.snowline(top.filter((_, i) => i % 2 === 0), { h: sc * .22, taper: 2, color: '#d9e2f2' }); }
      // the street lamp at the left, rising out of frame
      k.post(p, cam, { x: -7.4, z: 12, h: 6.4, color: '#4b5072', arm: 0, lamp: { id: 'lamp', dx: 1.1, dy: .4, color: '#ffcf96', k: .55, reach: cam.s(12) * 5 } });
      // the laundry: walls, the fascia with its neon, the lit window and door, the vent, snow on the roof
      p.light('room', { ...xy(shop.front.at(.42, .42)), r: S * 7 * .8, color: '#ffe0b8', a: .1, kind: 'fluo', reach: S * 5, k: .85, sx: 1.6, sy: .7, area: bbox(shop.front.quad(.06, .08, .72, .74)) });
      p.light('sign', { ...xy(shop.front.at(.45, .89)), r: S * 2, color: NEON, a: .45, kind: 'neon', reach: S * 3.4, k: .5, sx: 1.6, sy: .6 });
      k.solid(p, shop, { color: '#5f8f97', left: '#4d7682', top: '#e8eef8', brush: 5, rough: .35 });
      p.face(shop.front, 0, .78, 1, 1, { color: '#2f4d5e', brush: 4, dir: 0, alpha: [.35, .6] });                       // fascia
      p.faceText(shop.front, .1, .8, .8, .97, 'COIN LAUNDRY 24', { color: '#ffe3ec', glow: NEON, blur: 26, aspect: .16 });
      // the room is the lamp: hot under the ceiling tubes, peach, then pink toward the floor (it takes no light itself)
      p.face(shop.front, .06, .08, .72, .74, { color: '#ffefb8', to: '#e59a92', brush: 4, alpha: [.3, .5], lit: 0 });
      p.face(shop.front, .06, .3, .72, .55, { color: '#f6c09e', brush: 4, alpha: [.25, .4], lit: 0 });
      // a wall of machines: washers below, dryers stacked above, each a white box with its door
      for (const [i, u] of [.12, .24, .36, .48, .6].entries()) {
        p.face(shop.front, u - .055, .09, u + .055, .44, { color: '#fbeedd', to: '#e8b8a8', brush: 2.5, dir: 90, alpha: [.4, .6], lit: 0 });
        p.face(shop.front, u - .045, .38, u + .045, .42, { color: '#b9c2cc', brush: 1.5, alpha: [.6, .8], lit: 0 });
        p.face(shop.front, u - .055, .47, u + .055, .7, { color: '#fff2d2', to: '#f2c6ac', brush: 2.5, dir: 90, alpha: [.4, .6], lit: 0 });
        const [x, y] = shop.front.at(u, .585), r = S * .17; p.ellipse(x, y, r * .86, r, { color: i % 2 ? '#b09a9c' : '#a08c94', brush: 1.6, alpha: [.6, .8], lit: 0 });
        p.ellipse(x - r * .3, y - r * .3, r * .25, r * .2, { color: '#fff6e6', brush: 1, alpha: [.5, .7], lit: 0 }); }
      p.dabs(...bboxArr(shop.front.quad(.665, .48, .715, .72)), { rows: 3, colors: ['#4d8fd6', '#ffffff', '#f2c14e', '#e25a4f', '#6dbb73'], size: S * .05, lit: 0 });   // detergent shelf
      for (const u of [.06, .39, .72]) p.face(shop.front, u - .005, .08, u + .005, .74, { color: '#f0c4bc', brush: 2, alpha: [.6, .85], lit: 0 });   // mullions: rose, lost in the glow
      p.face(shop.front, .06, .07, .72, .09, { color: '#2d3d4c', brush: 2, alpha: [.6, .85] });
      p.face(shop.front, .78, 0, .94, .72, { color: '#ffefb8', to: '#e9a299', brush: 3, dir: 90, alpha: [.3, .5], lit: 0 }); // the door: the same lamp
      p.face(shop.front, .8, .4, .9, .5, { color: '#ff8fa8', brush: 2, alpha: [.6, .8], lit: 0 });                          // OPEN card
      const vent = shop.left.at(.62, .78); p.ellipse(vent[0], vent[1], S * .14, S * .1, { color: '#9aa3b3', brush: 2, alpha: [.6, .8] });
      p.steam({ x: vent[0], y: vent[1], rate: 3.2, rise: S * .55, spread: S * .35, size: S * .28, life: 3.6, a: .26, color: '#e9eef7' });
      const fe = [shop.left.at(0, 1), shop.front.at(0, 1), shop.front.at(1, 1)]; p.snowline(fe, { h: S * .4, taper: 2.4 });
      p.ledge('roof', fe[1][0], fe[2][0], (fe[1][1] + fe[2][1]) / 2 - S * .12, { ground: cam.ground(SZ - 2.8) });
      // the light thrown out of the window and the glass door onto the snow, and the rim it puts on the sill
      k.spill(p, cam, shop.front, { u0: .03, u1: .75, drop: .42, color: '#f2a99b' });
      k.spill(p, cam, shop.front, { u0: .76, u1: .96, drop: .34, color: '#f4b8a4' });
      k.rim(p, shop.front.at(.06, .08), shop.front.at(.72, .08), { width: S * .04, color: '#fff2dc' });
      // the teal walls take the light only next to the openings and along the base; a contact line where they meet the snow
      for (const [u0, u1] of [[0, .06], [.72, .78], [.94, 1]]) p.face(shop.front, u0, 0, u1, .76, { color: '#d89ab8', brush: 3, dir: 90, alpha: [.25, .45], lit: 0 });
      p.face(shop.front, 0, 0, 1, .07, { color: '#c49aaf', brush: 3, dir: 0, alpha: [.3, .5], lit: 0 });
      p.late(q => { q.contact(shop.front.at(0, 0), shop.front.at(1, 0), { width: S * .025 }); q.contact(shop.left.at(0, 0), shop.left.at(1, 0), { width: S * .02 });
        const b = bbox(shop.front.quad(.06, .08, .95, .74)); q.halate(b, { blur: S * 3.3 * .025, grow: S * 3.3 * .04, alpha: .28 }); });
      // a car parked at the right, going under the snow
      const car = box(cam, { x: 6.2, z: 11.5, w: 4.2, d: 1.8, h: .75, y0: .3, yaw: 28 }), cab = box(cam, { x: 6.4, z: 11.6, w: 2.2, d: 1.6, h: .55, y0: 1.05, yaw: 28 });
      k.solid(p, car, { color: '#a4483f', side: '#7e3a3a', top: '#eaf0f8', brush: 4 }); k.solid(p, cab, { color: '#3b4566', top: '#eef3fa', brush: 4 });
      for (const b of [car, cab]) p.snowline([b.left.vis ? b.left.at(0, 1) : b.front.at(0, 1), b.front.at(0, 1), b.front.at(1, 1)], { h: S * .38, taper: 2 });
      p.mound(...[car.front.at(-.05, 0)[0], car.front.at(1.05, 0)[0]], car.front.at(.5, 0)[1] + S * .25, S * .35, { color: '#c3cfe6', to: '#8ea2c8', depth: 20, brush: 5 });
      p.ground(-200, cam.hy, 2300, 500);
    }, live: (c, t, x) => {
      // the washers: laundry tumbling in each drum at its own speed and direction; the third drum is empty and still
      WASHERS.forEach((w, i) => {
        const [cx, cy] = w.c, r = w.r, on = i !== 2, spin = (i % 2 ? -1 : 1) * (2 + x.hash(i, 3) * 2.2);
        c.save(); c.beginPath(); c.ellipse(cx, cy, r * .86, r, 0, 0, 6.283); c.clip();
        c.fillStyle = x.css(on ? '#6c7f8c' : '#97a7b2'); c.fillRect(cx - r, cy - r, r * 2, r * 2);
        if (on) for (let k = 0; k < 6; k++) { const a = t * spin + k * 1.05 + x.hash(i, k) * 2, rr = r * (.35 + .3 * x.hash(i, k, 2)), fall = Math.max(0, Math.sin(a)) * r * .12;
          c.fillStyle = x.css(['#e2574f', '#f2c14e', '#ffffff', '#4d8fd6', '#9b6fc4', '#6dbb73'][(i + k) % 6], .92);
          c.beginPath(); c.ellipse(cx + Math.cos(a) * rr * .8, cy + Math.sin(a) * rr * .6 + fall, r * .34, r * .22, a, 0, 6.283); c.fill(); }
        const g = c.createRadialGradient(cx - r * .35, cy - r * .35, 1, cx, cy, r); g.addColorStop(0, 'rgba(255,248,236,.5)'); g.addColorStop(.55, 'rgba(255,255,255,.05)'); g.addColorStop(1, 'rgba(30,36,60,.35)');
        c.fillStyle = g; c.fillRect(cx - r, cy - r, r * 2, r * 2); c.restore();
        c.strokeStyle = x.css('#cfd2d8'); c.lineWidth = r * .16; c.beginPath(); c.ellipse(cx, cy, r * .9, r * 1.04, 0, 0, 6.283); c.stroke();
      });
    } },
    { name: 'near', par: 1.35, paint: (p) => {
      p.mound(-300, 640, 1085, 80, { color: '#b4c1dd', to: '#7c90ba', depth: 300 });
      p.mound(1300, 2250, 1080, 70, { color: '#b0bedb', to: '#7a8eb8', depth: 300 });
    } },
  ],
  weather: { kind: 'snow', amount: 1.15, wind: -60, gusts: [{ at: 9, dur: 2.6, k: 1.3 }] },
  events: [
    { do: 'flicker', light: 'sign', at: 2.4, dur: .55 },
    { do: 'windows', at: 3.6, n: 3, stagger: 2.8 },
    { do: 'slide', ledge: 'roof', x: .3, w: 38, at: 7.6, ant: .8 },
    { do: 'sweep', layer: 'street', at: 9.4, dur: 3.2, from: [-600, 880], to: [2500, 900], r: 640, flat: .22, color: '#fff0d0', a: .5 },
  ],
  life: { windows: 5 },
  grade: { vignette: .28, grain: .05, bloom: .08, tone: '#2c3a66' },
});

function xy([x, y]) { return { x, y }; }
function bbox(q) { const xs = q.map(v => v[0]), ys = q.map(v => v[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]; }
function bboxArr(q) { return bbox(q); }
