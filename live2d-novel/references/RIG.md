# Rig — from takes to layers to a moving figure

## The cut (`scripts/cut.py <raw-dir> <out-dir>`)
Input: `master.png` and the jobs of PROMPTS.md (`back_hair body face front_hair eyes_half eyes_closed eyes_white mouth_a
mouth_i mouth_o`, any `expr_<name>`, any `acc_<name>`). Output: `parts/*.webp`, `rig.json`, `qa/`.

1. **Key.** Alpha from the distance to the border colour (must be magenta, else the take is refused):
   `a = clip((|C − K| − 70) / 100)`, speckle removed, colour unmixed. Spill: inside 3 px of the background every pixel
   loses `min(R,B) − G − 15` from R and B whatever its alpha (a dark outline antialiased into magenta reads as solid
   ink); anywhere a pixel still leans magenta (R ≈ B, both 25+ above G) it loses that much alpha. Edge colour then comes
   from the solid ink next to it, not from the unmix.
2. **Register.** SIFT + RANSAC similarity to the master. In-place edits must land (≥ 40 inliers, |s − 1| ≤ 1 %,
   shift ≤ 1.5 px) or the cut stops. Isolations may come back reframed (gpt zooms a face 2.3–2.7×): any transform with
   ≥ 4 inliers is taken if the take then agrees better with the master.
3. **Layers.** back hair · body · accessories · face · (eyes) · front hair. Shape from the isolation, colour from the
   master wherever the master shows that pixel (`to_master`). Accessories keep nothing the master hides behind the face.
4. **Eyes.** Sclera from `eyes_white` (light, not warm, low saturation, inside the face), iris = where the master differs
   from the empty eye (the two largest blobs), the clip = sclera blobs that touch an iris. The iris moves inside the clip.
5. **Patches.** `diff(take, master)` inside its region only: lids in the eye band (no brows), mouths in the mouth band,
   expressions split into eyes-and-brows (outside the mouth box) and mouth (the box around mouth_a, grown by half its
   width). A mouth is "open" if the take adds a filled deep-red interior (≥ 40 px after an opening, where the master had
   none). Patches never reach under the front hair.
6. **Under the chin.** Hidden behind the face, the body take drew its own neck and collar; it is replaced by the master's
   first visible row below the chin grown upward, 14 % darker at the jaw, so a lifted chin shows more of the same neck.
7. **Residual.** Restack all base layers over the master; what still differs is hair-coloured (→ front / back hair), a
   hole (→ the nearest hair layer), or other (→ `face_fix` above the chin, `body_fix` above the body group). Thin slivers
   are dropped, holes always filled.
8. **QA.** `restack mean / p99 / > 40 / holes / fringe` printed and in `qa/report.json`; fails on p99 > 60, holes > 400 px,
   fringe > 200 px. `qa/layers.jpg` shows every part on a checkerboard; `qa/restack-diff.png` where the stack is off.

## rig.json
`{ version, canvas:{w,h}, parts:[{ name, file, role, group, z, x, y, w, h, state? }], landmarks:{ face, chin, eyes[2],
mouth, neck, figure, … }, expressions, expr_mouth:{ name: 'open'|'closed' }, mouths, blink }` — roles: back_hair, body,
accessory, fix, face, patch, iris, clip, front_hair; states: `iris_base`, `eyes:half|closed`, `mouth:a|i|o`,
`expr:<name>`, `exprm:<name>`.

## The deformation (`lib/rig.js`, every frame, on the CPU)
Each part is an alpha-trimmed grid mesh (8 px cells for patches and eyes, 12 for the head, 18 for the body). Per vertex:
1. iris: slides inside the clip by the gaze (0.24 × eye width, 0.2 × height);
2. springs: bangs, left / right locks (weighted down the strand), back hair, accessory (weighted from chin to waist), hem
   (below the waist, the legs stay);
3. head as a ball: a point at depth z slides by z · sin(yaw), z · sin(pitch) (+pitch tips the face down); front hair
   stands 0.16 forward, back hair sits 0.42 behind from the ears down, both 0 at the crown so they move as one; long
   hair below the chin follows the head less;
4. roll about the neck, then ride on the neck (which rises with the breath and the bob, and leans with the body);
5. body: breath (chest and shoulders), the shoulders' turn, the lean about the planted hips;
6. the neck hinge: head-group skin below the chin blends from the head's motion to the body's by the collar line.
Drawn premultiplied: base layers, whites, iris through the eye clip mask, the expression, lids, mouth, front hair.
