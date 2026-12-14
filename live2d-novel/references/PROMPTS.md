# Prompts — the Varco3D jobs

Every character is one **master** plus about fifteen **jobs** made from it; every place is one **base** plus two or three
plates. These are the prompts that produced the worked example, with the character-specific parts in `<angle brackets>`.
Write the brackets new for each topic; keep the rest word for word (the alignment and magenta sentences are what make a
take cuttable).

## Flow wiring (Varco3D)
- Master: `TextInput` (prompt) → `GenerateImage` (`aspectRatio` 3:4, `model` gpt-image-2.6-flare, `count` 2–4). Pick one.
- Upload the pick as an `ImageInput` (`/api/objects/<hash>.png`). Each job: `TextInput` → `EditImage.referenceText`,
  the master → `EditImage.sourceImage`, `aspectRatio` 3:4, `count` 1, `model` from the table.
- Places: `GenerateImage` 16:9; plates are `EditImage` 16:9 from the base.
- Download with `get_output_downloads` or `https://3d.varco.ai/api/objects/<hash>.png`; the hash is the file's md5, so
  `assets.json` can always be rebuilt from the files.
- Keep your nodes in their own area of the canvas (y ≥ 2000 if the flow is shared) and never touch other people's nodes.
- Cost seen: one take ≈ 50 points; a full character (16 jobs) ≈ 800–1000 points.

## Which model for which job
| job | model | why |
|---|---|---|
| master, place base | gpt-image-2.6-flare | best clean anime key art; follow the style block |
| eyes_half, eyes_closed, eyes_white, mouth_a / i / o, expr_* | gpt-image-2.6-flare | in-place edits that land pixel-exact (cut.py checks) |
| face | gpt-image-2.6-flare | completes the forehead under the bangs; it often comes back zoomed ≈ 2.3–2.7×: cut.py re-registers it |
| back_hair, front_hair, body | nano-banana-3 | pixel-aligned isolations; gpt sometimes returns a black background with a glow for these |
| acc_<name> (scarf, cape, ribbon) | gpt-image-2.6-flare | try gpt first; nano-banana-3 if the border is not magenta |
| place near / far / variant | gpt-image-2.6-flare | |

nano-banana-3 returns 864×1152; cut.py scales every take to the master's size.

## Style block (every master — the look)
```
Original character standing sprite for a premium open-world fantasy anime game. Art style: clean modern anime game key
art. Cel shading with crisp hard-edged shadow shapes: one clear shadow tone, a small second tone only in deep folds, no
airbrush, no painterly texture, smooth flat color areas. Thin clean lineart tinted by the local color (warm brown on
skin, a darker hue of the hair color on hair, <deep navy on the coat>) instead of black. Bright, clear, high-key palette
with fresh saturation, soft daylight from the upper left and a cool pale-blue rim light on the right edges. Hair drawn as
large clean graphic locks with a few sharp highlight bands, not many thin strands. Jewel-like eyes with clean simple
shapes: a dark upper lash line, a gradient iris, one large and one small highlight. <Ornamental gold trim with flat crisp
gold shading.> Uncluttered, readable silhouette.
```
Then the character (`Character: <Name>, <age>, <role>. <hair: length, parting, bangs that end ABOVE the eyebrows (eyes
and eyebrows fully visible, no hair over the eyes)>. <eye colour>. <outfit, 3–5 items with colours>.`), then:
```
Pose and framing for rigging: perfectly front-facing, head straight and level, body symmetrical, standing upright, arms
relaxed down at the sides slightly away from the body, hands open and not touching the body or the hair. Framing from the
top of the head (with a small margin above) to mid-thigh, centered. <Neutral calm expression>, eyes fully open looking
straight at the viewer, mouth closed with a slight <gentle smile>.
Background: one flat solid pure magenta color (#FF00FF), completely uniform, no gradient, no floor, no shadow, no
particles, no text, no frame.
```
Design rules for the character: no magenta or hot pink anywhere; bangs above the brows; a silhouette that reads at
thumbnail size; two characters in one novel get different hair values (light / dark) and different main hues.

