# LOOK — how a frame is painted, the kit, and what to turn

## The passes (lib/film.js `seek(t)`, lib/paint.js)

1. **Sky + cumulus** → `rtSky` at output size: a three-stop gradient (`top`, `mid`, `low`, bent by `bend`), then the
   cloud puffs as sphere impostors (depth written per pixel, so they intersect into one lumpy silhouette).
2. **Set** → `rtColor` at `ss`× output (supersampled): the sky blitted under, the ground, the solids, the grass and
   bush strokes. Every surface picks one of a few flat tones: `v = n·l × shadow`, the thresholds broken by noise, then
   mottle, cracks and the per-solid `vary` offset move the value before it is quantised.
3. **Info** → normals + depth of the set, for the ink.
4. **Post** → box-downsample to output size, ink where normals or depth jump (silhouettes and creases; grass strokes
   cover the ground's own edges), the grade, the still paper tooth.

The sun's shadow map is drawn once per scene (orthographic, 4096², bounds from the casting solids under 150 m and the
eyes), its lookup wobbled by noise so shadow edges look brushed.

## `LOOK` (lib/film.js) — pass `new Film({ look: {...} })` to change one piece

| key | default | what |
|---|---|---|
| `ink` | .55 | ink strength on silhouettes and creases (0 = none) |
| `inkColor` | [.38,.34,.36] | a warm dark grey-violet, never black |
| `grade` | [1.04,1.06,0] | contrast, saturation, warmth |
| `tooth` | .05 | the paper grain (fixed on the frame, never moves) |
| `ss` | 2 | supersampling of the set — keep 2 for the film (sizzle), `?ss=1` for previews |
| `shadowRes` | 4096 | the sun's shadow map |

## The kit (lib/kit.js, lib/props.js)

**Setup** — `S.sun([x,y,z])` (towards the sun; a low z rakes across steps), `S.sky({top, mid, low, bend})`,
`S.cloudLook({lit, pearl, mid, shade, haze})`, `S.wind({dir:[x,z], speed, amp, gust, flutter, sheen})`.

**Land** — `S.terrain({x:[x0,x1], z:[z0,z1], res:[nx,nz], height:(x,z)=>y, palette})`. Write the height function for
the topic: the slope the eye looks up, cuts and levels where things stand (a stair's trench, a road's bed, a lay-by).
`S.heightAt`, `S.normalAt` read it back. Keep it cheap — it is called for every grass ray (tabulate costly parts).

**Solids** — `S.box({size, at, rot, paint})`, `S.cyl({r, r2, h, at, rot, paint, seg})`, `S.extrude({shape, depth, ...})`,
`S.mesh(geo, {at, rot, paint, block, shadow})`; `S.push(at, rotY)` … `S.pop()` for a local frame;
`S.wire(a, b, {sag})` (a hanging wire, never thinner than ~0.75 px). A paint is a `PAINTS` name or your own
`{lit, mid, shade, dark, mottle, crack, scale, streak, vary, ink}` (dark → lit, sRGB). `block: false` lets grass grow
up to a flat thing's edge (roads, pads).

**Grass** — `S.grass({where, stroke, width, cover, palette, shape, lean, spread, clump, clumpScale, light, wind})`.
`where(x,z)` → 0…1 density (0 on stone and roads). `stroke` is the stroke length in px at 1080 p (46 fine … 90 bold),
`cover` how many times the ground is covered, `shape` `blade` / `fern` / `leaf`, `lean` the lift off the ground in
degrees, `clump` / `clumpScale` the light and dark patches, `light` shifts the whole field's tone. Palettes are six
tones dark (cool, shade) → light (warm, sun): `summerGrass`, `dryGrass`, `bush`, `pine`, `autumn`, `sakura`, `reed`, or
your own six hex colours. Two passes make a field: the cover, then a band of taller weeds (`blade`, steeper `lean`).

**Bushes** — `S.bush({at, r:[rx,ry,rz], palette, stroke, width, shape, droop})`: leaves over the near half of an
ellipsoid, lit by their facing.

**Cumulus** — `S.cumulus({at, w, h, d, towers, seed, haze, lumps, peak})`, in metres far away (hundreds to thousands):
`towers` columns across `w`, the tallest near `peak` (-.5 … .5 of the width), `haze` pushes a low bank towards the sky
colour. One hero mass that towers, one or two low banks; never centre the hero behind the thing.

**Props** — `steps` (a flight that follows a `profile(z)`; returns its `line(z)`), `wallAlong`, `torii`, `lantern`,
`pole` (returns the three wire points at its arm), `guardrail({pts})`, `road({pts, width, height})` (ribbon, skirt, edge
lines, centre dashes), `busStopSign`, `shelter`, `vendingMachine`. They show the level of detail: a new topic writes
its own props the same way (a few boxes and cylinders at real sizes, the right paints, a little lean or wear).

## Tuning against a reference

Put our frame and the reference side by side at the same size (`ffmpeg -i ours.png -i ref.png -filter_complex hstack`).
Then, in this order: the composition (eye height, look point, lens) → the big values (sky, ground mass, cloud) → the
grass (stroke size, palette, clump) → the light (sun direction, shadow) → the small things (ink, mottle, cracks).
Measure colours with k-means per region and match the palette to them, not to memory.

## Speed

A full-size frame is ~4 s on SwiftShader (ss 2), one core per browser — the MP4 runs one browser per worker (pages in one browser share its GPU process and would draw on one core). Previews: `--scale .5 --ss 1` (~1 s). Building a scene takes
~5–10 s (grass rays); the render script reuses one page per worker. More than ~25 000 strokes or ~20 000 puffs slows
every frame; spend them where the camera looks.
