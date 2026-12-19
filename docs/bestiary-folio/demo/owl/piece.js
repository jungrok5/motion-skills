// 「Of the Owl」 — the starter. One example of the style, not a menu: write BRIEF.md for your topic first, then replace
// the words, the border's flowers, the vignette, the creature and its beats with what the brief designs.
//   ① the rig (pose(t): story keys → principles pass)   ② the creature (draw(q, pose, t))   ③ the actor (contract)
//   ④ the words   ⑤ the layers, each inked in its own window   ⑥ live marks (stars, events)
import { Folio, actorLayer } from 'bf/film.js';
import * as F from 'bf/folio.js';
import { keys, breath, dynamics, clamp, E } from 'bf/principles.js';
const { INK, IVORY, FONT, FAR } = F;

// ① the rig — local px, origin at the talons on the branch; the owl faces the reader
const WAKE = 9.5;
const K = keys([
  { t: 0, crouch: 0, lean: 0, tilt: 0, look: 0, wingL: 0, wingR: 0, gape: 0 },
  // idle: a curious tilt toward the words, then back
  { t: 10.4, tilt: 0, look: 0 }, { t: 11.1, e: 'inOut', tilt: 0.32, look: -0.8 }, { t: 11.9, e: 'inOut', tilt: 0.04, look: 0 },
  // anticipation: sinks onto the branch, the wings press in and down
  { t: 12.0, crouch: 0 }, { t: 12.75, e: 'inOut', crouch: 15, lean: -0.03 }, { t: 12.95, e: 'inOut', crouch: 16 },
  // the big move: the body rises first, then the left wing opens, then the right; a short call
  { t: 13.35, e: 'inOut', crouch: -6, lean: 0.02 },
  { t: 13.02, wingL: 0 }, { t: 13.4, e: 'inOut', wingL: 1 },
  { t: 13.1, wingR: 0 }, { t: 13.48, e: 'inOut', wingR: 0.96 },
  { t: 13.15, gape: 0 }, { t: 13.3, e: 'out', gape: 1 }, { t: 13.7, e: 'inOut', gape: 0 },
  // recovery: holds the spread, folds (right first), settles past rest
  { t: 14.3, wingL: 0.94, wingR: 0.92 }, { t: 15.05, e: 'inOut', wingR: 0 }, { t: 15.15, e: 'inOut', wingL: 0 },
  { t: 14.5, crouch: -5 }, { t: 15.3, e: 'inOut', crouch: 2, lean: 0 }, { t: 15.8, e: 'inOut', crouch: 0 },
  // a last look at the reader
  { t: 16.6, tilt: 0.04 }, { t: 17.3, e: 'inOut', tilt: -0.22, look: 0.6 }, { t: 18.4, e: 'inOut', tilt: -0.05, look: 0.1 },
]);
const BLINKS = [[14.0, 0.15], [16.4, 0.16], [18.9, 0.16]];
const blink = (t) => {
  if (t < WAKE) return 1;
  if (t < WAKE + 0.6) return 1 - E.inOut((t - WAKE) / 0.6);
  for (const [t0, d] of BLINKS) if (t >= t0 && t < t0 + d) { const u = (t - t0) / d; return u < 0.35 ? E.out(u / 0.35) : 1 - E.inOut((u - 0.35) / 0.65); }
  return 0;
};
const headAt = (t) => { const k = K(t); return k.tilt + k.lean; };
const tufts = dynamics(headAt, { f: 1.8, z: 0.3, t0: 0, t1: 20.5 });
const crouchSpring = dynamics((t) => K(t).crouch, { f: 1.5, z: 0.35, t0: 0, t1: 20.5 });

function pose(t) {
  const k = K(t), b = t < WAKE ? 0 : breath(t, { period: 2.8 });
  return { ...k, breath: b, blink: blink(t), tuft: clamp((tufts(t) - headAt(t)) * 1.8 + (crouchSpring(t) - k.crouch) * 0.05, -0.7, 0.7), belly: clamp((crouchSpring(t) - k.crouch) * 0.02, -0.15, 0.15) };
}

