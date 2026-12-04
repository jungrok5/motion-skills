# The bird

`flier: { span, wing, body, tail, legs, color, glow, stroke, glide, flight }` in `film.js`; defaults in `lib/flier.js`
(`FLIER_DEFAULTS`). Read the repo's `references/MOTION-QUALITY.md` and `references/ANIMATION-PRINCIPLES.md` first: the
bird is a body with weight. Code only — keyed here, never taken from a generated or captured clip.

## Building it: outline first
From below, a bird in flight reads as one shape. The wing is designed as an outline in its glide pose and every part is
fitted to it:
- `span` (m, tip to tip). The half-span runs from the shoulder (beside the body) to the tip.
- `wing.arm` — the wrist at this fraction of the half-span; `wing.chord` — the arm's depth (m); `wing.hand` — the
  hand's depth as a share of the arm's; `wing.tip` — the hand's roundness (0 pointed: falcon, swift; 1 round: owl,
  heron); `wing.sweep` — how far the tip sits behind the wrist; `wing.forward` — how far the wrist sits ahead.
- The **arm and inner hand** are one surface from leading to trailing edge; the secondaries are drawn on it in the
  shader (soft chordwise lines, a darker band at the trailing edge), so there is no saw-tooth and no dent at the elbow.
- `wing.primaries` are separate feathers, rooted along the hand, their tips aimed at points along the hand's outline
  (inner ones behind the wrist, the outermost along the leading edge), their shafts curving back (`curl`). The outer
  `slots` primaries narrow toward their tips (`slot` = how deep), which opens the "fingers" of big soaring birds.
- **Coverts**: one band along the leading edge, dark and opaque.
- `body: { length, girth, head, bill, hook, neck }` — a lathe; `neck: 1` folds the head back into the shoulders (herons).
  `tail: { length, width, shape: 'round'|'square'|'wedge'|'fork', feathers }`; it spreads in the glide and into a bank.
  `legs: 1` trails them behind the tail (herons, storks, cranes).
- `color: { dark, vane, glow }`, `glow` — how much sun comes through the flight feathers when the bird is between us and
  the light: beyond the coverts, the bars and the dark tips showing as soft shadows; the coverts and body stay dark.

### Families (starting points, then the brief's own numbers)
| family | span | arm · chord · hand · tip · slots | tail | stroke (beats/s, depth) |
|---|---|---|---|---|
| heron, stork, crane | 1.6–2.0 | .5 · .34 · .95 · .8 · 4 | short square, legs trailing, neck folded (heron) or out | .8–1, deep, slow |
| eagle, buzzard, kite | 1.3–2.2 | .46 · .38 · .9 · .55 · 5–7 | fan (kite: fork) | 1.2–2, long glides |
| owl | 1.0–1.7 | .44 · .44 · 1.0 · .95 · 5 shallow | short round | soft, 1–2, glides |
| crow, raven | .9–1.3 | .45 · .3 · .9 · .6 · 5 | round / wedge (raven) | 2–3 |
| falcon, swift | .8–1.0 | .4 · .24 · .7 · .1 · 0 | narrow | 3–5, flicking |

## The stroke
`stroke: { top, bottom, down, elbow, hand, lag, fold, twist, bob }` — degrees at the shoulder at the top and bottom of a
beat (mostly below the body line: a deep downstroke, a shallow upstroke); `down` is the downstroke's share of the beat
(≥ .5: the power stroke is the longer); `elbow` and `hand` add their own swing at the next knots, each `lag` of a beat
later than the one inside it — the hand reaches the bottom after the arm (follow-through) and the wing bends as one
surface; on the upstroke the hand draws back (`fold`, degrees of sweep) and on the downstroke it pronates (`twist`).
The body rises on the downstroke (`bob`, m); the head is held steady against it, as birds do.

Angles are held at four knots (shoulder, forearm, wrist, tips) and blended smoothly along the span, so the wing bends
as a surface, not as a hinge. Joint ranges the check holds: shoulder −60…45, elbow ±30, wrist ±40, tips ±30, fold 0…60,
twist ±30.

## Beats and glides
`flight.beats: [[from, to, beats], …]` — stretches of flapping in seconds with a whole number of beats; between them the
bird glides. Each stretch eases in and out over a quarter of its length (≤ .55 s). The ease-in is the anticipation: the
wings rise from the glide to the top of the stroke and only then does the first downstroke start; the whole beats run in
what is left of the stretch (so the rate is beats / (length − ease)), the last one ending at the top as the wing settles
back into the glide. `glide: { dihedral, breathe, tilt }` — the glide's held angle and a slow second clock (whole cycles a loop) that
keeps it alive. Weight sets the beat: `check.mjs` holds the rate to ≤ 3.4 / √span beats a second (1.8 m: 2.5).
Write in the brief why each stretch is where it is (it climbs out of a dip, it turns, it has slowed).

## The path
`flight: { ahead, elev, weave: [side, up, along], turns, phase, bank }` — the bird keeps `ahead` metres from the eye,
`elev` degrees up toward the sun's side of the sky (high enough that we see the wing's outline from below; at dusk lower,
against the bright air), weaving `turns` whole times a loop; its heading is its velocity (the eye walks with it); it banks
into a turn by the sideways pull of the weave, softly limited (`tanh`), signed, so it never flips where the weave's
curve passes through nought. The wood is kept clear along the folded path (`check.mjs` → clearance).

## Judging it
- `render.mjs my-film --cast` — four views (below-behind as in the film, the left side, the right side, front-above) ×
  three poses (glide, bottom of the downstroke, mid-upstroke). Both sides must match; the wing must be one shape; the
  hand must trail; nothing may bend past its range. "Would someone name this bird?"
- `check.mjs` — bird seen (in frame, span > 8 % of the width), clearance, joints, no snaps (joint speed < 9°/frame,
  shoulder acceleration < 2.5°/frame², bank < 1.2°/frame), no teleport, timing, follow-through, anticipation, glide lives,
  envelope (flapping at the loop's end = at its start).
