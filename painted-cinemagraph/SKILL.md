---
name: painted-cinemagraph
description: Make a living painted illustration — one digital-gouache picture of a small lit place in weather at night (a bus stop under apartment towers in snow, a coin laundry in rain, a kiosk, a pojangmacha, a bookshop, a lighthouse), painted in code with visible brush strokes, a cool night key and one warm light that pools on the ground, then brought to life as a cinemagraph — snow, rain or petals through four depths, lights that glow and stutter, windows that switch on and off, steam, rain rings, snow that trembles and slides off a roof, a passing car's light, a slow eased camera with parallax, a held title. Give it a topic and it designs a new picture — the place, its light, the weather, the layers, what moves and when, the words — all from code (no images, models or generated video). Output is a live HTML page and an MP4 (1920×1080 or 1080×1920, optionally a seamless loop). Use for "painted cinemagraph", "living illustration", "animated illustration", "cozy night illustration", "snowy night animation", "rainy night lofi scene", "painting that moves", "움직이는 그림", "살아 있는 일러스트", "그림 같은 영상", "눈 오는 밤 일러스트 영상", "비 오는 밤 풍경 애니메이션", "시네마그래프", "이 느낌으로 만들어줘", "이 스타일로 ○○ 만들어줘", "주제만 바꿔서". Source — made from https://www.threads.com/share/BAPqVJKupq.
---

# painted-cinemagraph

One painted illustration that breathes. The picture is painted once, in code, the way a digital-gouache illustrator
paints a night: flat shapes laid in, lit by the scene's own lights (warm light takes over the cool snow in front of it),
worked over with tens of thousands of short directional two-tone strokes with broken edges, far layers softened and
hazed. Then it lives: weather falls through four depths in front of and behind the subject, the lit place glows and its
tube stutters, windows in the towers switch on and off, a vent breathes steam, rain rings on the wet street, snow on a
roof trembles and slides off in pieces that puff where they land, a car's light crosses the ground, and a slow eased
camera lets the layers part. Every frame is `seek(t)`; `render.mjs` writes the MP4.

Made from the Threads post by @jwo9500_illust — https://www.threads.com/share/BAPqVJKupq (canonical
https://www.threads.com/@jwo9500_illust/post/DgbgA3gCRYz): an illustrator who has painted since middle school, now
finding ways to keep painting as AI turns the axis of their life, shares a painting of a small lit kiosk with vending
machines in a snowstorm at the foot of apartment towers, brought to life with a video model. `references/SOURCE.md`
says what is taken (the feel: the painting's hand, palette, light and weather; a still picture that moves only where
life would) and what is not (the painting itself, its composition, any generated motion). Built and proven in this
repo on the starter 「Last Bus」 (a snowy bus stop) and `examples/spin-cycle` 「Spin Cycle」 (a coin laundry in rain).

**Fixed by the skill (the style)**
- A single illustration, frontal or near-frontal, read like a painting: digital gouache — flat lit shapes, short
  directional strokes with a bristle edge, jittered hue and value, no outlines, no vector-flat fills, soft far layers.
- The light story: a cool night key (violet-blue) and one warm lit place; light lands on the ground in front of it and
  takes the surfaces' colour toward its own (`shine`), glows bloom a little, a vignette and a fine grain hold it together.
- Depth: 3–6 painted layers with parallax; weather in four depths (far behind the subject, mid, near, out-of-focus).
- Life, calm: something moves in every second, nothing jumps. Moments are keyed with anticipation and settle.
- A slow eased camera (held, a push or a pull ≤ ×1.16), the title held at the end (or none). Silent MP4.
- Code only: no images, models, video, generated or captured motion. Bundled OFL fonts; no network.

**Designed for every topic (never reused from an example)**
- The place and what stands in its light; the hour, the weather and its weight; the layers far → near.
- The palette (the cool key, the warm light, one accent); the lights (where, what kind: steady, fluo, neon, flame).
- What lives: which windows, steam, a drum, a sign, a slide, a passing light — and when; the camera; the duration.
- New things are drawn with the brush (`p.rect`, `p.poly`, `p.line`, `p.dabs`, `p.snowcap`, `p.light` …) and moved
  with a layer's `live(c, t, x)` hook. The kits (`tower`, `kiosk`, `shelter`, `vending`, `pole` …) are examples of the
  hand, used only where they fit the topic.
