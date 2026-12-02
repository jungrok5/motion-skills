// Spin Cycle — the worked example: a 24-hour coin laundromat on the ground floor of an old walk-up, on a rainy night.
// The washers tumble behind the glass, the neon stutters, a dryer vent breathes steam into the rain, the wet street
// holds every light upside down, a bus goes by. Designed from BRIEF.md — not a re-skin of the starter.
import { film } from 'pc/film.js';

const WALL = '#3d5a5c', TILE = '#4f6e68', INSIDE = '#94b8aa', NEON = '#ff5d7a', GLASS = '#a8c8c0';
const DRUMS = [640, 790, 940, 1090, 1240];                      // the washers' window centres (scene px)

film({
  title: 'Spin Cycle',
  kicker: 'Open 24 hours · rain',
  caption: 'Somebody’s week, going round in the only bright room on the street.',
  size: [1920, 1080],
  duration: 15,
  seed: 8,
  bg: '#0d1424',
  camera: [{ t: 0, x: 10, y: 6, zoom: 1.04 }, { t: 15, x: -16, y: -4, zoom: 1, e: 'inOut' }],   // a slow pull back
  layers: [
    { name: 'sky', par: 0, paint: (p, k) => k.sky(p, { top: '#0e1630', bottom: '#33406a', horizon: .7, brush: 40, glow: [1500, 520, 700], glowColor: '#6d5f8a', glowA: .25 }) },
    { name: 'roofs', par: .3, blur: 2.6, paint: (p) => {
      // a ragged skyline of low roofs, water tanks and antennas
      let x = -200; while (x < 2150) { const w = p.rr(160, 300), h = p.rr(240, 420);
        p.rect(x, 640 - h, w, h + 40, { color: '#26304f', to: '#1b2340', brush: 10, dir: 90, alpha: [.2, .4], rough: .3 });
        p.windows(x + 16, 660 - h, w - 32, h - 70, { cols: Math.round(w / 40), rows: Math.round(h / 46), lit: .18, live: 1, dark: '#1a2240', warm: ['#ffcf8a', '#ffb070', '#f6d9a6'] });
        if (p.r() < .5) { const tx = x + p.rr(20, w - 70); p.rect(tx, 590 - h, 50, 40, { color: '#2c3658', brush: 5 }); p.line([[tx + 6, 630 - h], [tx + 6, 650 - h]], { width: 3, color: '#1a2038' }); }
        if (p.r() < .4) p.line([[x + w * .7, 640 - h], [x + w * .7, 560 - h], [x + w * .7 - 24, 575 - h]], { width: 2.5, color: '#1a2038' });
        x += w + p.rr(-20, 30); }
      p.haze('#4a5a86', .55, 250, 680);
    } },
    { name: 'street', par: 1, paint: (p) => {
      // wet asphalt: dark, laid in long strokes, then every light streaked down into it
      p.rect(-300, 830, 2500, 400, { color: '#1c2238', to: '#262d4a', grad: [0, 830, 0, 1100], brush: 20, dir: 0, spread: 4, alpha: [.2, .45], jitter: { h: 8, s: .1, l: .03 } });
      p.rect(-300, 818, 2500, 22, { color: '#5d6684', brush: 6, dir: 0, alpha: [.3, .55] });                       // the kerb
      // the building: two storeys of green tile over the shop
      p.rect(380, 150, 1160, 690, { color: TILE, to: WALL, brush: 9, dir: 90, spread: 7, alpha: [.25, .5], jitter: { h: 8, s: .12, l: .06 }, rough: .3 });
      for (let y = 170; y < 470; y += 22) p.line([[388, y], [1532, y + 2]], { width: 1.2, color: '#3a5552', alpha: .35, lit: 0 });
      p.windows(450, 190, 1020, 250, { cols: 6, rows: 2, lit: .45, live: 3, gx: .38, gy: .3, dark: '#1f2c3a', frame: '#26363a', warm: ['#ffd08a', '#ffbd7a', '#f9e0b0'] });
      // the shop: a band for the sign, the glass, the room inside
      p.light('room', { x: 940, y: 690, r: 420, color: '#d6f2e2', a: .2, kind: 'fluo', reach: 900, k: .3, sx: 1.5, sy: .55, area: [470, 560, 940, 270] });
      p.rect(470, 560, 940, 270, { color: INSIDE, to: '#cfe6d8', brush: 7, dir: 0, alpha: [.15, .3] });
      p.rect(470, 770, 940, 60, { color: '#b9cbbf', brush: 6, dir: 0, alpha: [.2, .4] });                            // the floor
      for (const cx of DRUMS) {                                                                                         // washers
        p.rect(cx - 62, 640, 124, 150, { color: '#e4ebe7', to: '#b9c6c2', brush: 5, dir: 90, alpha: [.2, .35] });
        p.ellipse(cx, 712, 44, 44, { color: '#7c8f97', brush: 3, alpha: [.3, .5] });
        p.rect(cx - 50, 650, 40, 10, { color: '#c3cdd0', brush: 2 });
      }
      p.dabs(1330, 640, 60, 130, { rows: 4, colors: ['#4d8fd6', '#ffffff', '#f2c14e', '#e25a4f'], size: 10 });         // detergent shelf
      for (const x of [470, 940, 1404]) p.rect(x - 4, 560, 8, 270, { color: '#2a3a3c', brush: 3, dir: 90, alpha: [.4, .7] });   // mullions
      p.rect(462, 548, 956, 14, { color: '#2a3a3c', brush: 4, alpha: [.4, .7] });
      p.rect(560, 470, 760, 70, { color: '#1d2432', brush: 6, alpha: [.3, .5] });                                       // sign board
      p.light('sign', { x: 940, y: 505, r: 300, color: NEON, a: .45, kind: 'neon', reach: 620, k: .55, sx: 1.6, sy: .7 });
      p.ctx.save(); p.ctx.font = '600 52px PCSerif, Georgia, serif'; p.ctx.textAlign = 'center'; p.ctx.fillStyle = '#ffe3ea'; p.ctx.shadowColor = NEON; p.ctx.shadowBlur = 18;
      p.ctx.fillText('COIN LAUNDRY 24', 940, 524); p.ctx.restore();
      // a striped awning over the door at the side, a door, the vent
      p.rect(1440, 600, 90, 230, { color: '#2a3440', brush: 4, dir: 90, alpha: [.3, .5] });
      p.poly([[1420, 580], [1560, 580], [1580, 630], [1400, 630]], { color: '#c94f4f', brush: 5, dir: 0, alpha: [.25, .5], rough: .4 });
      for (let x = 1420; x < 1560; x += 28) p.poly([[x, 580], [x + 14, 580], [x + 12, 630], [x - 4, 630]], { color: '#efe6da', brush: 3, alpha: [.2, .45] });
      p.rect(1460, 420, 40, 26, { color: '#808c94', brush: 3 });
      p.steam({ x: 1480, y: 418, rate: 3, rise: 55, spread: 30, size: 30, life: 3.4, a: .2, color: '#dfe8f0' });
      // a street lamp at the left and the shuttered shop beside
      p.rect(-40, 300, 400, 540, { color: '#2e3550', to: '#232a42', brush: 9, dir: 90, alpha: [.2, .4] });
      for (let y = 560; y < 830; y += 14) p.line([[0, y], [340, y]], { width: 2, color: '#596082', alpha: .45 });
      p.windows(30, 340, 300, 160, { cols: 3, rows: 2, lit: .5, live: 1, dark: '#1c2238' });
      p.line([[300, 840], [300, 380], [330, 350], [380, 345]], { width: 9, color: '#161b2c' });
      p.light('lamp', { x: 380, y: 352, r: 140, color: '#ffc982', a: .5, kind: 'steady', reach: 560, k: .55, sy: 1.6 });
      // reflections: every light pulled down into the wet street
      const wet = { ground: '#1d2338' };
      p.reflect(470, 842, 940, 230, '#cfeee0', .5, wet); p.reflect(560, 846, 760, 200, NEON, .45, wet); p.reflect(330, 846, 100, 220, '#ffc982', .5, wet);
      for (const cx of DRUMS) p.reflect(cx - 40, 850, 80, 160, '#ffffff', .25, wet);
      p.ellipse(1150, 950, 260, 22, { color: '#181e33', brush: 8, dir: 0, alpha: [.25, .45], lit: .5, rough: .6 });                // a puddle
      p.reflect(1000, 932, 300, 50, NEON, .5, wet);
      p.ground(-100, 860, 2100, 240, { color: '#9fb0d8' });
    }, live: (c, t, x) => {
      // the washers' drums: laundry tumbling behind each round door, each at its own speed and load
      DRUMS.forEach((cx, i) => {
        const spin = (i % 2 ? -1 : 1) * (2.2 + x.hash(i, 3) * 2.4), on = i !== 3;       // one machine stands empty and still
        c.save(); c.beginPath(); c.arc(cx, 712, 38, 0, 6.283); c.clip();
        c.fillStyle = x.css(on ? '#5e7680' : '#8aa0a8'); c.fillRect(cx - 40, 672, 80, 80);
        if (on) for (let k = 0; k < 6; k++) { const a = t * spin + k * 1.05 + x.hash(i, k) * 2, rr = 14 + 12 * x.hash(i, k, 2), fall = Math.max(0, Math.sin(a)) * 6;
          c.fillStyle = x.css(['#e25a4f', '#f2c14e', '#ffffff', '#4d8fd6', '#9b6fc4', '#6dbb73'][(i + k) % 6], .9);
          c.beginPath(); c.ellipse(cx + Math.cos(a) * rr * .8, 712 + Math.sin(a) * rr * .6 + fall, 13, 9, a, 0, 6.283); c.fill(); }
        const g = c.createRadialGradient(cx - 14, 698, 2, cx, 712, 40); g.addColorStop(0, 'rgba(255,255,255,.45)'); g.addColorStop(.5, 'rgba(255,255,255,.06)'); g.addColorStop(1, 'rgba(20,30,40,.35)');
        c.fillStyle = g; c.fillRect(cx - 40, 672, 80, 80); c.restore();
        c.strokeStyle = x.css('#c7d0d4'); c.lineWidth = 5; c.beginPath(); c.arc(cx, 712, 40, 0, 6.283); c.stroke();
      });
      // rain running off the awning's edge in beads
      for (let k = 0; k < 9; k++) { const ph = ((t * 1.6 + x.hash(k, 7)) % 1), y = 632 + ph * ph * 200, xx = 1408 + k * 21;
        c.fillStyle = x.css('#cfe0f0', .5 * (1 - ph)); c.fillRect(xx, y, 2, 7 + ph * 10); }
    } },
    { name: 'near', par: 1.4, blur: 2, paint: (p) => {
      p.rect(-300, 1010, 2500, 200, { color: '#121726', brush: 14, dir: 0, alpha: [.3, .5] });                      // the near kerb, out of focus
      p.line([[1700, 1080], [1700, 760]], { width: 22, color: '#10141f' });                                            // a bollard post
      p.rect(1664, 740, 72, 30, { color: '#1a2030', brush: 5 });
    } },
  ],
  weather: { kind: 'rain', amount: 1, wind: -70, gusts: [{ at: 9, dur: 2.5, k: 1.2 }], bokeh: 1 },
  events: [
    { do: 'flicker', light: 'sign', at: 2.6, dur: .5 },
    { do: 'flicker', light: 'room', at: 6.8, dur: .35 },
    { do: 'windows', at: 4, n: 2, stagger: 3.2 },
    { do: 'sweep', layer: 'street', at: 7.8, dur: 3.2, from: [-500, 900], to: [2400, 880], r: 600, flat: .22, color: '#ffe2b8', a: .62 },
  ],
  life: { windows: 3 },
  grade: { vignette: .45, grain: .08, bloom: .3 },
});
