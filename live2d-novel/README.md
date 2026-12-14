# live2d-novel

A short anime visual novel whose characters move the way Live2D models do. Varco3D's image models paint each character
as a master sprite plus one take per layer: hair, body, face, lids, mouths and expressions. `cut.py` keys, registers and
cleans those takes into rig layers. A WebGL2 rig then makes the character breathe, blink, look around, talk on threes and
turn its head, with hair and scarves on springs. The novel player stages the story in front of painted places, with
parallax, light, a dusk-to-night crossfade, typed dialogue and choices. It outputs a live page and a deterministic
1920×1080 MP4. The look is clean modern anime-game art: hard cel shading, coloured lineart and a bright palette. The cast
is always original.

```bash
# from the skill folder: fetch the example's 41 picked takes, cut them, assemble the page (~2 min)
node scripts/build.mjs examples/lanternfall
node scripts/sheet.mjs examples/lanternfall/build/cast/seren out/seren-sheet.png      # cast sheet, both ways
node scripts/check.mjs examples/lanternfall/build/page --qa examples/lanternfall/build/cast   # motion + cut: PASS
node scripts/check.mjs examples/lanternfall/build/page --q letter=read                 # the other branch
node scripts/play.mjs examples/lanternfall/build/page --pick letter=read              # click through as a reader
node scripts/render.mjs examples/lanternfall/build/page --sheet 16                     # → out/lanternfall-sheet.jpg
node scripts/render.mjs examples/lanternfall/build/page --cut                          # the timeline + time estimate
node scripts/render.mjs examples/lanternfall/build/page                                # → out/lanternfall.mp4
node scripts/serve.mjs examples/lanternfall/build/page                                 # play it live
```

Requirements: Node 18+ with Playwright's Chromium, ffmpeg, Python 3 with numpy, opencv-python (4.4+, for SIFT) and
Pillow. The build fetches takes from Varco3D's CDN (`assets.json`). No npm install is needed. Rendering in the cloud uses
software GL: the 125 s example takes 9–19 min with 3 workers.

For a new novel, start with the brief (`references/BRIEF.md`), then the Varco3D jobs (`references/PROMPTS.md`), then
`assets.json`. Build the cast, check the cast sheet and write `story.js` (`references/SCRIPT.md`). `check.mjs` must pass
on every branch before the render.

Example: `examples/lanternfall` 「The Last Ferry of Lanternfall」 (125 s). On the night the last ferry leaves a sky harbor,
its lamp keeper Seren is handed a letter sealed with her mother's mark by Kael, a courier who arrives late. One choice
(open it now, or keep it for the crossing), a dusk-to-night crossfade, then the ferry's deck under the rising lanterns.

Made in this repo after three Live2D-from-AI projects: https://github.com/pengx17/live2d-forge (MIT, the acting
director), https://github.com/haskaomni/koma-rig (MIT, part decomposition with an image model, registration, pendulum
hair) and https://github.com/Misakago/langcore-live2d-studio (AGPL-3.0, read for methods only). `references/SOURCE.md`
says what came from where. Live page: https://jungrok5.github.io/motion-skills/live2d-novel/
