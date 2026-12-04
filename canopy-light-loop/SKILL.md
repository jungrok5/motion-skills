---
name: canopy-light-loop
description: Make a seamless looping film of walking through a wood while looking up into a low sun — trees grown in code (trunk, limbs, shoots, leaf cards and bark all procedural, no model files), the haze between the trunks cut into god rays by the crowns (a deep-opacity sun map and a ray-marched haze), backlit leaves glowing, dust or pollen or snow drifting in the light, and one bird built of feathers flying slowly on ahead of us through the beams with keyed, weighty wingbeats, glides and banks. The eye walks one repeating stretch of wood a loop, so the last frame leads into the first. Give it a topic — a wood, an hour, a season, a bird — and it designs the species (growth numbers, leaf shape, bark), the light, the haze, the bird (span, wing outline, tail, stroke) and its flight, all from code (no images, models, scans or generated motion). Output is a live WebGL page (three.js) and an MP4 (1080×1920 portrait by default, 1920×1080 or square), checked by gates for the light, the loop, the bird's joints, timing and clearance. Use for "god rays forest", "procedural forest", "forest loop", "sunbeams through trees", "bird flying through forest light", "looping nature video", "volumetric light forest", "숲 빛내림 영상", "숲속 햇살 루프", "절차적 숲", "새가 숲 사이로 나는 영상", "빛기둥 숲", "이 스타일로 ○○ 숲 만들어줘", "주제만 바꿔서". Source — made from https://github.com/akella/codevember-2026/tree/main/24-nest (live https://akella.github.io/codevember-2026/24/), shared at https://x.com/akella/status/2128476776074768684?a=iR4WrHcFZSmXi4Iz25I&s=19.
---

# canopy-light-loop

A walk through a wood with your head tipped back into the light. The wood is grown at load from numbers: a trunk to a
fork, limbs rising in a spiral and arching out, alternate side shoots lying flatter at each order, leaf cards clustered at
the ends with a painted spray of leaves on a twig, bark painted to tile; crowns keep a channel of light between them
(crown shyness). The light is drawn the way a game draws it: the wood is seen once from the sun into a deep opacity
map (the optical depth above each place, in eight height slices, folded into one stretch of lane), every surface and
every step of a ray march through the haze reads it, so the crowns cut the haze into beams. Backlit leaves glow,
leaves turned edge-on flash, motes drift where the sun reaches them. Ahead of us one bird flies through the beams: its
wing is designed as an outline seen from below, bent as one surface at four knots with the hand trailing the arm, beating
in stretches of whole beats that ease out of and back into glides, banking into the turns of its weave, its flight
feathers letting the sun through. The eye walks one stretch a loop and every motion runs whole cycles of the loop, so it
closes exactly. Every frame is `seek(t)`; `render.mjs` writes the MP4.

Made from Akella's Codevember 2026 day 24, "Nest" — repository https://github.com/akella/codevember-2026/tree/main/24-nest,
live https://akella.github.io/codevember-2026/24/, shared at
https://x.com/akella/status/2128476776074768684?a=iR4WrHcFZSmXi4Iz25I&s=19 ("Procedural forest, 362Kb download size, 5
million triangles on screen. Also autumn and winter versions."). Its page "Under the beeches" walks a lane through a
beech wood grown in code at load, looking up into the sun through shafts, with a bird of prey flying ahead.
`references/SOURCE.md` says what is taken (the methods and the shot) and what is not (its code, its beeches, its
eagle, its WebGPU). Built and proven here on the starter 「Birch Lane」 (a spring birch wood, a grey heron) and
`examples/pine-dusk` 「Ember Pines」 (an old pine wood at dusk, an eagle-owl).

**Fixed by the skill (the style)**
- The shot: walking a lane, looking up (25–45°) into a low sun that stays in or at the edge of the frame; portrait first.
- The light: a sun map of the whole stretch (deep opacity), surfaces and haze lit through it; beams cut by crowns, deep
  shadow where the sun does not reach, backlit leaves, motes in the light, bloom, a filmic tone map and a two-tone grade.
- The wood: grown, not modelled — species are numbers and painters; tiers (tall, middle, saplings); crowns shy of each
  other; a clear lane; nothing pops (far copies dissolve in, near leaves dissolve out).
- One bird, built of feathers in code and flown with the principles: weight sets the beat, whole beats in stretches,
  glides that breathe, anticipation, follow-through, bank into turns, the head held steady.
- An exact loop: the eye walks one stretch; wind, flutter, mist, motes, the bird and the eye run whole cycles.
- Code only: no images, models, scans, video or generated / captured motion. three.js and two OFL fonts bundled.

