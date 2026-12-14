---
name: anime-scenery-render
description: Build a place as a 3D scene in code and render it as a hand-painted anime background that moves — the "hand-drawn anime rendering" look of summer scenery in Japanese animation. Every surface is painted in a few flat tones split by the sun and cast shadows (noise-broken edges, worn mottle, hairline cracks, a little tone variety per stone); the ground is covered in thousands of painted grass strokes laid along the slope, each one flat colour, bending in travelling gusts of wind; the sky is a deep blue gradient with a towering cel-painted cumulus (cream lit masses, pale cool crescents under every bump, a crisp cauliflower silhouette); a soft warm ink on the edges and a still paper tooth over it. Outputs a 1920×1080 24 fps silent MP4 of one held, low, almost still shot (a slow push of centimetres) where only the wind moves, plus stills and a live page. three.js with its own painted shaders, a kit (terrain, stone stairs that follow a slope, walls, torii, stone lanterns, poles and sagging wires, roads with markings, guardrails, bus-stop sign, shelter, vending machine, bushes, cumulus), code only, no network, no GPU. Give it a topic and it designs the place, the light, the wind and the shot. Never shows the grey clay model. Use for anime-background scenery clips, "hand-painted anime render" of a 3D scene, summer countryside / shrine / hill road / seaside backgrounds with wind in the grass, or to remake this reference look on a new topic ("손그림 애니메이션 스타일로", "애니 배경 렌더", "애니 풍경 영상", "이 느낌으로 ○○ 만들어줘", "주제만 바꿔서", "여름 애니 배경", "바람에 흔들리는 풀", "手描きアニメ風レンダリング", "anime background render", "hand-painted anime scenery"). Source — made from https://x.com/sotoumisorato/status/2132025146982772840?a=W7DvDlVAmIjINuARnOU&s=19
---

# anime-scenery-render

A place, built once in 3D in code, rendered as a hand-painted anime background that breathes. The renderer paints
every solid in four flat tones (lit, mid, shade, dark) chosen by the sun and a shadow map, with the edges between them
broken by noise the way a brush leaves them, worn mottle and hairline cracks on stone and concrete; it covers the
ground in painted grass strokes — rooted by rays from the camera so they are even on screen, laid down the slope,
sized in screen pixels, each one a single flat palette tone — and moves them with travelling gusts; it paints the sky
as a deep blue gradient and the cumulus as cel shapes (sphere impostors grown into cauliflower, toned by the whole
cloud's light, a pale crescent under every bump). A soft warm ink finds the silhouettes and creases, and a still paper
tooth sits over the frame. The film is one held shot, low, the camera a person standing still: only the wind moves.
Every frame is `seek(t)`: the page plays live and renders to MP4.

Made in this repo after an X post by そとうみ (@sotoumisorato) —
https://x.com/sotoumisorato/status/2132025146982772840?a=W7DvDlVAmIjINuARnOU&s=19 (10.4 s: a stone stair up a grass
hill to a vermilion torii under a towering cumulus, grey clay on the left, the "hand-drawn anime rendering" on the right,
wind moving the grass). This skill takes the *painted half's look and form* — not the artist's scene, model or the
clay/painted split (references/SOURCE.md). Starter: `templates/` 「石段の夏」 (10 s: a stone stair up a hill to a torii).
Worked example on a topic the starter does not cover: `examples/busstop` 「坂の上のバス停」 (10 s: a country road
climbing a hill to a bus stop on the crest, poles and wires, a guardrail, a cumulus tower).
Live: https://jungrok5.github.io/motion-skills/anime-scenery-render/

