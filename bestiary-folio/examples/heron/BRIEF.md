# BRIEF — 「Of the Heron」

## Topic
A grey heron who keeps a ford at evening. One bestiary folio: the page inks itself, then the heron wakes, waits, strikes a
fish from the water and swallows it. Mood: patient, then sudden, then patient again. 24 s, 1920 × 1080, 30 fps, silent.

## Fixed by the style (not redesigned)
Rune's Medieval Storybook hand: an uneven dark contour, jewel pencil fills laid on the diagonal, bands of tarnished gold,
thorny stems, a pointed arch, small four-point stars, ivory light cuts, warm grained paper. The folio's form: ruled frame →
border vines → initial → rubric and lines → vignette → creature → it wakes and acts once → it settles and breathes.

## Designed for this topic
- **Border:** gold stems with alga leaves, blue flag irises (lapis falls, lilac standards) and cobalt bells — water plants,
  not the rose of the rose initial.
- **Initial:** H on a lapis ground in a carmine ring.
- **Words:** rubric "Of the Heron", italic "who keeps the ford at evening", six lines of our own bestiary prose (patience
  and its end); line fillers in gold.
- **Marginal studies:** a feather, the fish, the flag iris, each labelled in brown italic.
- **Vignette:** a pointed arch over a pale moon disk; the far bank as thin brown lines with a chapel spire; still water
  that stays mostly paper, with the moon's broken reflection in saffron; a stone in the ford; reed clumps with cattails
  and irises that break the arch at both feet.

## Palette
Ink `#211d1e` on paper tinted `#fbf0d8`. Jewel: **lapis / cobalt** (initial ground, irises, wing coverts). Gold:
**brass / ochre / saffron** (frame, stems, initial letter, bill, moon reflection). Accent: **carmine** (rubric, ring, the
fish's fins). The heron: zinc and smoke greys, chalk neck, sable eye-stripe, inkblue primaries. Custom pigment `moon`
(`#f2d79c`, `#d6ad6b`, `#fff3d2`) — apricot was too loud for a moon.

## Layout
Text box x 100–880 (initial at 236, 300; rubric 384, 248; lines 384 → 122 under the initial; studies at y 790–950).
Vignette: arch base centre 1376, 938, 760 × 830; moon 1392, 430, r 214; water y 700–932; stone y 780; heron placed at
1540, 776, scale 1.12, facing left (toward the words).

## Creature
- **Build:** about 470 px tall; mass light but tall, so the idle is slow (breath period 3.1 s) and the strike is the
  only fast thing. Two legs, heels bend back (two-bone IK, tibia 92, tarsus 118), feet planted on the stone all film.
- **Rig channels:** crouch, pitch, n1 n2 n3 (three neck segments), hd (the bill's own angle), gape, wing (mantle),
  blink; derived: crest plume and chest plumes on springs (follow-through), swallow bulge.
- **Joint ranges:** see `actor.lim` in piece.js; heel bend 8–120°; heels always behind the line hip → ankle.
- **Cast sheet:** rest, drawn up (anticipation), strike at contact, mantle with the fish, the toss — each as drawn and
  mirrored (`render.mjs index.html --cast`).

## Beats
| t (s) | beat | pose · gaze | anticipation | action | recovery |
|---|---|---|---|---|---|
| 0.3–12.4 | the folio is inked | asleep (eye shut) | — | contour, then pigment, part by part | — |
| 12.4–13.0 | wakes | eye opens | — | — | — |
| 13.0–15.2 | waits | looks down at the water and back | — | breath, plumes, one blink | — |
| 15.2–16.3 | draws up | weight onto the heels, head back and up, eye on the fish | this is it (≈ 9 % of the strike, the other way) | — | — |
| 16.3–16.55 | strikes | body leads, neck follows, bill last; accelerates all the way in | — | contact at 16.52: burst + rings by the contact's clock | — |
| 16.55–18.0 | lifts | fish in the bill; wing mantles for balance | — | body rises past rest | neck draws back after the body; wing folds; plumes settle |
| 18.0–19.4 | tosses | dips, flicks the bill up | the dip | swallow; the bulge runs down the neck | head settles with overshoot |
| 19.4–24 | keeps the ford | a glance toward the reader | — | breath, two blinks, reeds sway | — |

## Motion
Code-keyed (no generated motion): story keys first, then the principles pass — anticipation keys before both big beats,
`in` easing into the contact, staggered onsets (body 16.48, neck 16.52, bill 16.55), overshoot on recovery, springs for
the crest and chest plumes. `check.mjs` meter: all ten principles pass.

## Review
| round | what was wrong | fix |
|---|---|---|
| 1 | the strike neck went flat, the bill pointed down: the head angle was tied to the neck | `hd` became the bill's own angle |
| 1 | the arch read round | the arch is sampled from two true arcs (equilateral) |
| 1 | the water was a dark block; the page lost its paper | water is strokes on paper, thinning toward the viewer, with the moon's reflection |
| 2 | the meter: anticipation 0 % — the "coil" lowered the bill, the same way as the strike | the heron draws itself up and back before it strikes |
| 2 | recovery started at full speed (ease 79 % jump) | recovery keys `inOut`, body first, neck after |
| 2 | the nib vanished during fills and fillers | the nib rides the pigment's wipe front too; written lines run on one clock |
| 2 | the splash was too small to read at phone size | 15 marks, reach 135, rings 190 px wide |
