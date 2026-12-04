# The look: growing the wood, lighting it

Everything below is a field of `canopy({ … })` in `film.js`. Defaults live in `lib/grow.js` (`SPECIES_DEFAULTS`) and
`lib/canopy.js` (`DEFAULTS`); a film sets only what its brief decides. Judge the wood with `render.mjs --wood` (the
stretch from the side and from above) and the light with `--stills` and `?only=shafts`.

## Growing a species
`species: { name: { …numbers, leaf: {…}, bark: {…} } }`. A tree is grown by `growTree` in its own frame:

| field | default | what it does |
|---|---|---|
| `form` | `'decurrent'` | a trunk to a fork, limbs rising from it in a spiral (broadleaves, old pines). `'excurrent'`: one leader to the top with whorls of near-level branches that shorten upward (spruce, fir, young conifers) |
| `bole` | .55 | tall trees are bare to this fraction of their height (middle trees ×.55, saplings ×.3) |
| `radius`, `flare` | .022, .35 | trunk radius at the foot per metre of height; how much the foot flares |
| `lean`, `wiggle` | 4, .05 | degrees of lean; how much trunks and limbs wander (radians a metre) |
| `limbs` | [6, 8] | limbs from the fork (or branches per whorl) |
| `rise`, `arch` | 55, .35 | degrees above level the limbs leave at; how far they arch outward (.6 brings a 50° limb to level at its end) |
| `spread`, `fork` | .42, 1 | limb reach as a fraction of height; how many times each limb forks |
| `orders`, `shoots` | 3, 5 | orders of side shoots; shoots per branch, alternating left and right |
| `flat`, `shootLen` | .55, .5 | shoots lie flatter than their parent (1 = level: beech plates); a shoot's length / what is left of its parent |
| `droop` | 0 | shoots bend down toward their ends (birch .9, weeping 1.2) |
| `bare` | .4 | the inner part of a limb carries no shoots; limbs bear leaves only at their last 30 % |
| `card`, `density` | .45, 1 | leaf card size (m: one spray of leaves on a twig); cards per metre of shoot, scaled by card size |
| `holes`, `plates` | .35, .6 | a smooth noise drops this share of cards in clumps; cards lie flat (1) or at any angle (0) |
| `shy` | .8 | leaves within this many metres of the half-way line to a tall neighbour are dropped: a channel of light between crowns |
| `minR` | .009 | branches thinner than this are not tubes: the twig painted on the card carries them |

A tall tree is budgeted 16,000 cards (middle 8,000, saplings 4,000; `budget` on a stand overrides). The bird's corridor
is kept clear: a branch stops short and a card is dropped where the folded flight path passes within its reach.

**Reading from below.** We look up, so what tells species apart is the crown's underside: how limbs leave the fork
(steep birch, flat beech, level pine), how leaves clump (plates, curtains, tufts), how much sky shows between crowns, the
bark colour of the limbs. Change one number, look at `--wood`, then at a still.

## Leaves
`leaf: { shape, count, length, width, angle, veins, draw, summer, spring, autumn: [a, b], dry, twig }`.
- `shape`: `ovate` (beech, alder), `birch` (triangular, doubly serrate), `palmate` (maple), `fan` (ginkgo), `heart`
  (linden), `lance` (willow), `needles` (a tuft of strokes: pines). Or `draw(ctx, length, width, R)`: your own outline,
  a path along +x from the stalk (0,0) to the tip (length,0) — fill/stroke are done for you. `R()` is seeded.
- `count` leaves on a spray (needle tufts: 7–9), `length` and `width` (fractions of the card), `angle` from the twig.
- The atlas stores values and masks (R value, G twig, B bare winter twig, A alpha); colours come from the species in the
  shader, so seasons recolour the same picture: `summer`, `spring`, `autumn` (each card picks between the two), `dry`
  (kept through winter low in the crown), `twig`.