**Fixed by the style** (every piece): 1920×1080, 24 fps, silent; one held shot per beat (6–15 s), low eye, the camera
almost still (a push of ≤ 50 cm, check.mjs ≤ .05 m and ≤ .35° a frame); the look (`LOOK` and the shaders in
`lib/paint.js`) — four flat tones per surface from sun × shadow, noise-broken tone edges, mottle and cracks, grass as
flat painted strokes with gusts, a deep blue sky, cel cumulus, soft warm ink, still paper tooth; only the wind moves;
no clay, no characters, no text in the frame.
**Designed per topic** (never reused): the place and the 4–8 things that make it that place; the land's shape (a height
function written for it); the props the topic needs (new ones as small functions from `box` / `cyl` / `extrude`); the
paints and grass palettes; the sun's direction, the sky's colours, the cloud masses and where they stand; the wind's
direction and strength; the camera — where the eye stands, where it looks, the lens, the push.

## What's in this folder
| path | what |
|---|---|
| `lib/kit.js` | `Stage`: `sun` `sky` `cloudLook` `wind` `paint` `palette`, frames (`push` `pop`), solids (`mesh` `box` `cyl` `extrude` `wire`), `terrain` / `heightAt` / `normalAt`, `grass` and `bush` (painted strokes), `cumulus`; `PAINTS` and `PALETTES` |
| `lib/props.js` | the prop kit: `steps` (a stone flight that follows a profile), `wallAlong`, `torii`, `lantern`, `pole` (returns the wire points), `guardrail`, `road` (with edge lines and dashes), `busStopSign`, `shelter`, `vendingMachine` — examples of the level of detail |
| `lib/paint.js` | the shaders: painted solids, the ground, grass strokes with wind, cumulus impostors, sky, info (normals + depth), post (ink, grade, tooth) |
| `lib/film.js` | `Film` + `LOOK`: builds the scenes, prepares the batches and the shadow map, `seek(t)`, the live player, the contract |
| `lib/core.js` | seeded random, hash, noise, fbm, easing, keyed cameras, colours |
| `lib/vendor/` | three.js r170 (MIT) |
| `templates/` | 「石段の夏」 starter: `index.html`, `scenes.js`, `BRIEF.md` — what `new-piece.mjs` copies |
| `examples/busstop/` | 「坂の上のバス停」: the same files, a different place designed from its brief |
| `scripts/new-piece.mjs` | start a piece (starter, or `--from busstop`) |
| `scripts/render.mjs` | `--stills`, `--sheet`, `--run` (consecutive frames), the MP4 (workers × ffmpeg) |
| `scripts/check.mjs` | contract, scene build, camera speed, determinism, wind, flicker, sizzle, flat paint, sky |
| `references/` | **SOURCE** (the post, measured) · **BRIEF** (template + still rubric) · **LOOK** (passes, constants, the kit, how to tune) · **FILM-QA** (the frame audit) · **LESSONS** |

## Project layout (what you create)
```
my-place/
  BRIEF.md     topic → place, things, land, light, sky, wind, shot, review log
  scenes.js    export const scenes = { id: { name, seed, build(S) { … } } } — the place, in code
  piece.html   new Film({ scenes, shots, look? }).start()
  lib/         copy of the skill's lib/ (new-piece.mjs); the page imports it through an import map ("asr/", "three")
  out/         stills, sheets, piece.mp4 (not committed)
```
Run scripts from the project root: `node <skill>/scripts/render.mjs piece.html --stills 5 --scale .5`. Pages are ES
modules: watch them through a local server (`python3 -m http.server`); the scripts pass Chromium the flags it needs
(file access, SwiftShader WebGL).

Requirements: Node + Playwright Chromium, ffmpeg. No network, no npm install, no GPU. A scene builds in ~10 s; a
full-size frame takes ~4 s on SwiftShader on one core; the MP4 runs one browser per worker, so a 10 s film renders in
~4 min on 4 cores.

