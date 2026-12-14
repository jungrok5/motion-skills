// 「石段の夏」 · the starter scene — a stone stair straight up the flank of a grass hill to a torii on the crest, a tower
// of summer cumulus behind it, wind running through the grass. An example of the style, not a template to fill in: a
// new topic gets its own place, ground, things, light and clouds (BRIEF.md).
import { steps, wallAlong, torii } from 'asr/props.js';
import { smooth, fbm2 } from 'asr/core.js';

// the hill: a dome whose top sits right of the stair, so the eye at the stair's foot sees its broad sunlit flank
const H = 19, R = 34, CX = 9, CZ = -32;
const dome = (x, z) => { const q = Math.hypot((x - CX) / 1.2, z - CZ) / R; return q >= 1 ? 0 : H * Math.pow(1 - q * q, 1.25); };
const profile = z => dome(0, z);                       // the ground along the stair's line
const TOP = -24.5;                                     // where the stair ends
let line = profile;                                    // the stair's own line once built (stones sit in a cut)
const ground = (x, z) => {
  const ax = Math.abs(x), d = dome(x, z) + (fbm2(x * .1, z * .1, 7) - .5) * 1.6 * smooth(2.5, 8, ax);
  if (z > .4 || z < TOP - 3.5) return (z > .4 && ax < 1.6) ? Math.min(d, -.2) : d;
  if (ax <= 1.6) return line(z) - .75;
  return Math.max(d, line(z) + .45 - Math.max(0, ax - 2) * .25);     // the banks either side, at the walls' tops
};

export const scenes = {
  shrine: {
    name: 'stone stair to the hill shrine',
    seed: 1207,
    build(S) {
      S.sun([-.6, .74, .22]);                                     // high, from the left: risers in shade, treads lit
      S.sky({ top: '#25446a', mid: '#31618b', low: '#4590ac', bend: [.1, .03] });
      S.wind({ dir: [1, .3], speed: 3.4, amp: .6, gust: 8 });

      const st = steps(S, { x: 0, z0: .4, z1: TOP, profile, width: 2.3, rise: .2 });
      line = st.line;
      wallAlong(S, { x: -1.4, z0: .4, z1: TOP, profile: z => line(z), height: .42, block: 1.15, seed: 5 });
      wallAlong(S, { x: 1.4, z0: .4, z1: TOP, profile: z => line(z), height: .42, block: 1.15, seed: 6 });
      S.box({ size: [3, .5, 3.6], at: [0, st.top - .25, TOP - 1.8], paint: 'stoneStep' });          // the paved top
      torii(S, { at: [0, st.top, TOP - 2.2], span: 3.0, height: 4.9 });
      // where the eye stands: two worn slabs at the stair's foot
      for (let i = 0; i < 5; i++) S.box({ size: [2.3, .3, 1.5], at: [0, -.15 + i * .005, 1.2 + i * 1.5], rot: [0, (i * 7) % 5 - 2, 0], paint: 'stoneStep' });

      S.terrain({ x: [-120, 120], z: [-180, 40], res: [240, 220], height: ground, palette: 'summerGrass' });
      S.grass({ where: (x, z) => (Math.abs(x) < 1.95 && z < 8.6 && z > TOP - 3.4) ? 0 : 1, stroke: 90, width: .2, cover: 4, shape: 'leaf' });
      S.bush({ at: [10, dome(10, -16) - .5, -16], r: [3.2, 1.1, 2.4], palette: 'bush', shape: 'fern', stroke: 62, width: .3, droop: .6 });

      // cumulus: one tall mass behind the crest, its lower lumps behind the flank
      S.cumulus({ at: [500, 300, -2900], w: 4200, h: 3000, d: 1000, towers: 7, seed: 1, peak: -.25 });
      S.cumulus({ at: [-2600, 300, -3400], w: 1800, h: 1500, d: 500, towers: 4, seed: 2, haze: .8 });
    },
  },
};
