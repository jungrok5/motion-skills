# Source

Made from the Threads post by @jwo9500_illust — https://www.threads.com/share/BAPqVJKupq
(canonical: https://www.threads.com/@jwo9500_illust/post/DgbgA3gCRYz, 2026-12-01). The post (Korean) is three short
sentences: the author has drawn since entrance-exam art in middle school and put painting into everything; from about
forty they have faced the wonder and the fear of AI turning the axis of their life; they are still finding ways to draw.
Its clip (16:9, a video-model watermark in the corner) is one of their paintings brought to life: a small kiosk with a
snow-loaded yellow roof, pink vending machines and shelves of goods, glowing in a snowstorm at the foot of blue
apartment towers with scattered warm windows, a lamp post, heavy painterly snow over everything.

How it was read: the share link resolves to the canonical post; the text came from the post's public embed page and the
first frame of the clip from the public thumbnail. The clip file itself is not exposed to a plain fetch, so the motion
was taken from the first frame and from how such a painting is brought to life (snow falling, light breathing). If the
owner sends the clip, compare the motion against it and note what changes in `LESSONS.md`.

## Measured from the source frame (v2)
| region | the source | |
|---|---|---|
| median luminance | .56 | a mid-value snowstorm, not a dark night |
| crisp (mean neighbour difference at 480×270) | 15.2 | rough, opaque marks |
| blocks | ≈ #6c89ad | azure steel-blue, close, cropped by the top |
| ground | ≈ #8798bc | mid-value snow with a crust, not white |
| interior / spill | ≈ #dfac99 / #cfb6b7 | peach-orange inside, pink-peach on the snow |
v1 measured .47 / 11.0 and v2's hazy draft 12.7; v2 measures .55–.56 / 16–18.

## What this skill takes
- The form: a low 3/4 view of a small lit place in the lower middle, blocks close behind leaving the frame, a lamp
  post rising out of it, a dark low band behind the place, the snow field to the bottom edge.
- The hand: rough digital gouache — flat opaque hard-edged marks, broken colour, no outlines, no haze.
- The light: one warm place whose light lands on the snow banked against its base (lit top, bright crest, a translucent
  lip, a shadowed front — it stops short), a lit underside, rims; flakes warming in front of it; warm windows scattered over azure blocks; chip-shaped snow.
- The idea of a still painting that moves only where life would: the weather, the light, a little air.

## What it does not take
- Not the painting: no frame of it and not its kiosk. The starter is a bus shelter, the example a coin laundry; every
  film builds its own place in the form.
- No generated motion. The source used a video model; this skill paints and moves everything in code (repo rule for
  code-only skills: no generated or captured motion, not even as a reference). No frames or clips of the source in the
  repo or on the site (the first frame was looked at in a scratch folder only).
