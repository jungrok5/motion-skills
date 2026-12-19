# bestiary-folio

A medieval bestiary page that inks itself and comes alive, in the Rune "Medieval Storybook" hand: a ruled frame and gold
band, thorny vines with the topic's flowers, an illuminated initial, a rubric and lines written by a quill, an arch over
a moon — then one creature, contour first and pigment second, that wakes, gathers and does one thing. Give it a topic;
it designs the folio and the creature and renders a silent 1920×1080 MP4 and a live page. All Canvas 2D code.

```sh
node bestiary-folio/scripts/new-folio.mjs my-folio            # the starter 「Of the Owl」 (or --from heron)
node bestiary-folio/scripts/check.mjs my-folio/index.html     # brief · inking · page · layout · body · motion
cd my-folio
node ../bestiary-folio/scripts/render.mjs index.html --sheet 12 --scale .5   # out/my-folio-sheet.jpg
node ../bestiary-folio/scripts/render.mjs index.html --cast --scale .5      # the cast sheet, both facings
node ../bestiary-folio/scripts/render.mjs index.html                        # out/my-folio.mp4
python3 -m http.server 8000                                                  # the live page: /index.html
```

Requirements: Node 18+, Playwright's Chromium, ffmpeg. No GPU, no network.

Source: [Inkloop — Rune · Medieval Storybook](https://github.com/kevintngo/inkloop) by Inkloop contributors (MIT) — its
paper, pigments and pen are bundled or adapted with the licence (`lib/rune/LICENSE`); its subjects are not used.
Worked example: `examples/heron` 「Of the Heron」 — https://jungrok5.github.io/motion-skills/bestiary-folio/
