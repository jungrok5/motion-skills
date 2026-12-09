# flash-step-arena

A one-touch flash-step action game for the browser, made entirely in code: tap to blink-cut through everything on a
line, hold to form seals and release an elemental jutsu, fill the gauge for an ultimate where the hero's echoes take
their marks and one sheathe fells them all. A lit, wet stone arena at night; fire, chakra and smoke in a WebGL2 fluid
that bodies push aside; reflections, impact frames, bloom; a rigged hero with trailing cloth and planted feet;
string-puppet foes that telegraph before they strike; waves, a bot, synthesised sound. Give it a topic and it designs
the hero, the three powers, the foes, the waves and the arena. A live page (phones included) and a 1920×1080 MP4.

```bash
# from this folder
python3 -m http.server 8000      # http://localhost:8000/examples/shun/  (play) · /examples/cast/?design=../shun/design.js
node scripts/check.mjs examples/shun/index.html --cast "examples/cast/index.html?design=../shun/design.js"
node scripts/render.mjs examples/shun/index.html --sheet 12 --w 1280 --h 720      # out/shun-sheet.jpg
node scripts/render.mjs examples/shun/index.html                                    # out/shun.mp4 (60 s, sound)

# a new game
node scripts/new-game.mjs ~/my-game        # the template: 「雷 · RAI」, a lightning ronin
```

Requirements: Node + Playwright Chromium, ffmpeg. No npm install, no network.

Made from https://x.com/r4nM4_64/status/2121168371509322107?a=Y3g-aKj_4LARu2_WHnY&s=19 (a 2.5D fluid that interacts
with 3D objects) and https://x.com/aimikoda/status/2126611775206387867?a=jLv9UfoAOQg7B3VJzow&s=19 (glowing sabers),
with the owner's own game 霹靂一閃 Thunder Breathing v30 (the controls and rhythm). Worked example: `examples/shun`
「瞬 · SHUN」, an original masked ninja. Samples: https://jungrok5.github.io/motion-skills/flash-step-arena/
