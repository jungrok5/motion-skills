# Lessons

Problem → cause → fix, from building the starter and the example.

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
