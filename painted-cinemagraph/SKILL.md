---
name: painted-cinemagraph
description: Make a living painted illustration in one fixed form — a small lit place (a bus stop, a coin laundry, a kiosk, a pojangmacha, a bookshop) seen low and at 3/4 in a snowstorm at night, apartment blocks close behind it leaving the frame, painted in code as rough digital gouache (flat hard-edged broken-colour dabs, a mid-value azure key, one warm light landing on a bank of snow with height — lit top, bright crest, a translucent lip, a shadowed front) — then brought to life as a cinemagraph: chip-shaped snow through four depths that warms as it passes the light, lights that glow and stutter, windows that switch, steam, snow that trembles and slides off a roof, a passing car's light, the topic's own moving parts, a slow eased camera with parallax, a held title. Give it a topic and it paints that topic's own place in the same form — the place, its light, the layers, what moves and when, the words — all from code (no images, models or generated video). Output is a live HTML page and an MP4 (1920×1080 or 1080×1920, optionally a seamless loop). Use for "painted cinemagraph", "living illustration", "animated illustration", "cozy night illustration", "snowy night animation", "rainy night lofi scene", "painting that moves", "움직이는 그림", "살아 있는 일러스트", "그림 같은 영상", "눈 오는 밤 일러스트 영상", "비 오는 밤 풍경 애니메이션", "시네마그래프", "이 느낌으로 만들어줘", "이 스타일로 ○○ 만들어줘", "주제만 바꿔서". Source — made from https://www.threads.com/share/BAPqVJKupq.
---

# painted-cinemagraph

One painted illustration that breathes, in the source's form. A person standing in the snow at night looks a little
across a small lit place (low eye, 3/4); apartment blocks stand close behind it and leave the frame at the top; the
snow field runs to the bottom edge. Every layer is first painted cleanly in code — in metres, through the style's camera
(`lib/persp.js`), lit by the scene's own lights — and then re-laid as rough gouache: flat, hard-edged, squarish marks,
each its own value and hue (`lib/repaint.js`). The place is lit the way a painter lights it (`references/LIGHT.md`): the
interior is the lamp (pale yellow under the ceiling, peach, pink), the canopy's face is dim so the opening blazes under
its bright lip, near walls and posts take a lilac-pink spill and rims, a thin dark line sits where things meet the snow,
and the light on the snow is laid in overlapping layers of brush strokes — a pale colour over its whole reach, a
stronger warm one on top where it is strong, cream at the base — melting into each other and into the snow, short. Then it lives: chip-shaped snow falls through four depths and warms as it passes the light, the tube stutters,
windows switch, steam rises, snow trembles and slides off the roof, a car's light crosses, a slow eased camera lets the
layers part. Every frame is `seek(t)`; `render.mjs` writes the MP4.

Made from the Threads post by @jwo9500_illust — https://www.threads.com/share/BAPqVJKupq (canonical
https://www.threads.com/@jwo9500_illust/post/DgbgA3gCRYz): an illustrator who has painted since middle school, now
finding ways to keep painting as AI turns the axis of their life, shares a painting of a small lit kiosk with vending
machines in a snowstorm at the foot of apartment blocks, brought to life with a video model. `references/SOURCE.md`
says what is taken (the form, the hand, the palette and the light, measured against the source frame) and what is not
(the painting itself, its kiosk, any generated motion). `references/FEEDBACK.md` keeps the owner's notes that made v2.
Built and proven in this repo on the starter 「Last Bus」 (a bus shelter) and `examples/spin-cycle` 「Spin Cycle」 (a
24-hour coin laundry) — the same form, two topics.

**Fixed by the skill (the style)**
- The form: low eye (~1.4 m), 3/4 view (yaw ±15–35°), the place left of or near centre in the lower middle, blocks close
  behind leaving the frame at the top (no sky), a lamp post rising out of frame, a dark low band (hedges, a fence)
  behind the place, the snow field to the bottom edge. Snow, at night.
- The hand: rough digital gouache — flat opaque hard-edged dabs, neighbours differing in value and hue, edges broken,
  no blur, no outlines, bloom ≤ .1. Measured: crisp ≥ 13.5 (the source 15.2).
- The key: a mid-value azure snowstorm (median luminance .38–.68; the source .56), one warm place.
- Light as a painter lays it (`references/LIGHT.md`): the interior is the lamp; a dim canopy with a bright lip; spill
  and rims on near surfaces; contact lines; on the snow, overlapping layers of strokes — pale over the whole reach,
  stronger warm on top, cream at the base — no gaps, no bands, short; small edge-eating halation; flakes warming as
  they pass it.
- Life, calm: something moves in every second, nothing jumps; moments keyed with anticipation and settle.
- A slow eased camera (held, a push or a pull ≤ ×1.16), the title held at the end (or none). Silent MP4.
- Code only: no images, models, video, generated or captured motion. Bundled OFL fonts; no network.

**Designed for every topic (never reused from an example)**
- The place itself — what it is, its size and turn, what shows inside, its colours, its sign — and what stands near it
  (machines, a car under snow, a bench); the blocks' arrangement and colours behind it.
