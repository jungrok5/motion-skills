// The template's one character. Design your own per topic (references/STYLE.md "designing a character"):
// height and mass (they set timing), a palette that reads at thumbnail size, hair locks that give a silhouette.
const ring = (azs, el, o) => azs.map((az, i) => ({ at: [az, el], dir: [Math.sin(az) * .3, -1, Math.cos(az) * .3], len: o.len, w: o.w, droop: .3, curl: i % 2 ? o.curl : -o.curl }));
export const HERO = {
  name: 'Ren', height: 1.66, seed: 4,
  pal: { skin: '#fbe0cc', skinSh: '#e0a090', hair: '#e8e4ee', hairSh: '#a8a0c0', hairHi: '#ffffff', iris: '#c0392b', irisHi: '#ffd0a0', line: '#241820', brow: '#5a4a6a' },
  head: { w: .99, jaw: .98 },
  hair: {
    hairline: .62,
    back: ring([-2.6, -2.2, -1.8, 1.8, 2.2, 2.6, 3.14], 1.05, { len: 1.15, w: .26, curl: .35 }),
    front: [...[-.5, -.2, .1, .4].map((az, i) => ({ at: [az, 1.35], dir: [az * .5, -.25, 1], len: 1.05 + .15 * (i % 2), w: .23, droop: .7, curl: az > 0 ? -.45 : .45, tip: az > 0 ? .4 : -.4 })),
      { at: [-1.1, 1.1], dir: [-.3, -1, .4], len: 1.1, w: .18, droop: .6, curl: .3 }, { at: [1.1, 1.1], dir: [.3, -1, .4], len: 1.1, w: .18, droop: .6, curl: -.3 }],
  },
  body: { top: '#1e2230', topSh: '#0c0e18', bottom: '#2a2630', shoes: '#e8e0d0', collar: 'high', zip: true, scarf: '#c0392b' },
};
