# anime-scenery-render

A place built as a 3D scene in code and rendered as a hand-painted anime background that moves: every surface painted
in a few flat tones split by the sun and cast shadows (brush-broken edges, worn mottle, hairline cracks), the ground
covered in thousands of painted grass strokes that bend in travelling gusts, a deep blue sky with a towering cel-painted
cumulus, a soft warm ink and a still paper tooth. One held, low shot where only the wind moves — no grey clay, no
characters, no text. Give it a topic and it designs the place, the light, the wind and the shot.
three.js with its own painted shaders and a prop kit: one page plays live and renders to a 1920×1080 24 fps MP4.

```bash
cd examples/busstop
node ../../scripts/render.mjs index.html --stills 5 --scale .5 --ss 1   # a quick preview → out/busstop-5.png
node ../../scripts/render.mjs index.html --stills 2,5,8                 # full size, judged at film size
node ../../scripts/check.mjs index.html                                 # contract, camera, determinism, wind, sizzle, paint, sky
node ../../scripts/render.mjs index.html                                # the 10 s film → out/busstop.mp4 (~4 min on 4 cores)
node ../../scripts/new-piece.mjs ../../../my-place                      # start your own (write BRIEF.md, build scenes.js)
```

Requirements: Node + Playwright Chromium, ffmpeg. No network, no npm install, no GPU.
To watch a page live, serve its folder (`python3 -m http.server`); it is an ES module.

Starter: `templates/` 「石段の夏」 (10 s): a stone stair between low walls climbing a grass hill to a vermilion torii
on the crest, a towering cumulus behind, wind in the grass.
Worked example: `examples/busstop/` 「坂の上のバス停」 (10 s): a country road climbing a hill to a bus stop on the crest —
shelter, sign, vending machine — wooden poles and sagging wires going over the top, a guardrail where the land falls
away, summer weeds on the shoulder, a cumulus tower.

Look after an X post by そとうみ (@sotoumisorato):
https://x.com/sotoumisorato/status/2132025146982772840?a=W7DvDlVAmIjINuARnOU&s=19
Its scene, model and the clay half are not used; the places, code and pieces here are this repo's own.
Live pages: https://jungrok5.github.io/motion-skills/anime-scenery-render/
