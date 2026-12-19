# The kit — lib/

All drawing is Canvas 2D in virtual px on a 1920 × 1080 page; `?scale` multiplies the output. A frame is a pure
function of `t`.

## lib/rune/ (Inkloop Rune, MIT — `lib/rune/LICENSE`, unchanged)
- `paper.js` — `createPaper(ctx, tint)` → `{ draw(w, h), weather(w, h) }`: the baked paper tile, tinted, and the tooth
  laid over everything at the end.
- `pigment.js` — `INK`, `IVORY`, the 41 pencil recipes, `pigments(ctx, extra)`.
- `random.js` — `hash`, `seeded(seed)` → `roll(low, high)`. `surface.js` — an offscreen 2D context.

## lib/quill.js — the pen that inks (adapted from Rune's `pen.js`)
`createQuill(ctx, pigments, { base })` → `q`:

| method | what |
|---|---|
| `q.seed(id)` | reset the grain (do it at the start of every part: stable ink) |
| `q.shape(path, fill, edge, width, rough, opacity)` | Rune's broken path: `[x, y, x, y, [cx, cy, x, y], [c1x, c1y, c2x, c2y, x, y], …]`; `null` for no fill / edge |
| `q.line(path, color, width, opacity, rough)` · `q.oval(x, y, rx, ry, fill, edge, width, rough)` · `q.dot(x, y, rx, ry, color)` · `q.band(x, y, u, v, width, fill, edge)` · `q.hatch(x, y, count, length, spacing, lean, color, opacity, width)` | as in Rune |
| `q.at(x, y, angle, draw, sx, sy)` | a transform around `draw()`; `sx = -1` mirrors |
| `q.text(str, x, y, { font, color, align })` | words that ink left to right (the nib rides the front) |
| `q.glyph(ch, x, y, { font, fill, edge, width })` | a big letter: outline wiped on, then gold, then one light stroke |
| `q.mark(name, x, y)` | a named point through the current transform — what the meter reads |
| `q.ink(id, u, draw, { lines, fills } \| { one: true })` | draw a layer at progress `u`: shapes ink in drawing order, each taking time in proportion to its length on the page; edges on the `lines` part of the window, pigment wiped in along the pencil's diagonal on the `fills` part; `one: true` = each shape's edge then its fill (written lines) |

**Inking needs the same shapes in the same order on every frame.** A hidden thing is drawn at zero size or zero
opacity, never skipped (the heron's eyelid, the owl's lid line).

## lib/folio.js — what a folio is made of
`frame` · `vine(q, points, { flowers: ['rose' | 'iris' | 'bell' | 'daisy'], leafFill, … })` · `leaf` · `rose` · `iris` ·
`bell` · `daisy` · `spark` · `initial(q, { x, y, size, letter, ring, ground, gold })` · `rubric` · `subtitle` ·
`ruling` · `lines(q, list, x, y, { size, lead, width, marks })` (¶ marks, gold line fillers) · `arch(q, { x, y, w, h,
kind: 'pointed' | 'round' })` · `disk(q, x, y, r, { fill })` · `hills` · `spire` · `slabs` · `water(q, x0, x1, y, yb,
{ glow })` · `reed` · `cattail` · `star(q, x, y, size, fill, t, phase)` (breathes) · `ripple(q, x, y, k)` ·
`burst(q, x, y, angle, k)` (tapered ink marks thrown by an impact; `k` = time since the impact / its life) · `nib` ·
`FONT` (Source Serif 4, OFL, bundled) · `FAR` (the brown of far things).

Something the kit lacks is drawn in the piece with `q` (the heron's marginal feather, the owl's branch and acorn).

## lib/film.js — the engine and the page
- `new Folio({ title, alt, duration, fps, paper, pigments, textBox, layers, actor })`.
- A **layer**: `{ id, ink: [t0, t1] | null, draw(q, t, folio), still?, nib?, lines?, fills?, one? }`. Layers draw in
  list order. `still: true` caches a layer once inked (it must not use `t`). `nib: true` shows the quill on its front.
  `ink: null` = always fully drawn (event marks).
- `actorLayer(actor, [t0, t1])` — the creature as a layer. The **actor**: `{ place: { x, y, s }, pose(t), draw(q, pose,
  t), lim, length, root, points, planted, beats, rest, chains, impacts, cast, castScale }` (see the heron).
- `marksAt(folio, t)` — the creature's marks at `t` (e.g. where the bill met the water, for the splash).
- `mount(folio)` — the page: `READY`, `DURATION`, `FPS`, `seek(t)`, `showCast(i)`, `__folio.report() / tipAt(t) /
  extents()`, `__principles.track()`; `?render=1`, `?scale=`, `?t=`, `?still`, `?cast=<i>`; live it plays, holds 2.5 s
  and loops; Space pauses, R restarts; reduced motion shows the finished folio.

## lib/principles.js
A copy of `principle-pass/lib/principles.js`: `keys`, `E`, `breath`, `dynamics`, `blinks`, `audit` (the meter).
