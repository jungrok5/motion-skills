// 「Birch Lane」 — a spring morning in a silver-birch wood; a grey heron rows slowly on ahead of us into the low sun.
// The starter of canopy-light-loop: a style example, not a template (BRIEF.md says why every number is what it is).
import { canopy } from 'cl/canopy.js';

canopy({
  title: 'Birch Lane',
  size: [1080, 1920], fps: 30, duration: 18, seed: 11, stretch: 18,
  lane: { half: 1.5, width: 24 },
  gaps: 3,
  species: {
    birch: {
      form: 'decurrent', bole: .5, radius: .016, flare: .25, lean: 6, wiggle: .12,
      limbs: [6, 8], rise: 52, arch: .65, spread: .42, fork: 2, orders: 3, shoots: 6, flat: .25, shootLen: .55,
      droop: .9,                       // birch shoots hang
      bare: .3, card: .5, density: 5, holes: .2, plates: .3, shy: .9,
      leaf: { shape: 'birch', count: 6, length: .3, width: .62, angle: 50, veins: 6,
        summer: '#7fa23a', spring: '#9cc04a', autumn: ['#e3be38', '#c98a2a'], dry: '#a8783e', twig: '#5a2f26' },
      bark: { kind: 'birch', color: '#d8d6cc', light: '#f1efe6', dark: '#1d1b1a', thin: .09 },
    },
  },
  stands: [
    { species: 'birch', tier: 'tall', count: 8, height: [17, 23], spacing: 7.5 },
    { species: 'birch', tier: 'middle', count: 7, height: [8, 12] },
    { species: 'birch', tier: 'sapling', count: 12, height: [2.2, 4.5], near: [2.6, 10] },
  ],
  sun: { elev: 27, azim: -6, color: '#fff2d9', power: 6.8 },
  sky: { zenith: '#9fb9b4', horizon: '#e9eadb', glow: 1 },
  haze: { density: .04, top: 24, falloff: 14, clear: 5, tint: '#a8d6c6', ambient: .05, forward: .8, air: 3, patch: .55, patchSize: 6 },
  light: { ambient: '#5f8580', ambientPower: .38, bounce: '#3d3424', translucency: '#e2f07a', leafTau: .5, sheen: .7 },
  floor: { color: '#3e3a26', colors: ['#5d5530', '#6f6338', '#2f2b1c', '#7d6c3a', '#4e5a2c'], lane: '#7a6a4a' },
  season: 0,
  wind: { sway: .3, flutter: .26, gusts: 1 },
  motes: { count: 14000, kind: 'pollen', size: 1, color: '#fff6d8', bright: 1.1 },
  flier: {
    span: 1.8,
    wing: { arm: .5, chord: .34, hand: .95, tip: .8, sweep: .1, forward: .02, primaries: 10, secondaries: 16, slots: 4, slot: .22, curl: .25 },
    body: { length: .72, girth: .11, head: .05, bill: .13, hook: 0, neck: 1 },
    tail: { length: .16, width: .2, shape: 'square', feathers: 12 },
    legs: 1,
    color: { dark: '#2a2c2e', vane: '#5c6166', glow: '#fff0c4' },
    glow: .18,
    stroke: { top: 14, bottom: -30, down: .55, elbow: 8, hand: 14, lag: .08, fold: 26, twist: 10, bob: .035 },
    glide: { dihedral: -2, breathe: 1.8, tilt: 2 },
    flight: { ahead: 7.5, elev: 52, weave: [1.4, .5, .7], turns: 1, phase: .6, bank: 22, beats: [[.4, 6.6, 5], [9.6, 15.4, 5]] },
  },
  camera: { fov: 86, pitch: 38, height: 1.65, sway: .1, follow: .14 },
  grade: { exposure: 1.05, contrast: 1.1, saturation: .95, shadows: '#10302c', highlights: '#fff3d8', lift: .012, crush: .02, vignette: .36, grain: .028, bloom: .38 },
});
