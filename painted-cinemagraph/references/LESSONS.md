# Lessons

Problem → cause → fix, from building the starter and the example. v2 (after the owner's review, `FEEDBACK.md`) first.

- **It did not look like the source at all (v1).** The skill took the source's nouns and painted them frontally on a
  stage with a sky band, soft strokes, blur and bloom, a dark navy night. → Measure the source frame (value, hue per
  region, crispness) and put a still beside it at the same size at every step; the form is fixed (`lib/persp.js`), the
  hand is `repaint`, the light is `spill`. `check.mjs` gained `crisp` and a key taken from the source's numbers.
- **The light travelled too far over flat snow (v2).** A field of blotches lit half the foreground evenly; the source's
  light stops at a bank of snow with height. → A lit drift (top, crest, translucent lip, shadowed front), lumps beyond
  only close by; the ground's tint from scene lights cut to .15; the floor under a roof lit (`litFloor`), painted before
  the panel and bench so it doesn't cover their feet.
- **Computed light planes looked digital (v2.2).** Quantising a light map into flat planes gave clean shapes with no
  hand in them; the owner: the source lays a pale colour over the range, then a stronger one on top, with brush feel.
  → `p.brush` strokes in nested layers.
- **Gaps between the layers.** Letting the drift's front face cut the light left an empty blue strip between the cream
  and the pink. → The light's strength is a smooth falloff (layers nest); relief only shades colour; each layer fades
  over a wide margin; the outermost is half snow.
- **The lamp washed white.** The scene's light tinted the interior it comes from. → The lamp surfaces take `lit: 0`.
- **Spill drawn after the repaint covered the machines in front of it.** → `p.keep`: paint the spill in order on its own
  sheet; after the repaint restore its pixels only where they still show.
- **The bank's light read as two tones, bright and dark.** Cream ran straight into a dark lilac front in a narrow band.
  → Three wide steps (cream · peach-pink · mauve) on gradient planes, broad strokes straddling them, a soft crest line,
  deeper banks.
- **The bank read as a flat board, then as popcorn.** A crest of constant depth gave a strip with cut ends; small dense
  white dabs gave a speckle. → Crest and foot from three octaves of noise with a soft taper; each surface a gradient
  plane first, then broad sparse strokes and a modelling pass (rising sides lighter, dips peach).
- **A light measured dim because its point sat on a red poster.** → Register a lightbox's light on its white part.
- **Painted light came out as a carpet.** A polygon spill with inset bands read as a rug with a border. → The spill is a
  field of blotches whose colour and density follow a noisy distance from the threshold.
- **Projected spill lay sideways.** Throwing the light "2.3 m out" from a face turned −18° projects mostly sideways on
  screen (−180 px across, 42 px down), so it squeezed into a column. → The spill is painted below the threshold on
  screen, `drop` × the opening's height deep — an illustrator's choice, not a projection.
- **The dark band behind the place vanished.** It sat in an earlier layer, under the snow field. → Paint it in the
  place's layer after the snow field.
- **Far windows became confetti, then streaks.** Edge-following dabs smeared lit windows diagonally; upright long dabs
  made them streaks. → Far layers: upright dabs, no edge following, `aspect` 1.35, smaller brushes.
- **A reused variable name froze the page.** A `const k` in the dab code shadowed the loop's `k` (temporal dead zone). →
  `nk`. Look for this when adding code inside the repaint loop.

## v1


- **Warm light read as white fog.** Light was added with `screen`, which can only push a colour toward white: lilac snow
  under a peach lamp turned pale grey, not peach. → `shine`: a lit surface takes the light's hue at a little more than its
  own value; `p.pool` mixes toward the light instead of screening.
- **The ground in front of the light stayed cold.** It was painted before the light was registered, so no tint reached
  it. → A dry pass runs every layer's `paint` first and collects all lights; each light then tints its own layer and the
  nearer ones, whatever the paint order.
- **Washed out.** A near-white ground plus strong bloom flattened everything into mist. → A mid-value ground (lilac
  around .65 luminance), bloom ≈ .26; the light makes the bright, not the base.
- **Snow too small to read.** Flakes sized from photographs vanished at phone size. → Painted flakes are big and few in
  front (14–26 px near, 50–100 px out of focus), small and many behind; the far depth is drawn behind the middle ground.
- **The falling clump looked like glass.** A radial gradient with a hot centre reads as a glossy ball. → Matte lumps with
  a cool underside and a few strokes; three pieces that part as they fall.
- **Reflections looked like grass.** Thin round-capped vertical strokes with gaps. → Broad butt-ended smears with a
  gradient fade, broken by horizontal ripple bands in the street's colour.
- **Big windows were flat squares.** → A window wider than ~36 px gets a room: a curtain, sometimes a lamp shade or a
  plant, a frame cross and a sill.
- **A neon sign failed the light-ease gate during its flicker.** The stutter is the point. → Steps inside a named
  `flicker` event are allowed; everywhere else a light must fade.
- **Words broke the loop.** Words held to the end differ from the first frame. → In a loop the words fade in mid-film and
  out before the seam, and every window switch is paired with its return.
- **Words vanished on snow.** Light text over bright snow. → A soft dark scrim rises under the words as they fade in.
- **The shots sheet aborted inside ffmpeg** (`malloc(): corrupted top size`) when a long label (`flicker shelter-ad ·
  3.08s`) sat in a 360 px tile with `drawtext`. → Tiles default to 480 px, the label font scales with the tile, `·`
  becomes `-`.
