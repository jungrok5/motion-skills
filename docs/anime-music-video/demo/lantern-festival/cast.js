// 灯せ · Light It — the cast (original designs). Hina keeps the last lantern of the festival lit; Sora runs the
// fireworks stall next door; the Soot Moth is the night that eats light. Drawn by figure.js / head.js; the moth is 2D
// (it is a creature of smoke, not a body with joints — see moth.js).
const lockRing = (azs, el, o) => azs.map((az, i) => ({ at: [az, el], dir: [Math.sin(az) * .3, -1, Math.cos(az) * .3], len: o.len, w: o.w, droop: o.droop ?? .3, curl: i % 2 ? o.curl : -o.curl, tip: o.tip || 0 }));

export const HINA = {
  name: 'Hina', height: 1.58, seed: 3,
  pal: { skin: '#ffe4d4', skinSh: '#eba696', hair: '#7a2f2a', hairSh: '#401519', hairHi: '#d4775c', iris: '#d9822b', irisHi: '#ffe08a', line: '#2a1418', brow: '#4a1a1c', blush: '#ff7a7a' },
  head: { w: .97, jaw: .9 },
  hair: {
    hairline: .6, shineY: .7,
    back: [
      ...lockRing([-2.7, -2.25, -1.85, 1.85, 2.25, 2.7], 1.0, { len: 1.05, w: .26, curl: .3 }),
      { at: [3.14, 1.05], dir: [0, -.25, -1], len: 1.9, w: .3, droop: .55, curl: .15, tip: .35, sway: .25 },   // the ponytail
      { at: [3.14, .55], dir: [0, -1, -.2], len: .7, w: .3, droop: .4 },
    ],
    front: [
      ...[-.6, -.3, 0, .28, .55].map((az, i) => ({ at: [az, 1.33], dir: [az * .45, -.35, 1], len: .95 + .12 * (i % 2), w: .21, droop: .85, curl: az > 0 ? -.35 : .35, tip: az > 0 ? .3 : -.3 })),
      { at: [-1.15, 1.05], dir: [-.25, -1, .35], len: 1.25, w: .17, droop: .6, curl: .35, tip: -.3 },                   // side locks
      { at: [1.15, 1.05], dir: [.25, -1, .35], len: 1.25, w: .17, droop: .6, curl: -.35, tip: .3 },
    ],
  },
  body: { top: '#d24a33', topSh: '#8a2430', bottom: '#2c2838', shoes: '#efe2cc', collar: 'hood', hood: '#e9c27a', sleeves: 'long', scarf: '#f3c04a' },
};

export const SORA = {
  name: 'Sora', height: 1.7, seed: 8,
  pal: { skin: '#f8dcc8', skinSh: '#dc9e8c', hair: '#2f2a48', hairSh: '#17132a', hairHi: '#7b74a8', iris: '#2f8f88', irisHi: '#b8fff0', line: '#1c1424', brow: '#1c1424' },
  head: { w: 1.0, jaw: 1.04, crown: 1.03 },
  hair: {
    hairline: .64,
    back: lockRing([-2.6, -2.2, -1.8, 1.8, 2.2, 2.6, 3.14], 1.05, { len: 1.0, w: .25, curl: .3, droop: .25 }),
    front: [
      ...[-.55, -.28, 0, .27, .52].map((az, i) => ({ at: [az, 1.38], dir: [az * .5, -.1, 1], len: 1.0 + .12 * (i % 2), w: .22, droop: .55, curl: az > 0 ? -.5 : .5, tip: az > 0 ? .55 : -.55, lift: .04 })),
      { at: [0, 1.6], dir: [.2, .7, .5], len: .55, w: .16, droop: .2, curl: -.6, lift: .05 },                      // the cowlick
      { at: [-1.1, 1.1], dir: [-.3, -1, .4], len: .95, w: .18, droop: .55, curl: .3 }, { at: [1.1, 1.1], dir: [.3, -1, .4], len: .95, w: .18, droop: .55, curl: -.3 },
    ],
  },
  body: { top: '#283a60', topSh: '#141c36', bottom: '#2a2630', shoes: '#c43a2a', collar: 'high', zip: true, tail: .2, belt: '#e0b050' },
};

export const CAST = [HINA, SORA];
