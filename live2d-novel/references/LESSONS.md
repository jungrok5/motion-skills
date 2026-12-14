# Lessons — problems met while building the skill, and what fixed them

Problem → cause → fix, one or two lines each. Read before changing the cut, the rig or the acting.

## Generating the art (Varco3D)
- **An isolation came back zoomed** (a face 2.3–2.7× bigger, recentred) → gpt-image reframes a lone part → register
  isolations with any similarity transform (≥ 4 inliers) and keep it only if the take agrees with the master better.
- **A border came back black with a glow instead of magenta** → gpt-image on some hair / body isolations → run those jobs
  on nano-banana-3; `cut.py` refuses a take whose border is not magenta.
- **An in-place edit redrew the face** (lids or mouth moved a pixel, line weight changed) → the model repainted instead of
  editing → strict registration (≥ 40 inliers, scale within 1 %, shift ≤ 1.5 px) and redo; never loosen it.
- **Painterly or airbrushed takes in a clean-cel cast** → one style block for every master and every place, verbatim;
  a drifted take is regenerated.
- **A CDN link may not last** (the owner, 2026-12-14) → the samples page's demo keeps its processed WebP layers in
  `docs/live2d-novel/`; raw takes stay out of the repo, `assets.json` keeps their URLs.

## The cut
- **Pink rims on hair, scarf and body edges** (60–90 % of edge pixels at first) → a dark outline antialiased into
  magenta reads as solid ink after keying; edge-only despill missed it → despill every pixel within 3 px of the
  background whatever its alpha, then lower alpha wherever a pixel still leans magenta (R ≈ B, both 25+ above G).
  Fringe now 0–1 px; `cut.py` fails above 200.
- **A cream bar and a second neck under the chin when the head lifts** → the body take drew its own neck and collar
  behind the face, and the scarf kept what the face hides → cut accessories below the chin, fill the hidden neck from
  the master's first visible row below the chin (darker at the jaw), and hinge the head's skin below the chin to the
  body.
- **Expressions froze the mouth** (a happy face never talked) → one patch held eyes and mouth together → split each
  expression into eyes-and-brows and mouth parts by the mouth box, and classify the mouth open / closed.
- **The open / closed test said "open" for closed mouths** → it counted dark pixels (Kael's lines), then red-ish pixels
  (blush, tan skin, coloured lineart); one bug read RGB as BGR → count only a filled deep-red interior the master did not
  have, after a 5×5 opening, ≥ 40 px.
- **The shy face's blush flickered when talking** → the mouth box took in the cheeks, and the a / i / o mouth was drawn
  without the mood under it → a tighter box (from mouth_a), and a closed mouth draws the mood under the shape.

## The rig
- **"Pitch up" looked down** → the sign of the ball's z term was inverted → `v' = v·cos p + z·sin p` with +pitch = face
  down, and the cast sheet labels which is which.
- **Chin-up past −6° shows the painting's limits** (a hairline arc, the neck stretching) → the chin lifts less than it
  drops: pitch −6° … +11°.
- **Poses stacked past what a flat painting turns** (15° pitch from a look + a hold + idle + an accent) → soft limits
  `L·tanh(x/L)` after the sum.
- **The roll, lean and shoulder limits did nothing** → they were written after a `//` on the pitch line → one statement
  per line in the limit block; `check.mjs` reports the range of every axis.

## The acting
- **A "teleport" at a startle** (pitch 5° and 16 px in one frame) → a snap keyed too short → a 2-frame dip, a 4-frame
  jolt, a long settle (1.1 s), ease-out-cubic.
- **A reset swung the head 19 px a frame** → every hold took 0.55 s however far it went → time by distance:
  `0.42 + 0.06 × biggest change` (lean 3×, shoulders 4×), reset 1.3× slower.
- **Lip flap was wrong both ways** (a short line never moved; long lines open 92 % of the time; then 14 changes a second)
  → per-character timing → syllables (vowel groups), every shape held ≥ 3 frames, a lagging syllable dropped:
  6.7–10 changes a second, open about half the time.
- **The hair "lag" check passed a stiff helmet** → it compared the hair with the wrong signal → high-pass the head and
  the hair tip, take the lag of the best correlation; fail below one frame.

## The page and the render
- **A picked choice froze the live page** (render mode was fine) → after a click the clock jumped past the choice's
  `ready`, and the live loop holds at any choice past `ready` → an answered choice stops holding. Click through the live
  page to the end on every branch; render-mode checks never exercise the reader's path.
- **The choice panel never went away** → a CSS `display` beat the `hidden` attribute → `[hidden]{display:none!important}`.
- **The choice's prompt could not be read** (thin 26 px gold over a bright castle) → nothing sat behind it → a soft dark
  veil behind the whole choice block (fades with it), the prompt larger and near-white with gold rules.
- **Kael held his open laugh through an 8 s crossfade, and again for 9 s through narration** → a mood's open mouth was
  drawn whenever its character was silent → the engine keeps a silent open mouth for 1.6 s (and through a `laugh`),
  then shows the rest mouth under the mood's eyes; the story still resets moods when a beat ends.
- **Surprised eyes over a resting smile looked smug** (Seren listening, 2–4 s after her gasp) → a surprise held like
  a mood → `surprised` passes: back to neutral with a blink 2 s after it starts (1 s after its line).
- **A thought line's closing bracket sat at the far end while typing** → brackets added around the typed text → type
  the brackets with the text.
- **Night faces washed out** → bloom's bright pass took the characters' highlights → mask the bright pass by character
  coverage (a character feeds it at 15 %). Judge it in full-size stills; a contact sheet still looks pale.
- **The listener popped darker and swapped in front of the speaker** → the dim switched per line, the draw order sorted
  by speaker → ease the dim over 0.4 s, never sort.
- **Stills overwrote each other** → names from rounded times → `<name>-<t.toFixed(2)>.png`.
- **A "110 px jump" in a tiled strip** was two different frames side by side → confirm with `check.mjs` numbers or
  consecutive frames before fixing anything seen in a sheet.
- **WebGL in the cloud** → headless Chromium needs software GL (`scripts/pw.mjs` sets the flags); a render of the
  125 s example takes 9–19 min with 3 workers.
