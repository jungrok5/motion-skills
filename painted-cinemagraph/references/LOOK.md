# The look — the form, the hand, the light

Each layer's `paint(p, k)` runs once at load (and once more, dry, to collect the lights), cleanly; then `repaint`
re-lays it as gouache. `p` is the brush in screen pixels of the film's size; `k` is the kits. Everything is seeded.

## The form (fixed — `references/FEEDBACK.md` says why)
Measured from the source frame and kept for every topic:
| | the form | numbers |
|---|---|---|
| camera | a person in the snow: low eye, looking a little across the place | `view({ f: 1500, horizon: .56–.57, eye: 1.4–1.45 })` |
| the place | small, lit, in the lower middle, left of or near centre, turned 3/4 | 10–15 m away, yaw ±15–35°, ~35–45 % of the width |
| behind | apartment blocks close enough to leave the frame at the top: no sky | `k.block` at z 60–150, h 60–110 m; one nearer pair at z 40–60 |
| between | a dark low band (hedges, a fence, cars under snow) the light reads against | mounds with snow tops at z 24–34 |
| sides | a lamp / utility post rising out of frame; a low shut building at an edge | `k.post`, a `k.solid` box |
| ground | the snow field to the bottom edge, mid-value azure with a crust | `k.snowfield` near #93a5c9, far #8296bf |
| weather | a snowstorm, diagonal, chips in four depths | `weather: { kind: 'snow', amount: 1.1, wind: -60…-75 }` |
| key | mid-value azure, one warm place | median luminance .38–.68 (source .56); blocks ≈ #6c89ad, interior ≈ #dfac99 |
| hand | rough, crisp, opaque, broken colour | crisp ≥ 13.5 (source 15.2) |

## The camera (`lib/persp.js`)
`view` makes the camera; `box(cam, { x, z, w, d, h, y0, yaw })` places a box in metres (X right, Z away, Y up). A box's
faces (`front`, `back`, `left`, `right`, `top`, `bottom`) know whether they show (`vis`), their outward normal (`n`), and
map `(u, v)` — u left → right seen from outside, v bottom → top — to the screen: `face.at(u, v)`, `face.quad(u0, v0, u1,
v1)`, `face.world(u, v)`. `b.visible` lists the faces that show, far → near. Put windows, shelves, signs, doors, vents on
a face in its own units; they come out in perspective.