// ② the creature
function wing(q, side, open, crouch) {
  // a folded wing hangs at the side; open, it swings out and up and its five primaries fan apart
  const sx = side, a = -open * 1.75;
  q.at(sx * 40, -118 + crouch, 0, () => q.at(0, 0, sx * a, () => {
    for (let i = 4; i >= 0; i--) {
      const fan = (i - 2) * 0.09 * (0.4 + open);
      q.at(0, 0, sx * fan, () => q.shape([sx * 4, 0, [sx * 24, 30, sx * 22, 80, sx * (10 + i * 2), 120 + i * 4], [sx * 2, 84, sx * -4, 40, sx * -6, 0]], i % 2 ? 'wood' : 'tawny', INK, 1.6));
    }
    q.shape([sx * -8, -4, [sx * 26, 6, sx * 28, 50, sx * 14, 74], [sx * 4, 50, sx * -6, 20, sx * -8, -4]], 'tawny', INK, 1.8);
    for (let r = 0; r < 3; r++) q.hatch(sx * 4 - 6, 12 + r * 16, 3, 6, 5, sx * 2, INK, 0.6, 0.8);
    q.line([sx * -6, 0, [sx * 22, 8, sx * 24, 46, sx * 12, 70]], 'brass', 2.2);
    q.mark(side < 0 ? 'wingL' : 'wingR', sx * 16, 124);
  }));
}

function owl(q, p, t) {
  const c = p.crouch, sq = 1 + p.breath * 0.012 - p.belly;
  q.seed('owl-feet');
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) q.shape([s * 16 + (i - 1) * 7, -6, [s * 16 + (i - 1) * 8, 6, s * 16 + (i - 1) * 9, 10, s * 16 + (i - 1) * 10, 14], s * 16 + (i - 1) * 7 + 3, -6], 'ochre', INK, 1.3);
  q.mark('footL', -16, 0); q.mark('footR', 16, 0);
  q.at(0, 0, p.lean, () => {
    // the body
    q.seed('owl-body');
    q.at(0, -72 + c * 0.6 - p.breath * 1.6, 0, () => {
      q.oval(0, 0, 54, 74, 'tawny', INK, 2.6);
      q.oval(0, 12, 34, 52, 'shell', INK, 1.4);
      for (let r = 0; r < 5; r++) for (let i = -1; i <= 1; i++) q.line([i * 16 - 5, -18 + r * 16, i * 16, -12 + r * 16, i * 16 + 5, -18 + r * 16], 'wood', 1.6);
      q.hatch(30, -30, 4, 30, 4, 4, INK, 0.5, 0.8);
      q.mark('root', 0, 0);
    }, 1, sq);
    wing(q, -1, p.wingL, c * 0.8);
    wing(q, 1, p.wingR, c * 0.8);
    // the head
    q.seed('owl-head');
    q.at(0, -160 + c - p.breath * 3, p.tilt, () => {
      for (const s of [-1, 1]) q.at(s * 30, -30, s * (0.25 + p.tuft * 0.6 * s), () => { q.shape([-8, 4, 2, -30, 9, 4], 'wood', INK, 1.6); if (s < 0) q.mark('tuftL', 2, -30); });
      q.oval(0, 0, 50, 42, 'tawny', INK, 2.6);
      for (const s of [-1, 1]) {
        q.oval(s * 21, 2, 22, 22, 'shell', INK, 1.5);
        q.oval(s * 21, 2, 11, 11, 'ochre', INK, 1.6);
        q.dot(s * 21 + p.look * 4, 2, 5.4, 5.6, INK);
        q.dot(s * 21 + p.look * 4 - 2, -1, 1.6, 1.6, IVORY);
        // the lid is always drawn: its height is the blink
        q.shape([s * 21 - 12, -10, s * 21 + 12, -10, s * 21 + 12, -10 + 24 * p.blink, s * 21 - 12, -10 + 24 * p.blink], 'tawny', null);
        q.line([s * 21 - 12, -10 + 24 * p.blink, s * 21 + 12, -10 + 24 * p.blink], INK, p.blink > 0.05 ? 1.4 : 0.01, p.blink > 0.05 ? 1 : 0);
      }
      q.shape([-6, 10, 6, 10, 0, 26 + p.gape * 4], 'flax', INK, 1.4);
      q.shape([-4, 20, 4, 20, 0, 22 + p.gape * 10], INK, null);
      q.mark('beak', 0, 24); q.mark('head', 0, 0);
    });
  });
}

