// __TITLE__ — canopy-light-loop film. A skeleton: the contract, not a look. Every "Replace:" is a design decision that
// comes from BRIEF.md (references/LOOK.md for the wood and the light, references/FLIGHT.md for the bird).
import { canopy } from 'cl/canopy.js';

canopy({
  title: '__TITLE__',
  size: [1080, 1920], fps: 30, duration: 18, seed: 1, stretch: 18,      // Replace: the loop's length and the stretch walked in it
  lane: { half: 1.6, width: 24 },
  gaps: 2,
  species: {
    tree: {                                                            // Replace: one species of the brief, grown from numbers
      form: 'decurrent', bole: .5, radius: .02, limbs: [6, 8], rise: 50, arch: .5, spread: .42, fork: 1, orders: 3,
      shoots: 5, flat: .5, shootLen: .5, droop: 0, bare: .35, card: .5, density: 4, holes: .25, plates: .6, shy: .8,
      leaf: { shape: 'ovate', summer: '#55802c', autumn: ['#d3a227', '#b4541e'], dry: '#9c6a3c', twig: '#6e4632' },
      bark: { kind: 'smooth', color: '#8d8a80', light: '#c9c4b5', dark: '#3a352e' },
    },
  },
  stands: [                                                            // Replace: tiers, counts, heights of the brief
    { species: 'tree', tier: 'tall', count: 8, height: [18, 24], spacing: 7.5 },
    { species: 'tree', tier: 'middle', count: 6, height: [8, 12] },
    { species: 'tree', tier: 'sapling', count: 10, height: [2, 4.5], near: [1.9, 9] },
  ],
  sun: { elev: 30, azim: 0, color: '#fff0d6', power: 6.5 },            // Replace: the hour
  sky: { zenith: '#a9c2bf', horizon: '#e8eedf', glow: 1 },
  haze: { density: .04, top: 24, falloff: 14, clear: 5, tint: '#86c3b8', ambient: .05, forward: .78, air: 3, patch: .55, patchSize: 7 },
  light: { ambient: '#5f8580', ambientPower: .4, bounce: '#3a3122', translucency: '#d7e86a', leafTau: .55, sheen: .6 },
  floor: { color: '#3d3324', lane: '#6a5a40' },
  season: 0,                                                           // Replace: 0 summer · 1 autumn · 2 winter · 3 spring, or [[t, v], …]
  wind: { sway: .28, flutter: .22, gusts: 1 },
  motes: { count: 14000, kind: 'dust', size: 1, color: '#fff4dc', bright: 1 },
  flier: {                                                             // Replace: the bird of the brief (references/FLIGHT.md)
    span: 2.0,
    wing: { arm: .46, chord: .36, hand: .9, tip: .55, sweep: .14, primaries: 10, secondaries: 14, slots: 5, slot: .28, curl: .35 },
    body: { length: .78, girth: .14, head: .07, bill: .055, hook: .5, neck: 0 },
    tail: { length: .32, width: .3, shape: 'round', feathers: 12 },
    legs: 0,
    color: { dark: '#20170f', vane: '#5e4632', glow: '#ffc979' }, glow: .22,
    stroke: { top: 18, bottom: -34, down: .56, elbow: 10, hand: 16, lag: .07, fold: 30, twist: 12, bob: .045 },
    glide: { dihedral: 5, breathe: 2.2, tilt: 2 },
    flight: { ahead: 7, elev: 50, weave: [1.6, .6, .8], turns: 1, phase: 0, bank: 28, beats: [[1, 4.2, 4], [8, 10.6, 3], [13.2, 16, 4]] },
  },
  camera: { fov: 86, pitch: 40, height: 1.65, sway: .12, follow: .12 },
  grade: { exposure: 1, contrast: 1.1, saturation: .95, shadows: '#0d2b2e', highlights: '#fff0d4', lift: .015, crush: .02, vignette: .38, grain: .03, bloom: .35 },
});