## The brush
| call | what it paints | key options |
|---|---|---|
| `p.rect` · `p.poly(pts, o)` · `p.ellipse` · `p.face(face, u0, v0, u1, v1, o)` | a lit, stroked shape | `color`, `to`, `grad`, `brush`, `dir`, `spread`, `density`, `alpha`, `jitter`, `rough`, `lit` |
| `k.solid(p, box, o)` | a box's visible faces (front, sides darker, top as snow) | `color`, `side`, `top`, `front` … |
| `p.faceWindows(face, o)` | a window grid in perspective; lit warm, dark cool, `live` ones switch | `cols`, `rows`, `lit`, `live`, `gx`, `gy`, `mu`, `mv` |
| `p.faceText(face, u0, v0, u1, v1, txt, o)` | a sign's words on a face | `color`, `glow`, `aspect` |
| `p.snowline(pts, o)` | lumpy snow lying along a screen polyline (a roof edge at an angle) | `h`, `taper`, `color` |
| `p.light(id, o)` | registers a light: tints paint near it, glows / flickers per frame, warms flakes | `x, y, r, color, a, kind, reach, k, sx, sy, area` |
| `k.spill(p, cam, face, o)` · `p.spill(A, B, out, o)` | the light at an opening landing on the snow banked below it: lit top, bright crest, translucent lip, shadowed front, a few lit lumps close by | `u0`, `u1`, `drop` (× the opening's height), `spread`, `color`, `hot`, `cool` |
| `k.rim(p, a, b, o)` | a bright line on an edge that faces the light | `width`, `color` |
| `p.line` · `p.wire` · `p.dabs` · `p.mound` · `p.glow` · `p.pool` · `p.shade` · `p.haze` · `p.blot` | posts, wires, goods, banks, air light, ground light, shadow, atmosphere, a flat mark | |
| `p.ledge` · `p.steam` · `p.ground` | registers: snow that can slide · a rising plume · where rain rings land | |

## The hand (`lib/repaint.js`)
Every layer is re-laid after it is painted: a big brush over everything, then smaller brushes only where the painting
still differs from the clean layer (edges, windows, goods). Each dab is a flat squarish blade with a ragged outline,
its own value (`vary` 24) and sometimes pushed warm or cool (`broken` .16). Brushes by depth: far `[15, 6.5]` (dabs
upright, `follow: false`, `aspect` 1.35 so windows stay soft squares), middle `[15, 6.5, 3.4]`, the place `[12, 5.5, 2.6]`,
near `[22, 10]`. Per layer: `repaint: { … }`, or `false` to keep a layer clean.
- No `blur` on layers, bloom ≤ .1, haze light (`p.haze(c, .12, …, .32)`): the source is rough and crisp, never foggy.
- Values first: block the layer so it reads before any detail. The place is the lightest warm; the band behind it is
  the darkest.

## Light on snow (how the source paints it)
The snow has height, so the light follows it and stops short (`references/FEEDBACK.md`, the second note):
- The snow is **banked against the base** of the lit place: `k.spill(p, cam, face, { u0, u1, drop: .4–.46 })` paints a
  run of drifts below the opening, `drop` × the opening's height deep. Its **top** takes the light — cream at the
  threshold, peach toward the crest, rising sides brighter; the **crest** is the brightest line; under it the light
  **glows through the lip** (soft pink-orange, the snow is translucent) and the bank's **front** goes to mauve, then the
  blue ground. Three wide steps — cream, peach-pink, mauve — blended by strokes that straddle them; never a narrow jump
  from bright to dark (`references/FEEDBACK.md`, the third note). Past the foot only a few lumps close by catch a little
  light on top. Nothing is lit far out.
- Under a lit roof the ground is the brightest snow (`k.litFloor`), running into the bank: no gap between the place and
  its light.
- The roof's underside is bright and its front edge carries a line (`k.rim`); machine and shelf edges facing the light
  get a rim; flakes passing in front of a light take its colour (automatic).
- The snow field takes almost none of the scene's light (`lit: .15`); glows (`p.light` `a`) stay .4–.55.

## The kits (examples of the hand)
`k.block` (apartment block in the camera: faces, dense window grid, darker bays, floor bands), `k.post` (pole, crossarm,
wires, optional lamp), `k.vend` (a vending machine with its panel, rim and spill), `k.shelter3` (posts, a lit back
panel, a lightbox, a bench, a roof slab with a lit underside and its ledge, the spill), `k.snowfield` (ground with
crust, drifts, tracks), `k.solid`, `k.spill`, `k.litFloor`, `k.rim`. The flat v1 kits (`sky`, `tower`, `kiosk`, `shelter`, `vending`,
`ground`, `pole`, `lamp`, `tree`) remain for layouts outside the form.

## Drawing your own
`examples/spin-cycle` builds its laundry with no shared kit: a `box` turned 32°, `k.solid` for its walls, `p.face` for
the fascia, the window, the machines, the door and the OPEN card, `p.faceText` for the neon, the vent on the left face
with `p.steam`, `p.snowline` along the roof edges, `p.ledge` for the slide, `k.spill` under the window and the door,
`k.rim` on the sill, and a `live` hook for the drums. Build a new place the same way: boxes in metres, values, the light
registered, the spill, then the details, then the snow on it. Compare a still with the source frame at the same size.

## Grade
`grade: { vignette .28, grain .05, bloom .08, tone '#2c3a66' }`. `?grain=0` turns grain off (the crisp and texture
checks use it).