## Workflow
1. **Topic → brief.** Write `BRIEF.md` from references/BRIEF.md before any code: the ONE LINE; the place and the 4–8
   things that make it that place (real sizes); the land's shape in words and numbers; the time of day and the sun;
   the sky and the cloud masses; the wind; the shot (where the eye stands, what it looks up or along at, what the
   frame's big shapes are — ground mass, the thing, the cloud, the blue). If the user brings a reference, pull stills
   (`ffmpeg -i ref.mp4 -vf fps=2,scale=480:-1,tile=4x3 sheet.jpg`), measure its colours and note the composition; then
   design your own place.
2. **Start**: `node <skill>/scripts/new-piece.mjs my-place` (or `--from busstop`). Replace the stair — it is an
   example of the style, not a template.
3. **Build the place** in `scenes.js` (references/LOOK.md → "The kit"): the land first (a height function: the slope
   the eye looks up, cuts and levels for what stands on it), then the thing the place is about, then the props that
   say where it is, then grass (`where` keeps it off stone and roads), bushes, the sun, sky, cumulus and wind. New
   props are small functions from primitives at real sizes; new paints are four tones from dark to lit.
4. **Camera** in `piece.html`: one shot, `cam` keys at eye height (1.3–1.6 m), the look point on the thing, a lens of
   35–55°, a push of a few tens of centimetres with `ease: 'inOut'`.
5. **Review stills**: `render.mjs piece.html --stills 5 --scale .5 --ss 1` while building; then full size
   (`--stills 2,5,8`) and score the rubric in references/BRIEF.md at film size. Log what fails in BRIEF.md, fix the
   land, the paint, the light or the camera, render again.
6. **Check**: `node <skill>/scripts/check.mjs piece.html` must end with `all checks passed`. Read the warnings too.
7. **Render**: `render.mjs piece.html` → `out/piece.mp4`. Then the frame audit (references/FILM-QA.md): a contact sheet
   (`--sheet 12`), consecutive frames at full size (`--run 5 6`), and stills pulled from the MP4.

## Rules
- **Design per topic.** The stair and the bus stop are examples, not menus. A new topic gets its own place, land,
  props, paints, light, clouds, wind and camera; never re-dress another piece's scene as a different place.
- **One style.** Every piece keeps the same look (`LOOK`, `lib/paint.js`) and the same film grammar (held low shot,
  only the wind moves). Paint, not shading: four flat tones per surface; no smooth gradients except the sky; no photo
  textures, no image filters standing in for the hand, no bloom, no lens flares, no depth of field.
- **No clay.** The grey model is never shown — no split, no wipe, no reveal. The painted frame is the product.
- **It is that place.** The place carries the 4–8 things the brief names at real sizes; the frame has the style's big
  shapes: a ground mass painted in strokes, the thing, a cloud mass, a deep blue.
- **The grass is painted.** Strokes are sized on screen (`stroke` px), laid along the slope, one flat tone each from
  the palette; clumps of light and dark, not salt-and-pepper. check.mjs fails a scene under 2000 strokes and a frame
  under 22 % flat paint.
- **Only the wind moves.** (The clouds may drift a few pixels over a shot.) Gusts travel across the grass and bushes (check.mjs fails a frame that changes by < .8
  levels in a second); clouds, stone and the camera hold (≤ .05 m and ≤ .35° a frame). No sizzle: ≤ 0.4 % of pixels
  flip and flip back between frames — render with `ss` 2.
- **Code only.** Everything is built in code: no outside models, no textures, no generated images or video. A
  reference clip stays in scratch, never in the repo.
- **Pure function of t.** No `Math.random`, `Date` or state between frames; seeded randomness only. check.mjs proves
  determinism.
- **No characters, no text.** People, animals and lettering in the frame are not part of this look (a sign's plate is
  a colour, not words).

## Contract every film page fulfils
`window.seek(t)`, `window.DURATION`, `window.FPS` (24), `window.SIZE = {W: 1920, H: 1080}`, `window.filmInfo()`
(duration, size, shots, scenes with stroke / solid / puff / palette counts), `window.viewAt(t)` (scene, pos, look,
fov), `window.film`, `window.__ready = true` — set by `Film.start()` once the scenes are built and the shadow maps
drawn. `?render=1` = fixed canvas, no live loop; `?t=5` = one frozen frame; `?scale=.5` = preview size; `?ss=1` = no
supersampling; `?debug=1` = build times in the console. The live page fits the window and loops: click / space pauses,
← → jump 2 s.