// ③ the actor — the contract check.mjs and the cast sheet read
export const actor = {
  place: { x: 1390, y: 762, s: 1.95 },
  pose, draw: owl, length: 300, root: 'root',
  points: ['root', 'head', 'beak', 'tuftL', 'wingL', 'wingR', 'footL', 'footR'],
  lim: { crouch: [-8, 20], lean: [-0.15, 0.15], tilt: [-0.5, 0.5], look: [-1, 1], wingL: [0, 1], wingR: [0, 1], gape: [0, 1] },
  planted: [{ point: 'footL', t0: WAKE, t1: 20 }, { point: 'footR', t0: WAKE, t1: 20 }],
  beats: [{ name: 'spread', t0: 12.0, t1: 15.8, point: 'wingL', big: true, parts: ['root', 'head', 'wingL', 'wingR'] }],
  rest: [{ t0: 9.9, t1: 10.4 }, { t0: 16.0, t1: 19.9 }],
  chains: [['head', 'tuftL', 'beak']],
  impacts: [],
  cast: [{ label: 'rest', t: 10.0 }, { label: 'curious tilt', t: 11.1 }, { label: 'sinks (anticipation)', t: 12.9 }, { label: 'wings open', t: 13.6 }],
  castScale: 2.2,
};

// ④ the words
const TITLE = 'Of the Owl';
const BODY_A = ['She keeps the hours no bell keeps', 'and writes them down in silence.'];
const BODY_B = ['She turns her face and not her body;', 'she opens once, and the night is wider.', 'Who would be heard, let him be quiet first.'];