**Designed for every topic (never reused from an example)**
- The wood: which species (one or two), their growth numbers (form, bole, limbs, rise, arch, shoots, droop, plates,
  holes, shyness), their leaf (built-in shape or your own `draw(ctx, length, width, R)`), bark kind and colours.
- The hour and the season: the sun (elevation, azimuth, colour), the sky, the haze (density, height, patchiness, tint),
  ambient, translucency, the grade; motes (dust, pollen, seeds, snow); a fixed season or a keyed year.
- The bird: which bird and why it belongs here; span, wing outline, body, tail, legs, colours; its stroke, beats and
  glides from its mass; its path (how far, how high, the weave, the bank).
- The words, if any (kicker, title, caption), and when they show — gone before the seam. English on screen unless the
  brief says otherwise (`references/OWNER-FEEDBACK.md`).

## What's in this folder
| path | what |
|---|---|
| `lib/canopy.js` | the runtime: sun map, scene (sky, floor, bark, leaf cards, bird, motes), half-size shaft march, depth-aware composite, bloom, tone map and grade, words, the page contract, player, `?sheet=side\|top`, `?cast=1`, `?only=shafts` |
| `lib/grow.js` | trees grown from species numbers (`growTree`), the stretch laid out and shy (`buildWood`), packed for the GPU (`packTrees`); pure |
| `lib/paint.js` | the pictures, drawn at load: leaf atlas (values + masks, recoloured by season), bark kinds, forest floor, feather |
| `lib/flier.js` | the bird: outline-fitted primaries, the arm as one surface, coverts, tail, body; four knots, stroke / glide / bank; path |
| `lib/principles.js` | the animation-principles toolkit (from `principle-pass`) |
| `lib/fonts/` | Source Serif 4, Inter — OFL |
| `vendor/` | three.js r170 (MIT) |
| `templates/` | the skeleton `film.js` (the contract, not a look) and the `BRIEF.md` form |
| `starter/` | 「Birch Lane」 spring morning, silver birches, a grey heron, 18 s — runs as it is |
| `examples/pine-dusk/` | 「Ember Pines」 dusk, Scots pines, an eagle-owl, 20 s, a title at the end; `BRIEF.md` with its stills review |
| `scripts/new-film.mjs` | start a project (`--title`, `--from <film>` to study one, `--refresh` re-copies the engine) |
| `scripts/render.mjs` | MP4 (workers × ffmpeg, silent), `--stills`, `--sheet`, `--seam`, `--cast` (the bird), `--wood` (the stretch from the side and above) |
| `scripts/check.mjs` | the gates (code only, pure, designed, brief, contract, wood, budget, sun, shafts, range, alive, no pops, loop, bird seen, clearance, joints, no snaps, no teleport, timing, follow-through, anticipation, glide lives, words, seasons) |
| `references/` | **BRIEF** (form + stills review) · **LOOK** (growing species, leaves, bark, the light, the haze, the grade) · **FLIGHT** (the bird: outline, stroke, beats, path, cast sheet) · **SOURCE** · **LESSONS** |

## Project layout (what you create)
```
my-film/
  index.html     importmap: three → ./lib/three.module.min.js, cl/ → ./lib/
  film.js        canopy({ title, size, duration, seed, stretch, lane, gaps, species, stands, sun, sky, haze, light, floor,
                          season, wind, motes, flier, camera, grade, words })
  BRIEF.md       topic, wood, light, bird, motion, loop, words, the stills review
  lib/           canopy.js, grow.js, paint.js, flier.js, principles.js, fonts/, three.module.min.js (from new-film.mjs)
  out/           stills, sheets, the MP4 (not committed)
```
Run scripts from the project's parent: `node <skill>/scripts/check.mjs my-film`. To watch it live:
`(cd my-film && python3 -m http.server)` → http://localhost:8000/ (click / space pauses, ← → jump a second, `?t=8`
opens there, `?debug=1` shows time and triangles, `?scale=.5` for a quick look, `?season=1.4` to try a season,
`?sheet=side` / `?sheet=top` the stretch drawn flat, `?cast=1` the bird's cast sheet, `?only=shafts` the haze's light alone).

Requirements: Node + Playwright Chromium (WebGL 2 — headless runs on SwiftShader: about 5 s a 1080×1920 frame on four cores, so a 20 s film takes some 50 minutes; `--scale .5` for drafts), ffmpeg;
Python 3 only to serve the page.

## Workflow
1. **Topic → brief.** Write `BRIEF.md` from `references/BRIEF.md`: the wood and why; the species and what makes each read
   as itself from below; the hour, the sun, the haze, the season; the bird, its build and mass; the flight, its stretches
   of beats and glides; the eye; the loop; the words.
2. **Start**: `node <skill>/scripts/new-film.mjs my-film --title "…"` (or `--from pine-dusk` to study one — then replace
   everything; a bundled film is not a template).
