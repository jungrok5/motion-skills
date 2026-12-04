// 「Ember Pines」 — the last half hour of sun in an old Scots-pine wood; an eagle-owl leaves early and rows on ahead of us,
// soft and slow, into the orange light. A canopy-light-loop example made from its brief (BRIEF.md), not a template.
import { canopy } from 'cl/canopy.js';

canopy({
  title: 'Ember Pines',
  size: [1080, 1920], fps: 30, duration: 20, seed: 23, stretch: 16,
  lane: { half: 1.4, width: 22 },
  gaps: 2,
  species: {
    pine: {
      // tall bare orange boles; a high, flat, broken crown of near-level limbs carrying needle tufts in plates
      form: 'decurrent', bole: .66, radius: .019, flare: .4, lean: 5, wiggle: .16,
      limbs: [7, 10], rise: 24, arch: .35, spread: .3, fork: 1, orders: 3, shoots: 7, flat: .75, shootLen: .5,
      droop: .15, bare: .3, card: .7, density: 6, holes: .2, plates: .8, shy: .6,
      leaf: { shape: 'needles', count: 7, length: .36, angle: 62,
        summer: '#3d5a34', spring: '#4a6a3a', autumn: ['#3d5a34', '#45603a'], dry: '#7a6a40', twig: '#6a3a24' },
      bark: { kind: 'plated', color: '#a5552e', light: '#d4844c', dark: '#3a2419', thin: .11 },
    },
  },
  stands: [
    { species: 'pine', tier: 'tall', count: 9, height: [21, 27], spacing: 6.5 },
    { species: 'pine', tier: 'middle', count: 4, height: [9, 13] },
    { species: 'pine', tier: 'sapling', count: 9, height: [1.6, 3.6], near: [1.8, 10] },
  ],
  sun: { elev: 11, azim: 14, color: '#ffd6a8', power: 8 },
  sky: { zenith: '#8a97b0', horizon: '#f2d2ab', glow: 1.5 },
  haze: { density: .045, top: 20, falloff: 10, clear: 6, tint: '#dcc6b2', ambient: .06, forward: .84, air: 3, patch: .6, patchSize: 8 },
  light: { ambient: '#5b5a86', ambientPower: .42, bounce: '#3a2618', translucency: '#c9b25a', leafTau: .6, sheen: .45 },
  floor: { color: '#3b2a1e', colors: ['#6b4628', '#7d5531', '#2f2116', '#8a6a3a', '#5a4a2a'], lane: '#77583a' },
  season: 0,
  wind: { sway: .18, flutter: .14, gusts: .7 },
  motes: { count: 11000, kind: 'dust', size: 1.1, color: '#ffe2bd', bright: 1.2 },
  flier: {
    // an eagle-owl: broad round wings, a big round head, a short rounded tail, soft slow beats and long glides
    span: 1.7,
    wing: { arm: .44, chord: .44, hand: 1.0, tip: .95, sweep: .08, forward: .035, primaries: 10, secondaries: 14, slots: 5, slot: .18, curl: .45 },
    body: { length: .62, girth: .17, head: .105, bill: .03, hook: 1, neck: 0 },
    tail: { length: .24, width: .26, shape: 'round', feathers: 12 },
    legs: 0,
    color: { dark: '#2a1c12', vane: '#8a6a44', glow: '#ffd29a' }, glow: .34,
    stroke: { top: 16, bottom: -30, down: .58, elbow: 9, hand: 15, lag: .09, fold: 22, twist: 9, bob: .05 },
    glide: { dihedral: 3, breathe: 3.8, tilt: 2.5 },
    flight: { ahead: 6.6, elev: 26, weave: [1.2, .45, .6], turns: 1, phase: 2.2, bank: 24, beats: [[2.2, 6.6, 4], [11.4, 15.8, 4]] },
  },
  camera: { fov: 86, pitch: 27, height: 1.65, sway: .1, follow: .16 },
  grade: { exposure: 1.2, contrast: 1.12, saturation: .88, shadows: '#1d1736', highlights: '#ffe8cc', lift: .016, crush: .025, vignette: .42, grain: .03, bloom: .45 },
  words: { kicker: 'canopy-light-loop', title: 'Ember Pines', caption: 'an old pine wood, the last half hour of sun', at: [13.5, 19.2] },
});