- Its lights (where, what kind: steady, fluo, neon, flame) and how they fall; the accent colour.
- What lives: which windows, steam, a drum, a sign, a slide, a passing light — and when; the camera; the duration.
- New things are built as boxes in metres (`box`, `k.solid`, `p.face`, `p.faceWindows`, `p.faceText`, `p.snowline`,
  `k.spill`, `k.litFloor`, `k.rim`) and moved with a layer's `live(c, t, x)` hook. The kits (`block`, `post`, `vend`, `shelter3`,
  `snowfield` …) are examples of the hand, used only where they fit the topic.
- Every word: kicker, title, caption — English on screen unless the brief says otherwise
  (`references/OWNER-FEEDBACK.md`).

## What's in this folder
| path | what |
|---|---|
| `lib/persp.js` | the style's camera: `view` (eye, horizon, focal length) and `box` (a box in metres, its faces mapping (u, v) to the screen, visibility, normals) |
| `lib/paint.js` | the brush: seeded strokes, lit fills, lines, wires, glow / pool / shade, dabs, snowcaps, snowlines, mounds, windows, face helpers (`face`, `faceWindows`, `faceText`), `spill` (light thrown on snow) and `blot`, reflections, haze; registers lights, ledges, steam, ground |
| `lib/repaint.js` | re-lays a clean layer as rough gouache: big brush first, smaller only where it still differs; squarish hard-edged broken-colour dabs; brushes by depth |
| `lib/weather.js` | snow (painted chips, white and cool tints, turned and stretched along their path, warming in front of lights), rain, petals — four depths, closed form in t, wind with gusts, seamless loops |
| `lib/film.js` | the runtime: dry pass for lights, layers painted once, camera keys with parallax, live windows, light levels and flutters, steam, rain rings, slides, sweeps, `live` hooks, bloom / vignette / grain, words, the page contract, player |
| `lib/kits.js` | the style's hand on common things, in the camera: `solid`, `snowfield`, `block`, `post`, `vend`, `shelter3`, `spill`, `rim` (and the flat v1 kits `sky`, `tower`, `kiosk` … for other layouts) |
| `lib/principles.js` | the animation-principles toolkit (from `principle-pass`): easing, keys, stretch |
| `lib/fonts/` | Source Serif 4, Inter, Noto Sans KR — OFL |
| `templates/` | the skeleton `film.js` (a loop; the contract, not a look) and the `BRIEF.md` form |
| `starter/` | 「Last Bus」 a bus shelter with two vending machines at the foot of the blocks, 14 s — runs as it is |
| `examples/spin-cycle/` | 「Spin Cycle」 a 24-hour coin laundry (built from boxes, no shared kit), tumbling drums, neon, a steaming vent, a car going under, 15 s; `BRIEF.md` with its stills review |
| `scripts/new-film.mjs` | start a project (`--title`, `--from <film>` to study one, `--refresh` re-copies the engine) |
| `scripts/render.mjs` | MP4 (workers × ffmpeg, silent), `--stills`, `--sheet`, `--shots` (start, every event, end), `--loops` |
| `scripts/check.mjs` | the gates (code only, pure, brushwork, crisp, texture, depth, key, warm light, lights read, alive, weather, parallax, no teleport, camera, eased, loop, light ease, windows, moments, slides, words, designed, brief) |
| `references/` | **BRIEF** (form + stills review) · **LOOK** (the form, the camera, the hand, kits, drawing your own) · **LIGHT** (the painter's order for light: lamp, frame, spill, contact, layered strokes on snow, halation) · **LIFE** (weather, lights, windows, events, live hooks, camera, loops) · **SOURCE** · **FEEDBACK** · **LESSONS** |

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
3. **Paint** (`references/LOOK.md`): keep the camera (`view`), place the place as boxes in metres at 3/4, then the
   blocks behind it, the dark low band, the post, the snow field; register the lights (`p.light` or a kit) — the dry
   pass makes them tint everything near them; throw each opening's light onto the snow (`k.spill`), rim what faces it.
   Put a still beside the source frame at the same size after every layer (`render.mjs my-film --stills 1`): form,
   values, roughness, light.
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
- **One form.** The low 3/4 camera, blocks leaving the frame, a snowstorm at night, rough gouache, one warm light thrown
  onto the snow, a calm camera, the title held at the end. A frontal stage with a sky band is v1's mistake
  (`references/FEEDBACK.md`). Line art, photoreal, pixel art, a 3D fly-through or a story with cuts belongs to another
  skill (`pixel-diorama`, `cinematic-3d`, `storybook-short` …).
- **Rough, never hazy.** Every layer is repainted as hard-edged broken-colour dabs (`repaint`, on by default); no layer
  `blur`, bloom ≤ .1, haze light. `check.mjs` → crisp ≥ 13.5 (the source 15.2), brushwork, texture < 12 % flat tiles.
- **Light on snow is laid in overlapping strokes.** Below the opening (`k.spill`): a pale colour over the light's whole
  reach, a stronger warm colour on top where it is strong, cream at the base, each layer fading into the next and the
  last into the snow — never a soft round pool, never computed flat planes, never a gap or a band between layers; it
  stays short. The lamp takes no scene light (`lit: 0`). It is the brightest warm thing in a mid-value azure frame
  (`check.mjs` → key .38–.68, warm light, lights read).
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
