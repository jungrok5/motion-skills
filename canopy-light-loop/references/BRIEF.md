# The brief

Write `BRIEF.md` in the project before `film.js` (`new-film.mjs` copies the form from `templates/BRIEF.md`). Each line
is a decision the code then follows; `check.mjs` reads the headings and the answered stills review.

## How to fill it
- **Topic.** One line of what the film is of; where and when we walk (a wood, an hour, a season, the weather); why it
  holds as a loop. A topic that is not a wood (a city, a sea) belongs to another skill.
- **Wood.** One species, two at most (a second as the understorey). For each, what makes it read as itself *from below*,
  where we will see it: a birch's white limbs and hanging curtains of small leaves; a beech's smooth grey limbs and flat
  plates; a pine's tall orange bole and flat high crown of needle tufts; a spruce's single leader and drooping whorls
  (`form: 'excurrent'`); a maple's palmate leaves. Then the numbers (LOOK.md "Growing a species"), the stands (tall,
  middle, saplings: counts, heights, spacing) and the light gaps (`gaps`). The stretch: 14–22 m; walked once a loop.
- **Light.** The hour sets the sun: morning or late afternoon 20–35°, dusk 8–14°; azimuth a few degrees off the lane so
  the beams slant. The haze: how dense (.03–.06), how high it reaches, how patchy, its tint (the air's colour in the
  sun) and the shadow colour of the grade. Motes: dust in the beams; pollen in spring; seeds in early summer; snow in
  winter.
- **Bird.** Which bird and why it is in this wood at this hour (a heron rowing to a pond in the morning, an owl leaving at
  dusk, a kite over a clearing, a crane, a crow). Its build from its family (FLIGHT.md "Families"): span, wing outline,
  body, tail, legs; its colours; how much sun comes through its feathers. Its mass sets the beat: a 1.8 m bird beats
  under one a second; glides take half the loop or more.
- **Motion.** The flight (ahead, elevation, weave, bank) and the stretches `[from, to, beats]`, each with why it starts
  there (it climbs, it turns, it has slowed). Anticipation, follow-through and the glide's breathing in numbers. The eye:
  pitch and fov, how much it sways and follows the bird. The wind.
- **Loop.** Duration (16–24 s is usual), stretch, pace; the season fixed, or keyed so it comes back (a whole year).
- **Words.** None, or kicker / title / caption at the end, gone before the seam.

## Stills review
Answered from `render.mjs --sheet 12`, `--seam`, `--cast` and `--wood`, written "n. question → answer" (ten lines).
A "no" is fixed, not explained away.

1. Does every frame look up into the light, the sun in or at the edge of the frame?
2. Are there beams — the haze cut by the crowns — and not one even glow?
3. Do the crowns read as this species from below (limbs, gaps, leaf clumps), not as generic blobs?
4. Does the wood stay dark where the sun does not reach, and do leaves glow where it comes through?
5. Does the bird read as one smooth silhouette from below, with light through its flight feathers?
6. Is it the bird of the brief (span, wing, tail, head) — would someone name it?
7. Does the flight feel heavy enough: slow deep beats, glides, a bank into each turn, nothing snapping?
8. Does anything pop in or out (trees at the far end, leaves, motes), or pass through a branch?
9. Is the seam invisible (the last frame into the first)?
10. Is it one style with the bundled films yet its own wood, hour and bird?
