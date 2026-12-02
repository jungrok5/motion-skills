# painted-cinemagraph

A living painted illustration: one digital-gouache picture of a small lit place in weather at night — painted in code
with visible brush strokes, a cool key and one warm light pooling on the ground — brought to life as a cinemagraph.
Snow, rain or petals fall through four depths, lights glow and stutter, windows switch on and off, steam rises, snow
slides off a roof, a car's light crosses the street, the camera eases in. Give it a topic and it designs the place, the
light, the weather, the life and the words, then renders a 1920×1080 (or 1080×1920) MP4, optionally a seamless loop.

```bash
node painted-cinemagraph/scripts/check.mjs painted-cinemagraph/starter                 # gates → "all checks passed"
node painted-cinemagraph/scripts/render.mjs painted-cinemagraph/starter --shots        # out/starter-shots.jpg
node painted-cinemagraph/scripts/render.mjs painted-cinemagraph/examples/spin-cycle    # out/spin-cycle.mp4 (15 s)
node painted-cinemagraph/scripts/new-film.mjs my-film --title "First Snow"             # a new project (fill BRIEF.md first)
```

Requirements: Node + Playwright Chromium, ffmpeg (Python 3 only to serve a page: `python3 -m http.server`).

Made from the Threads post by @jwo9500_illust — https://www.threads.com/share/BAPqVJKupq (a painted snowy-night kiosk
brought to life; see `references/SOURCE.md`). Samples: https://jungrok5.github.io/motion-skills/painted-cinemagraph/
