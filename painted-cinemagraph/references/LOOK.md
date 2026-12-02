# The look — painting a layer

Each layer's `paint(p, k)` runs once at load (and once more, dry, to collect the lights). `p` is the brush in scene
pixels (the film's size); `k` is the kits. Everything is seeded: the same seed paints the same picture.

## The brush
| call | what it paints | key options |
|---|---|---|
| `p.rect(x, y, w, h, o)` · `p.poly(pts, o)` · `p.ellipse(cx, cy, rx, ry, o)` | a lit, stroked shape | `color`, `to` (gradient end), `grad` ('v', 'h' or `[x0,y0,x1,y1]`), `brush` (px, default 14), `dir` (deg, 0 = horizontal, 90 = vertical), `spread` (deg), `density`, `alpha` [lo, hi], `jitter` {h, s, l}, `rough` (broken edge 0–1), `lit` (0 = ignore lights) |
| `p.line(pts, o)` · `p.wire(a, b, sag, o)` | a painted line (posts, frames, branches, wires) | `width`, `color`, `alpha` |
| `p.light(id, o)` | registers a light: tints paint near it (this layer and nearer), glows and flickers per frame | `x, y, r` (glow), `color`, `a`, `kind` steady / fluo / neon / flame, `reach` (tint radius), `k` (tint 0–1), `sx, sy` (stretch the tint), `area` [x, y, w, h] (dims with the light), `pool` [x, y, rx, ry] (a live pool) |
| `p.glow` · `p.pool` · `p.shade` | static light in the air (screen) · light lying on the ground (takes its hue) · a soft shadow (multiply) | position, radii, colour, alpha |
| `p.dabs(x, y, w, h, o)` | goods on shelves, lit panels: rows of small rounded dabs | `rows`, `colors`, `size`, `shelf` |
| `p.snowcap(x0, x1, y, o)` | lumpy snow lying on a ledge, with a cool underside and a soft shadow | `h`, `over`, `drip`, `color` |
| `p.mound(x0, x1, y, h, o)` | a snowbank, a drift, a hedge line | `color`, `to`, `depth`, `lump`, `round` |
| `p.windows(x, y, w, h, o)` | a grid of windows; lit ones warm, dark ones cool; `live` of them switch during the film; big ones get a room (curtain, lamp, frame, sill) | `cols`, `rows`, `lit`, `live`, `warm`, `dark`, `frame`, `gx`, `gy`, `skip` |
| `p.reflect(x, y, w, h, c, a, o)` | a light pulled down into wet ground: soft vertical smears broken by ripple bands | `o.ground` (the ripple colour) |
| `p.haze(c, a, y0, y1, a1)` | atmosphere over what the layer holds (thicker toward the ground) | |
| `p.ledge` · `p.steam` · `p.ground` | registers for the film: a ledge snow can slide off · a rising plume · where rain rings land | |
| `p.r()`, `p.rr(a, b)`, `p.pick(list)`, `p.noise(x, y)`, `p.ctx` | seeded random, noise, the raw 2D context (signs with text) | |

## The hand (what makes it read as gouache)
- **Values first.** Block every layer as flat shapes in the right values before any detail; the frame should read with
  the strokes off. Far = lighter and bluer (`haze`), near = darker edges, the lit place = the lightest warm.
- **Strokes follow the surface.** Walls `dir: 90`, ground and snow `dir: 0`, sky a slow diagonal (`dir: -8`). Brush size
  with distance: sky 40–50, far blocks 10–12, the subject 4–8, near ground 16–22.
- **Light takes the hue.** A warm light turns the lilac snow peach, not white (`shine`). Give the lead light `k` .6–.95
  and a `reach` 2–3× the place; add a `pool` on the ground in front. Glows (`a`) stay modest: .3–.55.
- **Soft far, crisp subject.** `blur` 2–3 on far layers, ~1 on the middle, 0 on the subject, 1.5–2.5 on a near edge.
- **One accent.** One saturated object (an ad's red circle, a pink machine, an awning) in the light.
- **No outlines.** Edges are broken by `rough`; separation comes from value and light, never from a stroke around it.

## The kits (examples of the hand)
`k.sky`, `k.tower` (apartment slab, side face, windows, roof snow), `k.ground` (band with drifts and tyre tracks),
`k.pole` (crossarm, insulators, a lamp), `k.lamp`, `k.vending`, `k.kiosk` (roof ledge `<id>-roof`), `k.shelter` (ledge
`shelter-roof`, an ad light `shelter-ad`), `k.tree` ('bare' or 'pine'). Use them when the topic has that thing; colour
them for the topic. Otherwise draw your own.

## Drawing your own
The laundromat in `examples/spin-cycle` has no kit: its facade is a `p.rect` with tile lines (`p.line`), the room a lit
`p.rect` registered as a `fluo` light, the washers `p.rect` + `p.ellipse`, the neon sign text drawn on `p.ctx` with a
`neon` light over it, the awning a few `p.poly` stripes, the wet street `p.reflect` under every light. Build a new
thing the same way: block it in values, register its light, then the details, then the snow or wet on it. If you write
something reusable, keep it in your `film.js` (a function at the top); move it into `kits.js` only when a second topic
needs it.

## Grade
`grade: { vignette .38, grain .07, bloom .26, tone }` — bloom spreads the lights a little (keep .2–.35), vignette holds
the eye in the middle, grain is the paper. `?grain=0` turns grain off (the texture check uses it).
