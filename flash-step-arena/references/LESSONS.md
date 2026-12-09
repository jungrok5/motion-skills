# LESSONS

Problem → cause → fix, from building the skill and its worked example. The full fault list is QA.md.

- **The reference game (霹靂一閃 v30) is a 2D canvas on a hanji backdrop with effects drawn as shapes** — its controls
  and rhythm carry over; depth did not → a lit floor traced per pixel, a fluid for every power, bodies that push the
  fluid, a reflection layer; effects are light (an emit layer added before bloom), not paint.
- **A screen-space fluid smears when the camera moves** → it lives in screen pixels → advect with the screen shift of a
  fixed world point each frame (`step(dt, shiftPx)`), so smoke stays where it was made.
- **Too much fluid is a white screen** → amounts tuned per frame at 60 fps with 2–3 splats a tick add up fast → tune
  amounts per tick, clamp the dye in the ramps, keep fire fire-coloured at its hottest, keep lights at 2–3.
- **A blink game still needs feet** → teleports read as cheap when the feet slide on the turn → the turn into a dash is
  a pivot hop over the prep frames; landings plant; every planted foot is checked against its spot every tick.
- **A live rig needs history** → cloth and hair trail by sampling the pose a moment ago → `fighterLive` keeps a short
  pose history; a rig asked for before this tick's pose is pushed must be forgotten when it arrives (QA 8).
- **Wide stances and tall idles do not mix** → a planted wide stance carried into a tall idle overreaches the legs →
  `seat()` lowers the pelvis until the legs reach, as a body would.
- **Scaled bodies need scaled gaits** → the rig multiplies feet by the build's scale → the gait plants in metres.
- **The bot is the test** → a game is proven by playing it: check.mjs runs the bot for 45 s and measures feet, joints,
  teleports, the idle, coverage of every power and foe kind, determinism and sound — it found most of QA.md.
- **Render the game, not a film** → the state never depends on drawing, so `sim()` jumps ahead exactly and a still at
  60 s costs one 2 s warm-up for the fluid, and the sound is a log replayed offline through the same synth.
- **Headless WebGL** → Chromium needs `--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`;
  ~0.3 s a 720p frame, ~0.7 s at 1080p; page screenshots include the HUD.
- **An anime topic is not its characters** → "like Naruto" is a genre feel (hand seals, clones, a fire jutsu, a masked
  ninja), not a costume, a village sign or a jutsu name — the worked example is an original ninja.
