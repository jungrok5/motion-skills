# The look — Rune's Medieval Storybook, as a folio

From Inkloop Rune (https://github.com/kevintngo/inkloop, `skills/rune/`): *"Think of a medieval bestiary. An uneven dark
contour holds the silhouette. Jewel colors sit between bands of tarnished gold. Thorny stems, pointed arches and small
stars repeat across a page. Give the subject a recognizable gesture and leave room for the eye to rest."* Its plates —
[battle](https://github.com/kevintngo/inkloop/blob/main/skills/rune/references/plates/battle.webp),
[village](https://github.com/kevintngo/inkloop/blob/main/skills/rune/references/plates/village.webp),
[rulers](https://github.com/kevintngo/inkloop/blob/main/skills/rune/references/plates/rulers.webp),
[wardrobe](https://github.com/kevintngo/inkloop/blob/main/skills/rune/references/plates/wardrobe.webp) — and the
gallery at https://kevintngo.github.io/inkloop/rune/ are the reference. Look at them, do not copy them (no dragon, moth,
lantern, rose initial R, mouse, cat submarine, astronomer or rulers).

## The hand (fixed)

| mark | width at ~100 px of subject | where |
|---|---:|---|
| silhouette | 1.8–2.6 | strongest at overlaps, under wings and around the face |
| construction | 1.1–1.6 | seams, cuffs, panel joins, what is held |
| hatch | 0.7–1.1 | groups of 3–7, 2–4 apart |
| light | 1.1–2.2 | one broken ivory stroke on one edge, a pinprick in each eye |

About 0.5 px of wobble on the contour (the quill's `rough`), less inside. Scale widths with the subject; a creature
drawn at 1.5× gets the same *look*, not hairlines.

- **Pigment is a pencil tile**, named for the material (`zinc` feathers, `ochre` gold, `lapis` ground), each a recipe
  [base, shade, light] baked into short diagonal strokes that ride with the part they fill. A CSS colour is flat — use
  it only for ink and ivory.
- **Split every broad shape** into a deep plane, a middle pencil and one small light plane. One seam meets the silhouette.
- **Ivory gaps for light**, saved for the focal point: an eye's pinprick, a bill's top edge, a letter's stroke.
- **Gold bands between jewels**: the frame, the stems, the initial's rings, a collar, a wing's leading edge.
- **A pale page.** Rune's plates read 52–85 % pale paper, 8–37 % dark ink, 2–6 % chroma; `check.mjs` asks ≥ 45 % pale,
  2–35 % ink, 1.5–25 % chroma. Water, sky and ground are marks on paper, never filled blocks.

| material | base | shade | finish |
|---|---|---|---|
| enamel / glaze | red | crimson | one long ivory streak and a short return |
| metal / gold | brass | bronze | dark lower lip, ochre bevel, one bright nick |
| cloth | blue | navy | triangular folds, hatch aimed at the fastening |
| bone / chalk | chalk | flax | angular planes, dark sockets, a few cracks |
| leaves | alga | petrol | asymmetric blades, a broken vein |
| feathers (ours) | zinc / tawny | smoke / wood | rows of scalloped coverts, inkblue or wood primaries, gold edge |

All pigments: `lib/rune/pigment.js` (41 recipes). Add your own in `new Folio({ pigments: { name: [base, shade, light] } })`.

## The folio (fixed form)

A landscape page, 1920 × 1080, read left to right:

1. **Frame** — an ink rule, a gold band, an inner rule, jewel studs at the corners.
2. **Border** — gold stems cased in ink, running all four sides, with leaves, thorns and the topic's flowers; a flower
   or a rosette at each corner.
3. **Text column** (left, ~780 px) — the **illuminated initial** (gold letter on a jewel ground, a ring, a diamond
   chain, sparks), the **rubric** in carmine, an **italic line**, the **body lines** on faint ruling with ¶ marks and
   gold line fillers, and optional **marginal studies** with brown italic labels.
4. **Vignette** (right) — a **pointed or round arch** in ink + gold, a **disk** (moon or sun with a ticked ring) behind
   the creature, a **far bank** in thin brown line with a landmark, the ground or water as marks on paper, plants that
   break the arch at its feet, small four-point **stars**.
5. **The creature** — one, large, against the disk, facing the words (or as the brief says).

Every part is **inked in time**: the frame, then the border, the initial, the words (the nib riding the writing), the
vignette, the creature (contour first, then pigment) — then it wakes and acts once.

## Designed per topic (never reused)

The creature, its build, pigments and act; the border's plants and motifs; the initial's letter and jewels; the words
(your own prose, short and plain); the studies; the arch, disk, far bank, ground, what breaks the frame; the palette's
jewel and accent; the beats.

## Variations (Rune's treatments)

| treatment | pencils | change |
|---|---|---|
| ember | red, crimson, ochre, navy | taper hard edges to points, gold bands between planes, a pale disk behind a dark silhouette |
| frost | cobalt, sea, zinc, chalk | split forms into unequal facets, white cuts in long ridges, six-armed flakes |
| grove | alga, pine, moss, carmine | fork outlines into antlers, roots or stems, veins on each leaf, blossoms at the working end |
| graphite | sable, ash, iron, chalk | a few pale construction arcs, a second hatch across the first in deep shadow |