- Every word: kicker, title, caption — English on screen unless the brief says otherwise
  (`references/OWNER-FEEDBACK.md`).

## What's in this folder
| path | what |
|---|---|
| `lib/paint.js` | the brush: seeded strokes, lit fills (base coat + light + strokes + broken edges), lines, wires, glow / pool / shade, dabs, snowcaps, mounds, windows (with rooms), reflections, haze; registers lights, ledges, steam, ground |
| `lib/weather.js` | snow, rain (streaks + drops on the lens), petals — four depths, closed form in t, wind with gusts, seamless loops |
| `lib/film.js` | the runtime: dry pass for lights, layers painted once, camera keys with parallax, live windows, light levels and flutters, steam, rain rings, slides, sweeps, `live` hooks, bloom / vignette / grain, words, the page contract, player |
| `lib/kits.js` | the style's hand on common things: `sky`, `tower`, `ground`, `pole`, `lamp`, `vending`, `kiosk`, `shelter`, `tree` |
| `lib/principles.js` | the animation-principles toolkit (from `principle-pass`): easing, keys, stretch |
| `lib/fonts/` | Source Serif 4, Inter, Noto Sans KR — OFL |
| `templates/` | the skeleton `film.js` (a loop; the contract, not a look) and the `BRIEF.md` form |
| `starter/` | 「Last Bus」 snow, a bus shelter, vending machines, towers, 14 s — runs as it is |
| `examples/spin-cycle/` | 「Spin Cycle」 rain, a coin laundry with tumbling drums, neon, wet street, 15 s; `BRIEF.md` with its stills review |
| `scripts/new-film.mjs` | start a project (`--title`, `--from <film>` to study one, `--refresh` re-copies the engine) |
| `scripts/render.mjs` | MP4 (workers × ffmpeg, silent), `--stills`, `--sheet`, `--shots` (start, every event, end), `--loops` |
| `scripts/check.mjs` | the gates (code only, pure, brushwork, texture, depth, key, warm light, lights read, alive, weather, parallax, no teleport, camera, eased, loop, light ease, windows, moments, slides, words, designed, brief) |
| `references/` | **BRIEF** (form + stills review) · **LOOK** (painting, light, layers, kits, drawing your own) · **LIFE** (weather, lights, windows, events, live hooks, camera, loops) · **SOURCE** · **LESSONS** |

## Project layout (what you create)
```
my-film/
  index.html     importmap: pc/ → ./lib/
  film.js        film({ title, kicker, caption, size, duration, seed, loop, camera, layers, weather, events, life, grade })
  BRIEF.md       place, hour, weather, light, layers, palette, life, moments, words, the stills review
  lib/           paint.js, weather.js, film.js, kits.js, principles.js, fonts/ (from new-film.mjs)
  out/           stills, sheets, the MP4 (not committed)
```
Run scripts from the project's parent: `node <skill>/scripts/check.mjs my-film`. To watch it live:
`(cd my-film && python3 -m http.server)` → http://localhost:8000/ (click / space pauses, ← → jump a second, `?t=8`
opens paused there, `?debug=1` shows time and camera, `?scale=.5` for a quick look).

Requirements: Node + Playwright Chromium (Canvas 2D, no GPU), ffmpeg; Python 3 only to serve the page.

## Workflow
1. **Topic → brief.** Write `BRIEF.md` from `references/BRIEF.md`: the place and why; the hour and the weather; the one
   warm light and where it lands; the layers far → near; the palette; what always moves; the moments (time, what
   happens, anticipation, settle); the camera; loop or not; kicker, title, caption.
2. **Start**: `node <skill>/scripts/new-film.mjs my-film --title "…"` (or `--from spin-cycle` to study one — then
   replace everything; a bundled film is not a template).
