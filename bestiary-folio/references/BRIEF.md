# The brief — template and rubric

Write `BRIEF.md` in the project **before any code**. `check.mjs` fails a page without it or without one of these
headings: Topic · Fixed · Designed · Palette · Layout · Creature · Beats · Review. `templates/BRIEF.md` (the owl) and
`examples/heron/BRIEF.md` are filled examples.

```md
# BRIEF — 「<title>」

## Topic
<the creature or fable in one line; what it does once; the mood; length (18–30 s), 1920 × 1080, 30 fps, silent>

## Fixed by the style (not redesigned)
Rune's Medieval Storybook hand and the folio's form (see references/LOOK.md). Say only if this folio bends one of them.

## Designed for this topic
- **Border:** <stem colour; leaves; which flowers or motifs, and why they belong to this creature>
- **Initial:** <letter; ground jewel; ring>
- **Words:** <rubric; italic line; 4–7 lines of your own prose — never a quotation you cannot use>
- **Marginal studies:** <0–3 small labelled drawings that belong to the topic>
- **Vignette:** <arch (pointed / round); disk (moon / sun) or none; the far bank; ground; what breaks the frame>

## Palette
<ink and paper tint; ONE jewel colour carried through; gold; ONE bright accent; the creature's pigments; any custom
pigment [base, shade, light] and why>

## Layout
<text box; initial, rubric and line positions; the vignette's arch, disk, ground; where the creature stands, its scale,
which way it faces>

## Creature
- **Build:** <height on the page; mass → how fast it moves; legs / wings / tail>
- **Rig channels:** <each channel, what it moves, its joint range; derived springs (follow-through)>
- **Cast sheet:** <the poses listed for `?cast` — rest, the anticipation, the big move, the recovery>

## Beats
| t (s) | beat | pose · gaze | anticipation | action | recovery |
|---|---|---|---|---|---|
| 0.3–<wake> | the folio is inked | asleep | — | contour, then pigment | — |

## Motion
<code-keyed: story keys, then the principles pass in order (ANIMATION-PRINCIPLES.md); which ease reaches the contact;
which part leads; which springs>

## Review
| round | what was wrong | fix |
|---|---|---|
```

## Rubric — score each still 0–2, fix the lowest first

Look at the contact sheet (`render.mjs index.html --sheet 12 --scale .5`), the cast sheet (`--cast`) and stills at the
wake, the anticipation, the big move's contact, the recovery and the last frame — at full size and at thumbnail size.

| | question | 0 | 2 |
|---|---|---|---|
| 1 | **Silhouette:** is the creature recognizable with the colour removed (grayscale) and without the caption? | a blob | one gesture, one exaggeration |
| 2 | **Ink:** is there an uneven dark contour around every shape, strongest at overlaps? | clean vector edges | Rune's broken line |
| 3 | **Pigment:** are fills pencil tiles named for their material, with a shade plane and one light plane? | flat CSS fills | material read at a glance |
| 4 | **Gold and jewel:** one jewel colour carried through, gold bands between, one bright accent? | rainbow | one jewel, gold, one accent |
| 5 | **Paper:** is most of the page pale (check: ≥ 45 %), the words in a quiet column? | a poster | a page |
| 6 | **Topic:** do the border's plants, the initial, the words and the vignette belong to *this* creature? | the starter re-skinned | designed for it |
| 7 | **Inking:** does the page build in a readable order — frame, border, initial, words, vignette, creature — contour before pigment, the nib on the writing? | everything at once | a scribe at work |
| 8 | **Body:** do the joints bend the right way, both facings (cast sheet), and is nothing floating? | "is that neck broken?" | possible |
| 9 | **Motion:** does the big move gather before it goes and settle after; does the rest breathe; do the feet stay planted? | snaps, floats, dead | weight |
| 10 | **Finish:** does the folio still breathe after the act (stars, reeds, breath, blinks)? | a still picture | alive |
