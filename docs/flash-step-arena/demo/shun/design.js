// 「瞬 · SHUN」 — the worked example of flash-step-arena: a masked ninja in a lantern-lit stone court at night, cutting
// through wooden puppets that an unseen master drops on strings. Written from BRIEF.md. Every name, glyph, colour, pose
// and number here is this topic's; the engine (../../lib) is the style.
export default {
  seed: 7,
  title: { kanji: '瞬', name: 'SHUN', sub: 'a night of strings' },
  mark: 'github.com/jungrok5/motion-skills',
  text: {
    start: 'TAP TO START',
    help: 'Tap or swipe — Flicker Cut through the line · Hold — form the seals, aim, release Fire Dragon · Full gauge — Six Echoes (button or Space)',
    hint: 'tap · cut   hold · seals   ◎ · echoes',
    wave: 'NIGHT', kills: 'cut', combo: 'chain', over: 'FALLEN · tap to rise',
  },
  palette: { chakra: '#5fe6ff', fire: '#ff8a2a', spark: '#ffe2b0', danger: '#ff3d2e', string: '#b9a6ff', ember: '#ffa040', dust: '#8d9bb0' },

  hero: {
    hp: 5,
    // an original design: short tied black hair with loose bangs, a dark cloth mask, a pale headband with long tails,
    // a crimson scarf, indigo-charcoal garb with short split panels, a straight ninjato held in reverse grip
    design: {
      build: { scale: 1, head: 1.14, shoulder: .15, hip: .09, thigh: .43, shin: .43, upper: .28, fore: .26, torso: .33, neck: .15 },
      hair: { style: 'tied', len: .9, bangs: .55, seed: 11, tail: .32, col: '#141823', tie: '#c8202e' },
      coat: { len: .5, back: 1.1, flare: .25, rag: .25, collar: .13, collarCol: '#b51d2b', open: .9, panels: 4, layers: 1 },
      sash: { col: '#2a2f3d', tails: 1, len: .4, knot: .6 },
      scarf: { len: 1.3, col: '#c8202e', w: .17, side: -1 },
      band: { col: '#d9d4c8', shade: '#6b6a66', tails: 2, len: .55, y: .055, w: .032 },
      mask: { col: '#1a1f2a', edge: 'rgba(160,190,220,.25)', top: -.036 },
      weapon: { kind: 'katana', len: .58, curve: .004, guard: 'round' },
      skin: '#e6d2bf', gloves: false,
      face: { brow: .9, jaw: .55, lash: 0 },
      ink: '#0c0e13', cloth: '#2a3142', rim: '#9cc6e6', accent: '#5fe6ff',
    },
    // reverse grip: the blade runs back along the forearm (by ≈ π), so the seals can be formed with it in hand
    poses: {
      idle: { py: .9, lean: .14, lfx: -.16, lfz: .14, rfx: .17, rfz: -.12, lft: -.15, rft: .5, gx: .29, gy: .88, gz: .06, by: 3.0, bp: -.75, lhx: -.25, lhy: .9, lhz: .1, hp: .06 },
      ready: { py: .74, lean: .34, hipYaw: -.2, twist: .12, lfx: -.17, lfz: .38, rfx: .2, rfz: -.36, lft: -.15, rft: .85, gx: .24, gy: 1.02, gz: .3, by: 3.05, bp: -.25, lhx: -.2, lhy: 1.08, lhz: .38, hp: .12 },
      crouch: { py: .58, lean: .62, lfx: -.17, lfz: .32, rfx: .2, rfz: -.4, rfy: .02, rft: .8, gx: .3, gy: .74, gz: .02, by: 2.9, bp: -.25, lhx: -.22, lhy: .75, lhz: .36, hp: .25 },
      dash: { py: .6, lean: .86, lfx: -.13, lfz: .56, rfx: .14, rfy: .16, rfz: -.64, rft: .3, gx: .34, gy: .8, gz: -.24, by: 3.1, bp: .05, lhx: -.2, lhy: .8, lhz: .45, hp: .4 },
      slashEnd: { py: .66, lean: .42, hipYaw: .32, twist: -.48, lfx: -.22, lfz: .5, rfx: .21, rfz: -.48, rft: .85, gx: -.2, gy: 1.06, gz: .32, by: 2.2, bp: .05, lhx: .02, lhy: .92, lhz: -.24, hp: .12 },
      seal0: { py: .84, lean: .14, lfx: -.23, lfz: .18, rfx: .23, rfz: -.15, lft: -.2, rft: .35, gx: .05, gy: 1.2, gz: .29, by: 3.1, bp: -1.05, lhx: -.05, lhy: 1.22, lhz: .29, hp: .14 },
      seal1: { py: .83, lean: .16, lfx: -.23, lfz: .18, rfx: .23, rfz: -.15, lft: -.2, rft: .35, gx: .03, gy: 1.27, gz: .27, by: 3.1, bp: -1.15, lhx: -.03, lhy: 1.14, lhz: .31, hp: .16 },
      seal2: { py: .84, lean: .12, lfx: -.23, lfz: .18, rfx: .23, rfz: -.15, lft: -.2, rft: .35, gx: .08, gy: 1.17, gz: .27, by: 3.0, bp: -.95, lhx: -.08, lhy: 1.24, lhz: .26, hp: .12 },
      sealHold: { py: .8, lean: .18, lfx: -.25, lfz: .22, rfx: .25, rfz: -.19, lft: -.25, rft: .4, gx: .04, gy: 1.21, gz: .29, by: 3.1, bp: -1.1, lhx: -.04, lhy: 1.22, lhz: .29, hp: .18, glow: 1 },
      jutsu: { py: .74, lean: .3, hipYaw: .25, twist: .2, lfx: -.18, lfz: .46, rfx: .21, rfz: -.44, rft: .75, gx: .3, gy: .86, gz: -.06, by: 3.0, bp: -.45, lhx: -.02, lhy: 1.3, lhz: .5, hp: .02 },
      hurt: { py: .84, lean: -.18, arch: -.15, lfx: -.17, lfz: .1, rfx: .17, rfz: -.27, gx: .3, gy: 1.12, gz: .2, by: 3.0, bp: -.3, lhx: -.25, lhy: 1.2, lhz: .25, hp: -.22 },
      down: { py: .52, lean: .72, lfx: -.2, lfz: .36, rfx: .2, rfz: -.32, gx: .38, gy: .48, gz: .25, by: 2.9, bp: -.5, lhx: -.3, lhy: .36, lhz: .38, hp: .4 },
      sheathe0: { py: .88, lean: .06, lfx: -.16, lfz: .12, rfx: .17, rfz: -.1, rft: .45, gx: .22, gy: 1.26, gz: .3, by: 3.1, bp: -.4, lhx: -.18, lhy: .98, lhz: .18, hp: .02 },
      sheathe: { py: .93, lean: .02, lfx: -.15, lfz: .07, rfx: .15, rfz: -.06, rft: .4, gx: .22, gy: .96, gz: -.08, by: -1.75, bp: .1, lhx: -.18, lhy: .94, lhz: -.06, hp: 0 },
    },
  },

  powers: {
    dash: { name: 'Flicker Cut', glyph: '斬', prep: .05, blink: .085, recover: .27, range: 6.6, min: 2.4, width: .8, smoke: true },
    charge: { name: 'Fire Dragon', element: 'fire', seals: ['寅', '巳', '申', '亥', '午'], sealT: .2, levelT: .5, hold: 280, slow: .45, dur: [.55, .85, 1.25], len: [5, 7, 9.5], from: 'hand' },
    ult: { name: 'Six Echoes', glyph: '六', clones: 5 },
  },

  // the foes: wooden puppets in four kinds (poses in root-local numbers, like the hero's)
  foeLook: { wood: '#b28455', woodDark: '#563a22', lacquer: '#24170f', cloth: '#3b2d4c', clothDark: '#1f182c', paper: '#ece2c6', glyph: '#c0261c', iron: '#55585e', edge: '#e2e6ea', accent: '#ff3d2e' },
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
    radius: 11, camPitch: .74, camDist: 10.5, camFov: 32, maxAlive: 9, spawnGap: .45,
    lanterns: 8, lanternCol: '#ffb35a', lanternI: 3.4, grove: 0, groveCol: '#16231d', leaves: 28, leafCols: ['#b8432c', '#d0702e', '#8f2f24'],
    floor: { slateA: '#3e4656', slateB: '#6a7385', grout: '#15181e', amb: '#7c8fb8', ambK: .55, moon: '#9fb4e0', moonK: .75, moonDir: [-.45, .8, -.5], fog: '#0a0e16', wet: .3, puddle: 1, rowH: .9, arenaR: 12.5, fire0: '#c2360c', fire1: '#ffb43a', ch0: '#1e8cff', ch1: '#c8f8ff' },
    bloom: .9, exposure: 1.08, lift: [.008, .02, .04], gain: [1.03, 1, .96],
  },
};