// ⑤ the layers — drawn in this order, each inked in its window [t0, t1]; `still` ones are cached once finished
export const folio = new Folio({
  title: TITLE, alt: 'a tawny owl on a branch under the moon opens its wings',
  duration: 20, fps: 30, paper: '#fbf0d8',
  pigments: { moon: ['#f2d79c', '#d6ad6b', '#fff3d2'] },
  textBox: [100, 140, 880, 960],
  layers: [
    { id: 'frame', ink: [0.3, 1.8], still: true, lines: [0, 0.8], fills: [0.25, 1], draw: (q) => F.frame(q, { jewel: 'carmine' }) },
    { id: 'vines', ink: [0.8, 3.8], still: true, draw: (q) => {
      const o = { flowers: ['rose', 'daisy'], flowerEvery: 380, leafEvery: 60, amp: 7, wave: 120, leafSize: 0.55, leafFill: 'jade', leafShade: 'alga' };
      F.vine(q, [[108, 82], [1812, 82]], { ...o, seed: 'top' });
      F.vine(q, [[1840, 108], [1840, 976]], { ...o, seed: 'right' });
      F.vine(q, [[1812, 1000], [108, 1000]], { ...o, seed: 'bottom' });
      F.vine(q, [[80, 976], [80, 108]], { ...o, seed: 'left' });
      for (const [x, y] of [[82, 82], [1838, 82], [1838, 998], [82, 998]]) F.rose(q, x, y, 0.75);
    } },
    { id: 'initial', ink: [2.0, 4.4], still: true, nib: true, lines: [0, 0.6], fills: [0.4, 1], draw: (q) => F.initial(q, { x: 236, y: 300, size: 236, letter: 'O', ring: 'pine', ground: 'plum', seed: 'o' }) },
    { id: 'ruling', ink: [3.8, 4.6], still: true, draw: (q) => { F.ruling(q, 384, 372, 470, 2, 46); F.ruling(q, 122, 486, 732, 3, 52); } },
    { id: 'rubric', ink: [4.2, 5.6], still: true, nib: true, one: true, draw: (q) => {
      F.rubric(q, TITLE, 384, 248, { size: 70 });
      F.subtitle(q, 'who reads the dark', 386, 300, { size: 31 });
    } },
    { id: 'words', ink: [5.6, 8.4], still: true, nib: true, one: true, draw: (q) => {
      F.lines(q, BODY_A, 384, 372, { size: 30, lead: 46, width: 470, marks: [0] });
      F.lines(q, BODY_B, 122, 486, { size: 30, lead: 52, width: 732, marks: [] });
    } },
    { id: 'arch', ink: [2.8, 5.2], still: true, draw: (q) => {
      F.disk(q, 1400, 470, 250, { fill: 'moon', seed: 'moon' });
      F.arch(q, { x: 1376, y: 938, w: 760, h: 830, kind: 'round' });
      F.hills(q, 1010, 1745, 860, { height: 60, seed: 'wood' });
    } },
    { id: 'branch', ink: [5.0, 7.0], still: true, draw: (q) => {
      q.shape([1900, 742, [1700, 746, 1500, 760, 1180, 786], 1166, 802, [1500, 784, 1700, 772, 1900, 776]], 'wood', INK, 2.6);
      q.hatch(1560, 762, 8, 13, 16, 4, INK, 0.5, 0.9);
      q.line([1250, 782, [1210, 746, 1190, 712, 1168, 700]], INK, 3.4); q.line([1250, 782, [1210, 746, 1190, 712, 1168, 700]], 'wood', 1.8);
      for (const [x, y, a] of [[1600, 758, -2.4], [1690, 752, -0.6], [1230, 786, 2.6], [1174, 702, -1.2], [1780, 750, -2.2], [1520, 768, 2.4]]) F.leaf(q, x, y, a, 1.05, 'pine', 'alga');
    } },
    { id: 'studies', ink: [8.2, 9.4], still: true, draw: (q) => {
      // two marginal studies under the words, labelled: a feather and an acorn
      q.at(300, 860, -0.45, () => {
        q.shape([0, 0, [-12, -50, -10, -110, 0, -150], [12, -110, 14, -50, 0, 0]], 'tawny', INK, 1.8);
        for (let i = 0; i < 6; i++) q.line([-9, -24 - i * 20, 9, -30 - i * 20], 'wood', 2.2);
        q.line([0, 12, 0, -148], 'flax', 1.6);
      });
      q.at(640, 800, 0.1, () => {
        q.oval(0, 10, 24, 32, 'tawny', INK, 2); q.line([-6, -6, [-12, 10, -8, 30, 0, 40]], IVORY, 1.4, 0.8);
        q.shape([-30, -14, [-26, -38, 26, -38, 30, -14], [10, -6, -10, -6, -30, -14]], 'wood', INK, 2); q.hatch(-20, -30, 7, 14, 6, 3, INK, 0.6, 0.9);
        q.line([0, -34, 4, -50], INK, 2.4);
      }, 1.4);
      for (const [x, s] of [[300, 'a feather'], [640, 'an acorn']]) q.text(s, x, 948, { font: `italic 500 25px ${FONT}`, align: 'center', color: FAR });
    } },
    actorLayer(actor, [6.4, WAKE]),
    // ⑥ live marks: stars that breathe (each its own phase)
    { id: 'stars', ink: [8.0, 9.4], draw: (q, t) => {
      const T = Number.isFinite(t) ? t : 0;
      [[1120, 220, 0.7], [1660, 200, 0.6], [1700, 500, 0.45], [1080, 560, 0.42], [1240, 150, 0.36], [890, 150, 0.4], [1600, 860, 0.35]].forEach(([x, y, s], i) => F.star(q, x, y, s, 'ochre', T, i));
    } },
  ],
  actor,
});
