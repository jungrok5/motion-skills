// The starting design of flash-step-arena — 「雷 · RAI」: a long-haired ronin with a forward-grip katana who cuts as
// lightning, in a rain-slick shrine yard. It shows every field the engine reads; a new topic rewrites all of it from
// its BRIEF.md (references/BRIEF.md): the hero, the three powers, the foes, the waves and the arena. Leave out `poses`
// and the hero uses the engine's forward-grip poses (lib/fighter.js POSES + lib/engine.js GAME_POSES).
export default {
  seed: 3,
  title: { kanji: '雷', name: 'RAI', sub: 'the rain does not touch him' },
  mark: 'github.com/jungrok5/motion-skills',      // the repository's address, on every rendered frame
  text: {
    start: 'TAP TO START',
    help: 'Tap or swipe — Thunderstep through the line · Hold — breathe in, aim, release the Lance · Full gauge — Seven Strikes (button or Space)',
    hint: 'tap · step   hold · breathe   ◎ · strikes',
    wave: 'STORM', kills: 'felled', combo: 'chain', over: 'FALLEN · tap to rise',
  },
  // chakra = the hero's power colour (dash streaks, aura, ult); fire only matters for element 'fire'
  palette: { chakra: '#8fb8ff', fire: '#ff8a2a', spark: '#e8f0ff', danger: '#ff4a2a', string: '#c9c2a8', ember: '#9fc0ff', dust: '#8f97a3' },

  hero: {
    hp: 5,
    design: {
      build: { scale: 1.04, head: 1.08, shoulder: .17, hip: .1, thigh: .44, shin: .44, upper: .29, fore: .27, torso: .34, neck: .14 },
      hair: { style: 'long', len: 1.1, bangs: .8, seed: 5, col: '#1b1a1f', tie: '#6a6f7c' },
      coat: { len: .95, back: 1.2, flare: .4, rag: .5, collar: .1, collarCol: '#3a4150', open: .7, panels: 6, layers: 2 },
      sash: { col: '#c9b36a', tails: 2, len: .6, knot: .8 },
      scarf: false, band: false, mask: false,          // what this hero does not wear
      weapon: { kind: 'katana', len: .74, curve: .03, guard: 'square' },
      skin: '#d9bfa6', gloves: true,
      face: { brow: 1, jaw: .7, lash: 0 },
      ink: '#0b0c10', cloth: '#3c4250', rim: '#bcd2ff', accent: '#8fb8ff',
    },
    // a pose given here replaces the engine's pose of that name whole; this build's wider shoulders need the
    // follow-through's cross-body hand a little closer (cast.html and check.mjs measure every pose)
    poses: {
      slashEnd: { py: .7, lean: .38, hipYaw: .35, twist: -.5, lfx: -.2, lfz: .5, rfx: .2, rfz: -.45, rft: .8, gx: -.29, gy: 1.02, gz: .33, by: -1.35, bp: .05, br: 0, lhx: .05, lhy: .9, lhz: -.3, hp: .1 },
    },
  },

  powers: {
    // tap/swipe: blink through everything on the line
    dash: { name: 'Thunderstep', glyph: '閃', prep: .05, blink: .07, recover: .3, range: 7.2, min: 2.6, width: .85, smoke: false },
    // hold: breathe in (one glyph per beat), aim, release; element 'lightning' throws a lance, 'fire' a dragon of flame
    charge: { name: 'Thunder Lance', element: 'lightning', seals: ['吸', '吸', '止'], sealT: .3, levelT: .55, hold: 280, slow: .45, dur: [.4, .55, .7], len: [6, 8, 10.5], from: 'blade' },
    // full gauge: echoes appear and each takes its marks, then one sheathe fells them all
    ult: { name: 'Seven Strikes', glyph: '七', clones: 6 },
  },

  // the foes: string puppets (lib/puppet.js) in the topic's colours — here grey clay with straw cloth
  foeLook: { wood: '#8d8a82', woodDark: '#45433f', lacquer: '#1d1c1a', cloth: '#7a6a3e', clothDark: '#3a321c', paper: '#e9e4d6', glyph: '#2b4f9c', iron: '#5a5e66', edge: '#e6eaf0', accent: '#ff4a2a' },
  foes: {
    grunt: { hp: 1, speed: 1.7, range: 1.25, band: .45, windup: .5, strikeT: .13, lunge: 1.3, reach: 1.35, recover: .55, cool: 1.1, gauge: 9, mass: 1, weapon: { kind: 'katana', len: .62, curve: .03 } },
    spear: { hp: 1, speed: 1.35, range: 3.4, band: .6, windup: .7, strikeT: .16, lunge: 3.2, reach: 1.7, recover: .7, cool: 1.6, gauge: 10, mass: 1, weapon: { kind: 'spear' },
      poses: {
        foeStance: { py: .84, lean: .22, lfx: -.16, lfz: .22, rfx: .18, rfz: -.2, rft: .4, gx: .16, gy: 1.0, gz: .02, by: -.12, bp: .06, both: 1, ls: .34, hp: .12 },
        foeWindup: { py: .76, lean: .1, hipYaw: -.3, twist: -.3, lfx: -.18, lfz: .32, rfx: .2, rfz: -.32, rft: .7, gx: .24, gy: 1.0, gz: -.2, by: -.06, bp: .08, both: 1, ls: .38, hp: .08 },
        foeStrike: { py: .66, lean: .6, hipYaw: .25, twist: .25, lfx: -.2, lfz: .55, rfx: .2, rfz: -.48, rft: .8, gx: .06, gy: .98, gz: .3, by: -.1, bp: -.02, both: 1, ls: .24, hp: .2 },
        foeHang: { py: .95, lean: .12, lfx: -.1, lfy: .12, lfz: .05, rfx: .12, rfy: .2, rfz: -.05, gx: .15, gy: 1.02, gz: .1, by: -.12, bp: .25, both: 1, ls: .26, hp: .4 },
        foeLand: { py: .7, lean: .35, lfx: -.2, lfz: .22, rfx: .2, rfz: -.2, rft: .4, gx: .16, gy: .92, gz: .08, by: -.12, bp: .12, both: 1, ls: .34, hp: .25 },
      } },
    thrower: { hp: 1, speed: 1.6, range: 6.5, band: 1.6, keep: true, attack: 'throw', windup: .55, strikeT: .2, recover: .6, cool: 2.2, gauge: 9, projSpeed: 12, mass: .9, weapon: { kind: 'katana', len: .2, curve: 0, guard: 'none' },
      poses: { foeWindup: { py: .82, lean: -.05, hipYaw: -.4, twist: -.5, lfx: -.18, lfz: .3, rfx: .2, rfz: -.3, rft: .6, gx: .35, gy: 1.5, gz: -.25, by: 3.0, bp: .6, lhx: -.3, lhy: 1.2, lhz: .4, hp: -.05 },
        foeStrike: { py: .74, lean: .45, hipYaw: .3, twist: .4, lfx: -.2, lfz: .45, rfx: .2, rfz: -.4, rft: .8, gx: .0, gy: 1.1, gz: .55, by: .1, bp: -.5, lhx: -.35, lhy: .85, lhz: -.15, hp: .15 } } },
    brute: { hp: 3, speed: 1.05, range: 1.5, band: .5, attack: 'smash', windup: .95, strikeT: .17, lunge: .6, reach: 2.3, recover: .9, cool: 1.8, gauge: 16, mass: 2.2, radius: .5, spawnMin: 6, swing: .28,
      look: { build: { scale: 1.42, shoulder: .2, hip: .11 }, wood: '#8c6440', cloth: '#5a1f22', clothDark: '#2c1013' }, weapon: { kind: 'odachi', len: 1.0, curve: .02 },
      // a two-handed overhead smash: the blade comes down to the stones (the tip stops on them, it does not go in)
      poses: { foeWindup: { py: .8, lean: -.1, arch: -.2, hipYaw: -.15, twist: -.2, lfx: -.2, lfz: .3, rfx: .22, rfz: -.3, rft: .5, gx: .08, gy: 1.62, gz: -.06, by: .1, bp: 1.2, both: 1, ls: -.13, hp: -.1 },
        foeStrike: { py: .64, lean: .62, hipYaw: .1, twist: .1, lfx: -.2, lfz: .48, rfx: .22, rfz: -.42, rft: .6, gx: .05, gy: .92, gz: .5, by: .05, bp: -.42, both: 1, ls: -.13, hp: .25 } } },
  },
  waves: (n) => ({ grunt: 3 + n, spear: n >= 2 ? Math.ceil(n / 2) : 0, thrower: n >= 2 ? Math.floor(n / 2) : 0, brute: n >= 3 ? Math.floor((n - 1) / 2) : 0 }),

  arena: {
    radius: 11, camPitch: .78, camDist: 10.5, camFov: 32, maxAlive: 9, spawnGap: .45,
    lanterns: 6, lanternCol: '#ffc77a', lanternI: 2.6, grove: 0, leaves: 0,
    floor: { slateA: '#454b55', slateB: '#6b727d', grout: '#14161b', amb: '#8696b4', ambK: .75, moon: '#b8c6e0', moonK: .85, moonDir: [.35, .8, -.5], fog: '#0b0d12', wet: .5, puddle: 1.2, rain: .35, rowH: .7, arenaR: 12.5, fire0: '#c2360c', fire1: '#ffb43a', ch0: '#3a6dff', ch1: '#e6eeff' },
    bloom: .9, exposure: 1.05, lift: [.01, .015, .03], gain: [.98, 1, 1.04],
  },
};