## Bark
`bark: { kind, color, light, dark, accent, thin, draw }`. Kinds: `smooth` (beech, hornbeam: grey, lenticels, lichen,
scars), `birch` (white, dark lenticels, black diamonds), `plated` (pine: plates and fissures), `furrowed` (oak, chestnut).
`thin`: branches thinner than this (m) take the twig colour (a birch's fine branches are dark). `draw(ctx, W, H, R)`
paints your own (256×512, it must tile both ways: draw anything crossing an edge again on the other side).

## Stands, the lane, the stretch
`stands: [{ species, tier: 'tall'|'middle'|'sapling', count, height: [a, b], spacing, near: [xMin, xMax], budget }]`.
Tall trunks stand ≥ 2.6 m from the lane's middle (middle 1.4 m); `near` overrides (saplings along the lane:
`[2.6, 10]`). `gaps`: how many light gaps per stretch are kept free of tall trunks. `stretch` (m) is the wood's period
and the distance walked a loop; `lane: { half, width }` the lane's half-width and the wood's half-width.

## The light
- `sun: { elev, azim, color, power }` — degrees above the horizon; degrees off the lane (+ right). Keep it in the frame:
  with `camera.pitch` 40 and `fov` 86 the frame spans about −3° to 83° up.
- `sky: { zenith, horizon, glow }` — seen through the gaps; `glow` scales the sun's disc and halo.
- `haze: { density, top, falloff, clear, tint, ambient, forward, air, patch, patchSize }` — extinction per metre; it
  thins with height (`falloff`) and ends at `top`; the first `clear` metres are clear (the near bird stays crisp);
  `tint` colours the scattered light; `ambient` is the sky's glow in the shadowed air (keep it small or the beams
  drown); `forward` the Henyey–Greenstein g; `air` how much darker a leaf is for the air than for what it lights;
  `patch` / `patchSize` the mist's patchiness on a periodic noise that drifts round once a loop.
- `light: { ambient, ambientPower, bounce, translucency, leafTau, sheen }` — sky light (times how open a place is, from a
  blurred level of the sun map), ground bounce, the colour through backlit leaves, a leaf card's optical depth in the
  sun map, the flash of leaves turned edge-on to the sun.
- `floor: { color, colors, lane }` — the litter painted at load; the lane.
- `motes: { count, kind: 'dust'|'pollen'|'seeds'|'snow', size, color, bright }` — dust shows only in the sun, brightest
  toward it; snow falls the box's height a whole number of times a loop.
- `wind: { sway, flutter, gusts }` — crowns sway (more the higher) on travelling gusts whose wavelengths fit the stretch
  and periods fit the loop; each card turns about its hub at its own whole number of cycles a loop.
- `season`: 0 summer → 1 autumn → 2 winter → 3 spring (= 0), or `[[t, v], …]` eased between keys; end a whole year on.
- `camera: { fov, pitch, fovL, pitchL, height, sway, follow, steps }` — portrait uses `fov`/`pitch`, landscape
  `fovL`/`pitchL` (square 64°/43°); `follow` turns the eye a little toward the bird.
- `grade: { exposure, contrast, saturation, shadows, highlights, lift, crush, vignette, grain, bloom }` — ACES-fitted tone
  map, then shadows and highlights tinted, contrast about mid-grey, a vignette, grain per frame.

## How the light is drawn (so you know what to change)
1. **Sun map** — the stretch drawn from the sun into two RGBA16F targets: an oblique projection onto the ground along the
   sun's direction, x across the wood, y folded into one stretch (wraps), eight slices by height. Each fragment adds its
   opacity to every slice below it: a slice holds the optical depth above that height. A look-up interpolates between
   slices; a blurred mip gives how open a place is to the sky. Drawn at load and again only when the season moves.
2. **Scene** — sky, floor, bark, leaf cards (alpha to coverage, MSAA), the bird, motes → linear HDR with depth.
3. **Shafts** — half size: from the eye, past the clear metres, to whatever the pixel sees (or the haze's top), 40 steps
   with a per-pixel jitter; at each step the haze's density times the sun the map leaves there (`exp(−air·depth)`),
   forward-scattered.
4. **Composite** — the scene dimmed by the haze, plus its light, upsampled by a depth-weighted 4×4 tent (no halo along a
   trunk's edge); bloom from three blurred levels; tone map and grade.

Typical costs (SwiftShader, 1080×1920): 250–300 k triangles a stretch, about five stretches in view; a frame takes about 5 s on four cores (a GPU browser plays it live).
