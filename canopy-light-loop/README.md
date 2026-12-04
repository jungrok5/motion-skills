# canopy-light-loop

A seamless looping walk through a wood, looking up into a low sun. The trees are grown in code at load (trunk, limbs,
shoots, leaf cards, bark), the haze between them is cut into god rays by the crowns (a deep-opacity sun map read by a
ray-marched haze), backlit leaves glow, dust or pollen or snow drifts in the light, and one bird built of feathers flies
on ahead through the beams with keyed, weighty wingbeats, glides and banks. The eye walks one repeating stretch of wood a
loop, so the last frame leads into the first. Give it a topic — a wood, an hour, a season, a bird — and it designs the
species, the light, the bird and its flight, then renders a 1080×1920 (or 1920×1080, square) MP4. Code only: no images,
models, scans or generated motion.

```bash
node canopy-light-loop/scripts/check.mjs canopy-light-loop/starter                    # gates → "all checks passed"
node canopy-light-loop/scripts/render.mjs canopy-light-loop/starter --sheet 12        # out/starter-sheet.jpg
node canopy-light-loop/scripts/render.mjs canopy-light-loop/starter --cast            # the bird, 4 views × 3 poses
node canopy-light-loop/scripts/render.mjs canopy-light-loop/examples/pine-dusk        # out/pine-dusk.mp4 (20 s)
node canopy-light-loop/scripts/new-film.mjs my-film --title "Rookery Beeches"         # a new project (fill BRIEF.md first)
```

Requirements: Node + Playwright Chromium (WebGL 2; headless runs on SwiftShader), ffmpeg (Python 3 only to serve a page:
`python3 -m http.server`).

Made from Akella's Codevember 2026, day 24 "Nest" — https://github.com/akella/codevember-2026/tree/main/24-nest (live
https://akella.github.io/codevember-2026/24/), shared at
https://x.com/akella/status/2128476776074768684?a=iR4WrHcFZSmXi4Iz25I&s=19. The methods and the shot are taken, not its
code, its beeches or its eagle (see `references/SOURCE.md`). Samples: https://jungrok5.github.io/motion-skills/canopy-light-loop/

Read `SKILL.md` for the workflow and rules, `references/LOOK.md` for the wood and the light, `references/FLIGHT.md` for
the bird.