## Isolations (layers that are painted whole, hidden parts included)
**back_hair** (nano-banana-3)
```
Live2D layer: paint ONLY the back hair, the <long curtain of hair> that hangs BEHIND the head, the neck, the shoulders and
the back, as one standalone layer on the flat magenta (#FF00FF) background. Remove the face, the ears, the bangs, the side
locks <and braid> that hang in front of the face and shoulders, the body, the clothes and the arms. The back hair must be
a complete solid sheet: where the head, neck and body used to cover it, paint continuous hair strands with the darker
inner-hair shadow color, so there is NO head-shaped, neck-shaped or body-shaped hole anywhere. Keep the outer silhouette
and the hair tips exactly where they are in the original. Same hair color, highlights, lineart and anime cel shading.
Keep the exact same canvas size, framing, scale and position (no crop, no zoom, no shift).
```
**body** (nano-banana-3)
```
Live2D layer: paint ONLY the body as one standalone layer on the flat magenta (#FF00FF) background: the neck, the collar,
the outfit, the arms and the hands, exactly as in the original. Remove the head, the face and ALL the hair (bangs, side
locks, <braid>, long hair in front of the shoulders and the back hair behind the body)<, and the <scarf>>. Where hair
<or the scarf> used to cover the shoulders, the <coat>, the sleeves and the arms, paint the clothing complete and solid
with matching folds, trim and shading, so there is no hair-shaped hole or gap. Extend the neck upward well past the chin
line into a tall rounded neck column with a smooth skin-colored rounded top and soft matching neck shading, so the head
can turn and tilt over it without a gap. Keep the exact same canvas size, framing, scale and position; the outfit stays
pixel-aligned with the original (no crop, no zoom, no shift). Same art style, lineart and colors.
```
**face** (gpt-image-2.6-flare)
```
Live2D layer: paint ONLY the face with its features on the flat magenta (#FF00FF) background, as if the character had no
hair at all: the complete face skin from the chin and jawline up through the whole forehead to a smooth rounded
skin-colored skull top, both ears, and the eyes, eyebrows, nose, mouth and cheek blush exactly as in the original.
Remove ALL hair (bangs, side locks, <braid>, back hair), the neck below the jawline, the body and the clothes. Where the
bangs and side locks used to cover the forehead, temples and cheeks, paint smooth matching skin with soft shading, and
complete the eyebrows where hair crossed them, so the face has no hair-shaped holes. The face stops cleanly at the
jawline and chin (nothing below the chin). Keep the exact same canvas size, framing, scale and position; the eyes, nose
and mouth stay pixel-aligned with the original (no crop, no zoom, no shift). Same art style, lineart and colors.
```
**front_hair** (nano-banana-3)
```
Live2D layer: paint ONLY the front hair <and headwear> on the flat magenta (#FF00FF) background: the top of the head
(crown)<, with the goggles resting on it>, the bangs, the side locks framing the face, <the braid with its ribbon,> and the
long strands that hang IN FRONT of the shoulders, chest and arms. Remove the face, the eyes, the ears, the neck, the body,
the clothes, the arms and the back hair that hangs behind the body. Where the face showed between the side locks, leave
flat magenta. Keep each strand complete and continuous where clothes or arms crossed it. Keep the exact same canvas size,
framing, scale and position; every strand stays pixel-aligned with the original (no crop, no zoom, no shift). Same hair
color, highlights, lineart and anime cel shading.
```
**acc_<name>** — anything that should swing on its own spring (a scarf, a cape tail, a long ribbon):
```
Live2D layer: paint ONLY the <white scarf> on the flat magenta (#FF00FF) background: <the loop wrapped around the neck and
both long ends hanging down the front of the chest, with their fringe and emblem>. Remove the head, the hair, the neck
skin, the body, the <jacket, the strap> and the arms. Where the chin, the hair or the <strap> crossed the <scarf>, paint
the <scarf> complete and continuous. Keep the exact same canvas size, framing, scale and position; the <scarf> stays
pixel-aligned with the original (no crop, no zoom, no shift). Same colors, lineart and anime cel shading.
```
(Whatever an accessory take invents behind the face — a scarf's back loop under the chin — is cut away by cut.py.)

## In-place edits (one change, every other pixel where it was)
Every one ends with the alignment sentence:
```
Keep the exact same canvas size, framing, scale and position; every unchanged pixel stays exactly where it is (no crop,
no zoom, no shift, no redraw of the rest). Same art style and colors.
```
| job | the change |
|---|---|
| eyes_half | `Change only the eyes: both eyes are half closed in the middle of a blink. The upper eyelids and their thick upper lashes come down to cover the top half of each iris; the lower half of the iris and the lower lash line stay where they are. The eyebrows, the bangs, the nose, the mouth, the face outline and everything else stay exactly the same.` |
| eyes_closed | `Edit only the eyes: both eyes gently closed as in a relaxed blink. Draw each closed eye as one soft downward-curved upper eyelash line with the same eyelash color, thickness and wing as the original, a faint eyelid crease above it, and smooth skin-colored eyelids matching the surrounding face skin and blush. Everything else stays exactly identical: eyebrows, nose, mouth, bangs, hair, face shape, body, clothes and the flat magenta background.` |
| eyes_white | `Edit only the inside of the eyes: remove the colored irises, the pupils and the highlights, leaving each eye as an empty white sclera (soft white with the same gentle shadow under the upper eyelid). Keep the eyelashes, eyelid lines, eye shape and size exactly the same. Everything else stays exactly identical: …` |
| mouth_a | `Edit only the mouth: the mouth open as when clearly saying "ah" mid-sentence, a natural anime speaking mouth slightly taller than wide with a soft dark-red inner mouth, a hint of upper teeth and the tongue, the same lip color and lineart. Do not move the jaw or the chin outline. Everything else stays exactly identical: eyes, eyebrows, nose, bangs, hair, face shape, body, clothes and the flat magenta background.` |
| mouth_i | `… a wide speaking mouth as when saying "ee": lips stretched sideways, slightly open, showing a thin line of upper teeth …` |
| mouth_o | `… a small round open speaking mouth as when saying "oh": lips rounded into a small oval, dark-red inner mouth …` |
| expr_happy | `Edit only the facial expression to a bright happy laugh: both eyes closed in happy upward-curved arcs (the classic anime smiling closed eyes, same lash color and thickness), eyebrows raised and relaxed, a wide open smiling mouth with a soft dark-red inner mouth and a hint of upper teeth, a slightly stronger pink blush on the cheeks. Do not move the head, the jaw or the chin outline. Everything else stays exactly identical: bangs, hair, face shape, ears, neck, body, clothes and the flat magenta background.` |
| expr_sad | `… quiet sadness: eyebrows lifted at the inner ends and slanted down at the outer ends, upper eyelids slightly lowered so the eyes look softer and a little downcast while still looking toward the viewer, the mouth closed in a small sad frown. Do not move the head, the jaw or the chin outline; the irises stay where they are. …` |
| expr_surprised | `… surprise: eyebrows raised high and arched, eyes opened wider with smaller irises and visible white around them, the mouth a small open "o". …` |
| expr_pout | `… a cute annoyed pout: eyebrows drawn down and together at the inner ends (frowning), eyes slightly narrowed with the upper lids lowered, the mouth a small pouting frown, a light pink blush. … the irises stay where they are. …` |
| expr_shy | `… shy embarrassment: a strong rosy blush across both cheeks and the nose with a few fine diagonal blush lines, eyebrows slightly worried, eyes a little narrowed and softened, a small shy closed-mouth smile. … the irises stay where they are. …` |
| removed features (optional) | `Remove the two eyes (with their eyelashes), the two eyebrows and the mouth from the face, and paint smooth blank face skin …` — not needed by cut.py today |

Add an expression by writing its change the same way (the eyes and brows above, the mouth below, "Do not move the head,
the jaw or the chin outline"). cut.py splits it into eyes and mouth parts and decides from the take whether its mouth
is open (a laugh, a gasp) or closed (a pout, a frown).

## Places
**Base** (gpt-image-2.6-flare, 16:9):
```
Background art for a premium open-world fantasy anime game visual novel, no characters, no people, no text. Clean modern
anime background painting: crisp shapes, clean cel-shaded clouds with soft edges, bright clear colors, atmospheric
perspective, luminous light.
Scene: <the place, the time of day, eye-level, the near structures on both sides, what lies far away, where the light
comes from>. The center of the image, <the floor in the middle distance>, is open and uncluttered (space for characters
to stand in front). Horizon line at about 45 percent of the height.
```
**near** — `Depth layer: keep ONLY the near ground plane and everything standing on it (<the floor, its railings, posts,
lanterns, ropes, sails, the moored ship and any object that stands on or touches the floor>) exactly as they are, and
replace everything else (<the sky, the clouds, the sun or moon, the distant islands, …>) with one flat solid pure magenta
color (#FF00FF). Keep the exact same canvas size, framing, scale and position; every kept pixel stays exactly where it is
(no crop, no zoom, no shift, no redraw).`

**far** — `Depth layer: remove the near ground plane and everything standing on it (<…>), and paint what lies behind
them: continue <the sea of clouds, the sky, the distant islands and the light> naturally across the whole image, down to
the bottom edge, as if the camera floated in open sky. Keep <the sky, the sun or moon, the distant islands, …> exactly as
they are and where they are. Keep the exact same canvas size, framing, scale and position (no crop, no zoom, no shift).
Same clean anime background style and colors.`

**variant** (`<name>_night`, then its far plate from the variant the same way) — `The same place <an hour later, at blue
night: …what changes in the sky, the light, the lamps, the windows…>. Keep every object, the composition, the perspective
and all shapes exactly the same and in the same place; only the time of day and the lighting change. Keep the exact same
canvas size, framing, scale and position (no crop, no zoom, no shift). Same clean anime background style.`

bg.py registers every plate to the base and refuses one that moved (inliers < 30, scale off > 2 %, shift > 12 px).
