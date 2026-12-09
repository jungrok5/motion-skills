# LESSONS — what went wrong while building the example, and the fix

- **Library sizes inside `ctx.scale(s)`.** `taper` has a minimum half-width (stage pixels, default .15); inside a
  context scaled by 120 it became an 18-px stroke and the moth's veins painted the wings purple. Pass `{ min: 0 }`, or
  draw in stage units. Same for `flame`: drawn inside the scaled moth it filled the screen red — compute the points in
  outer coordinates and draw after `restore()`.
- **Short strokes disappear when written on.** Two-point strokes (dakuten, ッ, the dots of 灯) wrote on as nothing and
  long kanji strokes as dotted lines: `letters.js` `dense()` adds points and `writing` resamples each stroke by length.
- **Story keys must carry position.** `moves()` once reset `pos`/`heading` to the origin after the first key, so a body
  jumped home mid-shot; keys now inherit them. Never overwrite `Fig.pos` after `at()` — the cloth and the held prop were
  already solved; use `hold` / `place` motions.
- **A standing shot needs the same feet in every key.** If one key changes `fL`/`fR` the IK slides the foot; `check.mjs`
  prints "foot slides N cm while planted". Put the same foot offsets in every key (or step it with `turn`).
- **Cloth needs a side.** The scarf hung through the chest when the body knelt: the chain gets a `push` toward the back.
- **Cast-sheet framing.** A fixed focal length made 1.6 m bodies tiny in tall cells: `f = h · fit · dist / height`.
- **Close-ups: put the camera at eye height.** A camera 10 cm under the eyes on a 45 mm lens shows a nostril shot.
- **The singer's i was quiet.** Narrow front tubes damp the vowel; per-vowel gain (`VOW.i.g`) keeps vowels within 2×
  of each other — `voice-check.mjs` fails otherwise.
- **Signs with letters in them read as real words** (a stray "T"): sets carry lit borders and shapes, never letters.
- **Render time is in the background plates.** Paint sets once per camera (`F.plate`) — a gouache set painted per frame
  is 2 s a frame.
- **A fading effect can hang the page.** A slash flame faded by `46 * clamp(1.4 - sl)` reached width 0, and `flame()`
  looped forever on that one frame: the check and the render froze at t = 30.6 s with no error. `flame` now returns on a
  width under half a pixel; stop drawing an effect when it has faded instead of drawing it at zero. When a run stalls, time
  every frame of the stretch with a per-frame timeout to find the one that never returns.
- **Cloth needs the motion's own clock.** The scarf and coat tails sample the motion back in time; they used the film
  time while the motion was keyed in shot time, so in a moving shot the scarf trailed from where the body would be seconds
  later (a yellow shape lying in the road). `_cloth` reads `Fig.t`, the time the motion was evaluated at.
- **Polygons beside or behind the camera.** Projecting a wall that passes behind the camera point by point stretches it
  across the frame; `Cam.projectPoly` clips to the near plane first (sets, windows and signs use it).
- **A bundle's modules live at data: URLs.** A relative import (`./moth.js`, `./lib/mix.js`) cannot resolve from inside
  one; `bundle.mjs` rewrites them to bare names the import map knows (`amv/…`, `prj/…`). Check the single file with
  `check.mjs out/film.single.html --fps 4` before handing it over.
