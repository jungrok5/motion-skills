# Film QA — what to look at before anything is called done

Numbers first (`check.mjs`), then eyes (sheets and stills at full size). A contact sheet is a JPEG at a quarter size:
it hides fringes, washes out night faces and turns a fast gesture into a "jump". Confirm anything suspicious in a
full-size still or in consecutive frames before fixing it.

## 1 · The cut (per character, after `build.mjs`)
- `cut <name>: … restack mean · p99 · >40 · holes · fringe` — p99 ≤ 60, holes ≤ 400 px, fringe ≤ 200 px (the example:
  p99 17–25, holes 0, fringe 0–1). A high p99 means a layer is shifted or a take drifted; holes mean a part is missing.
- `qa/layers.jpg`: every part on a checkerboard. Look for: a pink or dark rim, a strand of hair in the body layer, a
  neck drawn twice, an accessory that keeps what the face hides, a lid patch that reaches the brow, a mouth patch that
  carries blush.
- `qa/restack-diff.png`: bright where the stack is off. Thin bright outlines are fine; a filled shape is not.

## 2 · The cast sheet (per character, `sheet.mjs`)
Score every cell; any "yes" is a fix before a scene is written.
- Does a turn tear the face from the hair, show a seam at the chin or the parting, or leave a ghost strand?
- Pitch up: is there a cream bar or a second neck under the chin? Pitch down: does the fringe slide off the brow?
- Do both directions look the same, mirrored (yaw left / right, roll left / right, lean both ways)? Is the near
  shoulder in front?
- Lids: does half and closed land on the eye, with no lash floating, no iris showing through a shut lid?
- Gaze: does the iris stay inside the white in every corner?
- Mouths a / i / o: do they sit where the mouth is, the same size, the same line weight?
- Each expression, still and talking: does it read in one second? Does the mouth flap (open kind) or the shape sit
  under it (closed kind) without blush flicker?
- The nod and startle rows: is there a small move the other way before, a settle after?

## 3 · The numbers (`check.mjs <page> --qa <cast>`, every branch with `--q`)
The script fails on: a per-frame jump (yaw / pitch 4.5°, roll 3.5°, lean 1.6°, shoulders 0.6, head 14 art px, place 0.02,
alpha 0.2; camera zoom 0.012, pan 0.05, fade 0.2), 2 s of frozen idle, a blink gap over 9 s, hair that does not move
(rms < 0.4 px) or does not trail (lag < 1 frame), lip flap outside 3–11 changes a second, a hold without anticipation,
a pose past the joint limits. Read the numbers too: a max head move near 14 px is a gesture that is too fast even if
it passes.

## 4 · Stills (`render.mjs <page> --stills …`, full size)
- Faces at night, close: tinted and rimmed, never flat white. Hair edges against the dark sky: no pink, no halo.
- Every entrance, the choice (buttons readable, the panel goes away after), the crossfade halfway, the end card.
- Text: no line runs out of the panel, the name plate is the speaker's colour, thought lines keep their brackets.
- The page has no seam where a near plate meets the far one; the parallax never shows an edge.

## 5 · Motion (`render.mjs <page> --frames <t> 0.8`)
Across one entrance and the biggest gesture of each character:
- Does anything float, pop, or look dead still? Does a big move gather before it goes and settle after?
- Does the hair follow a frame or two late and overshoot, or move with the head like a helmet?
- Do the hips stay put when the body leans (it pivots about them)?
- Does the listener react (a look to the speaker, a small nod) instead of waiting?

## 6 · The live page
Play it as a reader: click through to the choice, pick each option in turn (RESTART between), and reach "The End";
try AUTO too. Render-mode checks never touch the click path. No console errors.

## 7 · The film
Before the full render: the timeline (`--cut`), a contact sheet and the time estimate go to the owner; render on a yes.
After: make a contact sheet of the MP4 itself (`ffmpeg -vf "fps=1/5,scale=480:-1,tile=5x5"`) and look at it; check its
length matches `DURATION` and the first and last frames are the title and the end card.
