// 「坂の上のバス停」 · worked example — a country road climbing a grass hill to a bus stop on the crest, the land
// falling away on the right past a guardrail, poles and wires going over the top, a cumulus tower standing off the crest.
// Designed from BRIEF.md with the skill's kit; nothing here is from the starter's set.
import { road, guardrail, pole, busStopSign, shelter, vendingMachine } from 'asr/props.js';
import { smooth, fbm2, clamp } from 'asr/core.js';

const ZC = -34, ZF = 22, H = 11;                            // the ridge the road crosses: crest, foot, height
// the slope steepens toward the crest (concave), so the crest — and the stop on it — stands on the skyline
const ridge = z => { if (z > ZF) return 0; if (z >= ZC) { const s = (ZF - z) / (ZF - ZC); return H * s * s * (1.5 - .5 * s); } return Math.max(0, H - (ZC - z) * .16); };
const hill = (x, z) => {
  const fall = smooth(-6, 46, x) * .8;                                    // the hill sinks away on the right
  return ridge(z) * (1 - fall) - Math.max(0, x - 26) * .55 + (fbm2(x * .09, z * .09, 4) - .5) * 1.8;
};
export const cx = z => 2.2 * Math.sin((z + 6) / 26);         // the road's centre line, a slow S
const W = 5.6, ZS = -31;                                    // road width; where the stop stands
// the road's level: the hill under its centre line, smoothed over 6 m, kept in a table (the ground asks for it often)
const RY = new Float32Array(1400), RZ0 = 60;
for (let i = 0; i < RY.length; i++) { const z = RZ0 - i * .25; let s = 0; for (let k = -3; k <= 3; k++) s += hill(cx(z + k), z + k); RY[i] = s / 7; }
const roadY = z => { const f = clamp((RZ0 - z) / .25, 0, RY.length - 1.001), i = Math.floor(f); return RY[i] + (RY[i + 1] - RY[i]) * (f - i); };
export const ground = (x, z) => {
  const d = Math.abs(x - cx(z)), h = hill(x, z), r = roadY(z);
  if (d < W / 2 + .3) return r - .06;
  const g = r + (h - r) * smooth(W / 2 + .3, W / 2 + 4.5, d) + .12 * smooth(W / 2 + .3, W / 2 + 1, d);   // soft shoulders
  const edge = x - cx(z) - W / 2 - 4;                                     // beyond the rail the land drops away
  const fallen = edge > 0 ? g - Math.pow(edge, 1.25) * .55 : g;
  // the stop's lay-by: the land cut level with the road beside it, so its pad sits on ground, not over the drop
  const lay = smooth(5, 3, Math.abs(z - ZS)) * smooth(W / 2 + 8.5, W / 2 + 6.5, x - cx(z)) * (x > cx(z) ? 1 : 0);
  return fallen + (r - .04 - fallen) * lay;
};

export const scenes = {
  busstop: {
    name: 'bus stop on the hill road',
    seed: 4417,
    build(S) {
      S.sun([.58, .7, .42]);                                 // from the right and behind the eye: the near flank lit
      S.sky({ top: '#24446c', mid: '#2f5f8d', low: '#4c93b0', bend: [-.08, .02] });
      S.wind({ dir: [-1, -.2], speed: 3.8, amp: .65, gust: 9 });
      S.cloudLook({ haze: '#a6cbd8' });

      S.terrain({ x: [-140, 160], z: [-220, 40], res: [260, 220], height: ground, palette: 'summerGrass' });

      const pts = []; for (let z = 30; z >= -110; z -= 2) pts.push([cx(z), z]);
      road(S, { pts, width: W, height: (x, z) => roadY(z) });
      // a guardrail on the right where the shoulder drops; poles on the hill side
      const rail = []; for (let z = 6; z >= -30; z -= 3) { const x = cx(z) + W / 2 + .7; rail.push([x, ground(x, z), z]); }
      guardrail(S, { pts: rail, every: 3 });
      let prev = null;
      for (const z of [10, -16, -42, -68]) {
        const x = cx(z) - W / 2 - 1.4, tops = pole(S, { at: [x, ground(x, z), z], rotY: 8, height: 9 });
        if (prev) tops.forEach((t, i) => S.wire(prev[i], t, { sag: .7 }));
        prev = tops;
      }
      // the stop on the crest: sign, shelter, a vending machine beside it
      const zs = ZS, xs = cx(zs) + W / 2 + 1.3, ys = ground(xs, zs);
      S.box({ size: [5.6, .3, 2.6], at: [xs + 1.6, ys - .08, zs - .4], rotY: 0, paint: 'concrete' });
      shelter(S, { at: [xs + 2.2, ys + .07, zs - .9], rotY: -90 - 4 });
      busStopSign(S, { at: [xs - .3, ys + .07, zs + 1.1], rotY: -70 });
      vendingMachine(S, { at: [xs + 2.3, ys + .07, zs + 1.4], rotY: -96 });

      S.grass({ where: (x, z) => Math.abs(x - cx(z)) < W / 2 + .5 || (Math.abs(z - zs + .4) < 1.8 && x > xs - 1 && x < xs + 4.6) ? 0 : 1,
                stroke: 90, width: .2, cover: 4, shape: 'leaf' });
      // summer weeds taller along the shoulder, a darker band of them
      S.grass({ where: (x, z) => { const d = Math.abs(x - cx(z)) - W / 2; return d > .5 && d < 1.8 && z > -28 ? .6 : 0; },
                stroke: 64, width: .18, cover: .8, shape: 'blade', lean: [40, 60], light: -.08, palette: 'reed' });
      for (const [x, z, r] of [[-14, -18, 2.6], [-24, -34, 3.2]]) S.bush({ at: [x, ground(x, z) - r * .2, z], r: [r * 1.3, r * .6, r], palette: 'bush', shape: 'leaf', stroke: 60, width: .3, droop: .5 });

      // a cumulus tower standing off the crest, a low bank along the horizon
      S.cumulus({ at: [1900, 150, -2600], w: 2600, h: 2600, d: 800, towers: 5, seed: 3, peak: .15 });
      S.cumulus({ at: [-1500, 120, -3200], w: 2200, h: 900, d: 500, towers: 5, seed: 4, haze: .7 });
      S.cumulus({ at: [3600, 60, -1200], w: 1800, h: 400, d: 400, towers: 4, seed: 5, haze: .9 });
    },
  },
};
