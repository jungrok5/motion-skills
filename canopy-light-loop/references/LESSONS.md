# Lessons

Problem → cause → fix, from building the starter and the example.

- **Too few leaves: a few trees, not a canopy.** Cards were placed one per shoot end. → Cards are scattered along every
  shoot of order ≥ 1 (and along the last 30 % of limbs), `density · length / (card · .32)` of them, about the shoot in a
  gaussian; a stretch carries 60–80 k cards. `check.mjs` → wood wants ≥ 15,000.
- **Trees grew like brooms.** Limbs left the fork steeply and stayed straight, with leaves all along them. → `arch` bends
  limbs outward toward level, limbs are thinner (`.36–.5` of the trunk), and inner limbs are bare (`bare`).
- **No beams, one even glow.** The sky's ambient term in the air and a weak sun term drowned the shafts. → `haze.ambient`
  small (≤ .06), the sun's in-scattering strong, a leaf counted darker for the air (`haze.air`) than for what it lights;
  debug with `?only=shafts`. `check.mjs` → shafts measures the spread of the haze's light across the frame.
- **The beams were dithered.** The half-size march's per-pixel jitter showed as grain. → A depth-weighted 4×4 tent when
  upsampling (weights fall off with the depth difference, so no halo along a trunk's edge).
- **A low sun left the near wood lit.** The sun map's box only covered the stretch below the eye; at 11° the shadows reach
  far sideways and along. → The number of folded copies and the box are computed from the tallest tree and the sun's
  direction (`kRange`, the box widened by the sideways shift).
- **Trunks in the face.** Tall trees stood right at the lane and filled the frame with bark. → Tall trunks ≥ 2.6 m from the
  lane's middle, middle trees ≥ 1.4 m; saplings may come close (`near`).
- **Huge leaf cards near the lens.** A sapling's cards a metre from the eye covered a third of the frame. → Cards dissolve
  out between 3.2 and 1.4 m from the eye (by their rank, so leaf by leaf).
- **Far trees popped in.** The far copies of the stretch appeared whole. → Copies beyond 48 m dissolve in by card rank
  (shuffled), done by 62 m; the bark fades into the haze.
- **The bird's wing looked like an accordion.** Ribs of the arm stood apart. → The quads of one side were laid out in one
  order and built in another; build and layout now walk the same list per side, and the arm is one membrane surface with
  the secondaries drawn in the shader. `--cast` shows it in four views.
- **The bird was edge-on or a dash.** Flying straight ahead at eye level, we saw its wing's edge. → `flight.elev`: it flies
  up toward the sun's side, high enough to show the outline from below; the stroke's bottom went from −80° to −30…−34°.
- **The bird disappeared at dusk.** Against dark pine crowns a dark bird is invisible. → Fly it lower (`elev` 26) against
  the bright air near the sun.
- **Dusk went red.** An orange sun, orange haze and warm highlights stacked. → Desaturate the haze tint and the grade's
  highlights; the sun keeps the colour.
- **The cast sheet showed one pose.** The page's own `seek` ran after the cast had been drawn and redrew it. → In
  `?cast=1` `seek` does nothing.
- **"Anticipation" failed on a good stroke.** The check looked for a lift after the first downstroke had begun. → The wing
  must rise > 1° from the glide before the shoulder's first minimum.
- **Anticipation passed by luck.** The stroke started at the top while the envelope was still near nought, so whether the
  wings rose before the first downstroke depended on the beat's speed and where the glide's breathing stood: the starter
  passed, a fresh project's default bird (faster beats) failed. → The ease-in *is* the lift: the phase holds at the top
  while the envelope rises, and the stretch's whole beats run in what is left (`check.mjs` → timing counts them that way).
- **A fresh project failed its own motion gates.** The skeleton's bird beat 1.25 a second with a short hand lag and a
  small glide breathing. → The defaults (`FLIER_DEFAULTS`, `templates/film.js`) are a bird that passes: two stretches of
  four beats, lag .09, breathing 4.4°. Verified by making a project from a clean copy and checking it.