3. **Grow the wood** (`references/LOOK.md`): set each species' numbers, its leaf and bark; lay out the stands. Look at
   `render.mjs my-film --wood` (side and top) after each change: crowns of the species' shape, light gaps between them,
   a clear lane, saplings low. Draw a leaf of your own when no built-in shape is the species'.
4. **Light it** (`references/LOOK.md`): sun, sky, haze, ambient, translucency, grade. `render.mjs --stills 3,9` and
   `?only=shafts`: beams, not a glow; the wood dark where the sun does not reach.
5. **Build and fly the bird** (`references/FLIGHT.md`): span, outline, body, tail, colours; the stroke from its mass;
   the stretches of beats and the glides; the path. `render.mjs --cast` (4 views × 3 poses, both sides) — judge it
   before the film.
6. **Check**: `node <skill>/scripts/check.mjs my-film` must end `all checks passed` (`--no-brief` until step 7,
   `--quick` while iterating).
7. **Look**: `render.mjs my-film --sheet 12`, `--seam`, `--cast`, `--wood`; answer the stills review in `BRIEF.md`
   (10 questions); fix; repeat 6–7.
8. **Render**: `node <skill>/scripts/render.mjs my-film` → `out/my-film.mp4` (`--loops 3` writes the loop three times).
   Watch a contact sheet of the MP4 and play it once at full size.

## Rules
- **Design per topic.** A new topic gets its own species, light, bird and flight. Never re-skin the starter's birches
  and heron or the example's pines and owl; `check.mjs` fails a `film.js` that shares a third of its lines with a bundled
  film, a borrowed title and the skeleton's `Replace:` placeholders.
- **One style.** The shot looks up into a low sun while walking a lane; the light comes through a sun map and a haze
  march; one bird ahead. A drone flight over a forest, a static wallpaper, a cartoon or a story with cuts belongs to
  another skill (`living-realm`, `scanned-realm`, `cinematic-3d` …).
- **Grow, never import.** Every tree comes from `growTree` and the species' numbers; every picture from `paint.js` or the
  species' own painter. No models, scans, images or textures from files (`check.mjs` → code only, no media, no network).
- **Into the light.** The sun stays in or at the edge of the frame; the haze shows beams (`check.mjs` → sun, shafts
  > .3 contrast), the wood keeps deep shadow and the air bright light (range: p05 < .2, p99 > .8).
- **Nothing pops, nothing passes through.** Far copies dissolve in leaf by leaf, leaves near the lens dissolve out, motes
  fade at their box's edges; nothing grows inside the bird's corridor (`check.mjs` → no pops, clearance > .12 m).
- **The bird moves with weight** (`references/MOTION-QUALITY.md`, `references/ANIMATION-PRINCIPLES.md`, FLIGHT.md):
  beats slow for a big span (≤ 3.4 / √span a second), whole beats in stretches eased out of and into glides, the
  downstroke the longer stroke, the wings lifted before the first downstroke, the hand trailing the arm, glides that
  breathe, a bank from the turn's sideways pull that never flips, the head held steady against the body's bob, joints in
  their ranges (`check.mjs` → timing, anticipation, follow-through, glide lives, joints, no snaps, no teleport). Code
  only: no generated or captured motion, not even as reference.
- **The cast sheet before the film.** `render.mjs --cast` draws the bird from below, both sides and above, gliding, at the
  bottom of the downstroke and in the upstroke. "Is this the bird of the brief, and is its wing one shape?" is answered
  there.
- **A loop is exact.** The stretch is walked once; every cycle is whole (`check.mjs` → loop, envelope, seasons, words loop).
- **Readable on a phone.** Words, if any: title ≥ 54 px, the rest ≥ 24 px at 1080, faded out before the seam.
- **Pure.** No `Math.random`, `Date` or timers in `film.js`; `check.mjs` renders the same frame twice from different seeks.
- **Look before you finish.** The stills review in `BRIEF.md` is answered from rendered frames.

## Contract
`index.html` with the importmap (`three`, `cl/` → the engine) and `film.js` calling `canopy({ … })` (references/LOOK.md,
references/FLIGHT.md). The page sets `window.seek(t)`, `DURATION`, `FPS`, `SIZE`, `filmInfo()`, `__ready`, and
`__canopy` (`eyeAt`, `birdAt`, `pose`, `sunScreen`, `clearance`, `measure`, `seasonAt`, `texts`, `fontsOk`, `cfg`).
Query: `?render=1` (no player), `?t=`, `?scale=`, `?ss=` (supersampling), `?debug=1`, `?season=`, `?sheet=side|top`,
`?cast=1`, `?only=shafts`.