3. **Paint** (`references/LOOK.md`): block the layers far → near with the brush; register the lights first (`p.light`
   or a kit) — the dry pass makes them tint everything near them; draw what the topic needs that no kit has. Look at
   `render.mjs my-film --stills 1` at full size after every layer; fix values before details.
4. **Bring it to life** (`references/LIFE.md`): weather and its weight, light kinds and flickers, windows, steam, a
   slide or a sweep, `live` hooks for the topic's own moving parts, the camera.
5. **Check**: `node <skill>/scripts/check.mjs my-film` must end `all checks passed` (`--no-brief` until step 6).
6. **Look**: `render.mjs my-film --shots` (every event) and `--stills <t>` at full size; answer the stills review in
   `BRIEF.md` (10 questions); fix; repeat 5–6.
7. **Render**: `node <skill>/scripts/render.mjs my-film` → `out/my-film.mp4` (`--loops 3` writes a loop three times).
   Watch a contact sheet of the MP4 and play it once at full size.

## Rules
- **Design per topic.** A new topic gets its own place, light, weather, layers, life and words. Never re-skin the
  starter's bus stop or the example's laundromat; `check.mjs` fails words borrowed from the bundled films, a `film.js`
  that shares a third of its lines with one, and the skeleton's `Replace:` placeholders.
- **One style.** Digital gouache, a cool night key and one warm light, frontal staging, weather in depth, a calm camera,
  the title held at the end. Line art, photoreal, pixel art, a 3D fly-through or a story with cuts belongs to another
  skill (`pixel-diorama`, `cinematic-3d`, `storybook-short` …).
- **Paint, never fill.** Every surface goes through the brush (`check.mjs` → brushwork ≥ 15,000 strokes, texture < 12 %
  flat tiles). No outlines; edges are broken (`rough`), far things are soft (`blur`, `haze`).
- **Light first.** Register a place's light before painting near it; the warm light must land on the ground in front of
  it (`pool`, the light's reach) and be the brightest thing in the frame (`check.mjs` → key, warm light, lights read).
- **Alive and calm.** Every second moves a little (frame-to-frame change > .25), nothing jumps (< 9; particles wrap off
  screen; lights fade unless a named flicker or a fluorescent tube stutters; windows warm up over ≥ .2 s).
- **Moments are keyed with the principles** (`references/ANIMATION-PRINCIPLES.md`): a slide trembles ≥ .3 s before it
  goes, falls with gravity stretched along its path, breaks, and settles in a puff; a sweep eases in and out; the camera
  eases from rest to rest (or breathes in a loop). Code-only: no generated or captured motion, not even as reference.
- **A loop is seamless.** With `loop: true` every particle, sway, window and word returns by t = duration (`check.mjs`
  → loop < 1.2 between the first and last frame).
- **Readable on a phone.** Title ≥ 54 px, caption ≥ 26 at 1080, on the dark scrim, clear of the subject.
- **Code only, pure.** No images, models, video, audio files or fetches; everything a function of t and the seed (no
  `Math.random`, `Date`, timers in `film.js`); `check.mjs` renders the same frame twice from different seeks.
- **Look before you finish.** The stills review in `BRIEF.md` is answered from rendered frames.

## Contract
`index.html` with the importmap (`pc/` → the engine) and `<canvas id="film">`; `film.js` calls `film({ title, kicker,
caption, lang, key, size, fps, duration, seed, loop, bg, pad, camera, cameraSway, layers: [{ name, par, blur, paint(p, k),
live(c, t, x) }], weather: { kind, amount, size, speed, wind, gusts, color, bokeh, after }, events, life, words, grade })`
(references/LOOK.md, references/LIFE.md). The page sets `window.seek(t)`, `DURATION`, `FPS`, `SIZE`, `filmInfo()`,
`__film` (`camAt`, `lightScreen`, `lightLevel`, `winLevel`, `slideAt`, `flakes`, `layerScreen`, `texts`, `layout`,
`fontsOk`), `__ready`. Query: `?render=1` (no player), `?t=`, `?scale=`, `?debug=1`, `?grain=0`.
