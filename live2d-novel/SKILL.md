---
name: live2d-novel
description: Make a Live2D-style anime visual novel — painted characters that breathe, blink, look, talk and turn their heads, with hair and scarves on springs, standing in front of painted places with parallax, light and weather — from art generated with Varco3D (image models) and cut into rig layers by script. Clean modern anime-game look (hard cel shading, coloured lineart, bright palette, cool rim light, graphic hair locks), always an original cast. Give it a topic and it writes the brief, designs the cast and places, writes the Varco3D jobs (master sprite → back hair, body, face, front hair, accessories → lids, irises, mouths, expressions; place → near / far / night plates), cuts every take into a layered rig (keying, registration, despill, eye clip, under-chin fill, restack QA), and writes the story: dialogue with typed text and lip flap, choices and branches, camera, light ramps, a crossfade from dusk to night. Outputs a live page (click through, choose, auto-play) and a deterministic 1920×1080 MP4. Use when asked for a visual novel, a Live2D-style character scene, a gacha-game style story scene, talking anime characters from generated art, or a VN with choices ("비주얼 노벨 만들어줘", "라이브2D 노벨", "라이브투디 캐릭터 대화 씬", "원신 느낌 애니 캐릭터가 말하는 장면", "바르코3D로 캐릭터 만들어서 노벨 게임", "선택지 있는 애니 노벨", "주제만 바꿔서 노벨", "Live2D visual novel", "anime VN scene", "talking anime characters"). Source — made from https://github.com/pengx17/live2d-forge, https://github.com/haskaomni/koma-rig and https://github.com/Misakago/langcore-live2d-studio.
---

# live2d-novel

A short anime visual novel whose characters are alive the way Live2D models are: a painted sprite cut into layers,
each layer warped on a mesh by a few numbers (yaw, pitch, roll, lean, breath, gaze, lids, mouth, hair springs). The
art comes from Varco3D's image models; the motion is all code, keyed from the story's lines and cues. Give it a topic
("the last ferry of a sky harbor", "two rival apothecaries share a stall", "a lighthouse keeper's last night") and it
designs an original cast and two or three places, writes the Varco3D jobs that paint them, cuts every take into a rig,
writes the scene, and plays it — as a page you click through and as an MP4.

Made in this repo after three Live2D-from-AI projects: Peng Xiao's **live2d-forge** (https://github.com/pengx17/live2d-forge,
MIT — its acting director: breath shape, blinks as frames, saccades, gaze leading the head), haskaomni's **koma-rig**
(https://github.com/haskaomni/koma-rig, MIT — decomposing one painting into parts with an image model, registering the
parts back onto it, hair as damped pendulums) and Misakago's **langcore-live2d-studio**
(https://github.com/Misakago/langcore-live2d-studio, AGPL-3.0, art CC BY-NC-ND — read for methods only: parts with a role
and an attachment, expressions as part states, the mouth driven by speech; no code or art taken). references/SOURCE.md
says what came from where. Worked example: `examples/lanternfall` *The Last Ferry of Lanternfall* (2 characters, 2 places
with a dusk → night variant, 1 choice, 125 s).

## Fixed (the style) and designed per topic
| fixed — keep for every novel | designed for each topic |
|---|---|
| the look: clean anime-game key art — hard-edged cel shadows (one tone, a second only in deep folds), lineart tinted by the local colour, bright high-key palette, daylight from the upper left, a cool rim on the right, hair as large graphic locks (references/PROMPTS.md "style block") | the story, its two to four characters, their names, faces, hair, outfits, colours, props |
| rigging pose for every master: front-facing, level head, arms down and away, top of head to mid-thigh, flat magenta `#FF00FF` | the places: what they are, time of day, their variants (dusk / night / rain) |
| the layer list and the job prompts that make it (PROMPTS.md), the cut (`cut.py`), its QA limits | each character's acting: idle seed, how they look, which gestures, which expressions |
| the rig's parameters and joint limits, the acting grammar (breath, blinks, saccades, gaze lead, holds with anticipation), lip flap on threes | the script: lines, choices and branches, camera, light ramps, wind, the ending |
| the page: 1920×1080 plate, dialogue panel with name plate, choices, title and end cards, AUTO / RESTART; `seek(t)` | the title card, the name-plate colours, the light / grade presets per place |

## What's in this folder
```
SKILL.md · README.md
scripts/
  build.mjs      assets.json → fetch takes → cut.py / bg.py → assemble (one command)
  cut.py         one character's takes → rig layers (WebP) + rig.json + qa/ (restack, layers sheet, report)
  bg.py          one place's takes → far / near plates (+ variants) + bg.json (light points)
  assemble.mjs   story + cast + places + lib → a self-contained page folder
  sheet.mjs      cast sheet: every axis both ways, lids, mouths, expressions, moods that talk, nod / startle rows
  check.mjs      motion + cut check (frozen idle, teleports, joint limits, anticipation, hair lag, blinks, lip flap)
  play.mjs       plays the live page as a reader: clicks through, answers each choice, must reach the end
  render.mjs     stills · contact sheet · consecutive frames · --cut (the timeline) · MP4
  serve.mjs · pw.mjs   static server; Playwright with WebGL (software GL in the cloud)
lib/
  rig.js         layer meshes, the head as a ball, the neck hinge, eye clip mask, draw order
  physics.js     hair / hem / scarf springs at 120 Hz (seek re-simulates from 0)
  acting.js      the director: idle, blinks, saccades, gaze, gestures, holds, lip flap, joint limits
  stage.js       backgrounds with parallax and variants, sky (stars, sky lanterns), glows, motes, rim light, bloom, grade
  novel.js       the script walker, timeline, dialogue / choice UI, live and render clocks
  principles.js  easing / keys / noise (copied from principle-pass)
templates/       index.html (the page) · sheet.html
fonts/           Cinzel + Nunito (OFL)
references/      BRIEF · PROMPTS · RIG · ACTING · SCRIPT · FILM-QA · LESSONS · SOURCE
examples/lanternfall/   BRIEF.md · assets.json (the picked takes) · story.js
```

## Project layout (what you create)
```
examples/<topic>/
  BRIEF.md       the brief (references/BRIEF.md)
  assets.json    every picked Varco3D take, by character and job / by place and plate
  story.js       cast, places, presets, script
  raw/           fetched takes            (git-ignored)
  build/         cast/, bg/, page/         (git-ignored)
out/             stills, sheets, MP4       (git-ignored)
```

## Workflow
1. **Brief.** Fill references/BRIEF.md from the topic: logline, the turn, cast (for each: look in one line, palette,
   what they want, idle / gestures / expressions they need), places and their variants, the choice and what it changes,
   the shot list (beats with time). Design new: nothing from the example carries over except the style.
2. **Masters.** For each character write the master prompt (PROMPTS.md: style block + character + rigging pose + magenta).
   Generate 2–4 takes in Varco3D (`GenerateImage`, 3:4, gpt-image-2.6-flare), pick one: clean silhouette, bangs above the
   brows, hands clear of the body, no magenta anywhere in the design. Places: `GenerateImage` 16:9, open centre.
3. **Layer jobs.** Upload the pick as an `ImageInput`; wire it into one `EditImage` per job with the job's `TextInput`
   (PROMPTS.md has every prompt and which model): isolations (back hair, body, face, front hair, accessories) and in-place
   edits (eyes half / closed / white, mouths a i o, one per expression). Places: near (magenta sky), far (no foreground),
   and a variant (night) per place. Download, look at every take, redo the ones that drifted.
4. **assets.json** lists the picked takes. `node live2d-novel/scripts/build.mjs examples/<topic>` fetches, cuts and
   assembles. Read every `qa/layers.jpg` and `qa/restack-diff.png`; a failed cut says which take to redo.
5. **Cast sheet.** `node live2d-novel/scripts/sheet.mjs examples/<topic>/build/cast/<name> out/<name>-sheet.png` and look at
   all of it at full size: yaw both ways, pitch, roll, gaze, lids, mouths, each expression, each mood talking, the nod and
   startle rows. A tear, a seam, a ghost strand, a floating line, a mouth that does not land is fixed before any scene.
6. **Story.** Write `story.js` (references/SCRIPT.md): presets per place, then the script. Give every line its acting —
   an expression, a look, a gesture — and let the listener react (`to:`). references/ACTING.md has the vocabulary.
7. **Check.** `node live2d-novel/scripts/check.mjs examples/<topic>/build/page --qa examples/<topic>/build/cast`, and with
   `--q "<choice>=<id>"` for each branch. Fix numbers, never limits. Then `play.mjs <page> --pick <choice>=<id>` for
   each branch: the reader's click path, which render mode never touches.
8. **Look.** `render.mjs <page> --sheet 16`, `--stills t,t,…` at full size (faces, edges at night, the choice, the ending),
   `--frames <t> 0.8` across an entrance and a gesture. Score with references/FILM-QA.md.
9. **Show the cut, then render.** `render.mjs <page> --cut` prints the timeline: send it with the contact sheet and the time
   estimate, wait for a yes, then `render.mjs <page>` → `out/<topic>.mp4`. Watch its contact sheet before sending it.

## Rules
- **Design new for every topic.** A new topic gets its own cast, places, prompts, presets and script; nothing is
  re-used from the example except the style, the job prompts' structure and the engine.
- **Keep one style.** Every master uses the same style block; every place the same background block. A take that drifts
  (painterly, airbrushed, black lineart, a different face) is regenerated, not used.
- **Original only.** The clean look is a family of modern anime-game art, not any one game: never a character, costume,
  emblem, UI or place from an existing game or show, and no prompt names one. (The owner, 2026-12-14: "원신같은 깔끔한
  느낌" — that clean look, never that game's things.)
- **Painted by a model, not by code.** The characters and places are Varco3D art; nothing is drawn with canvas shapes,
  and the code-drawn `live-character` skill is not a reference (the owner, 2026-12-14: "라이브캐릭터는 코드로만 그렸거든
  그건 참고하지마 바르코3d써서 진짜 고퀄리티의 애니메이션 느낌나게").
- **Magenta is the key.** No design may use magenta or hot pink; it is cut away as background. A take whose border is not
  magenta is redone (gpt-image sometimes returns black with a glow — use nano-banana-3 for that job).
- **In-place edits must land.** Lids, irises, mouths and expressions register onto the master at ≥ 40 inliers, scale
  within 1 %, shift ≤ 1.5 px, or `cut.py` refuses them: a redrawn take ghosts. Regenerate, never loosen.
- **The cut passes its QA.** Restack p99 ≤ 60, holes ≤ 400 px, magenta fringe ≤ 200 px; look at `qa/` every time.
- **Motion is code.** Varco3D paints; nothing generated moves anything. Gestures are keyed with anticipation and settle,
  timing grows with the distance (lean counts 3×), letting go is slower than taking a pose.
- **Alive while silent.** Every visible character breathes (a 4.2 s wave, not a sine), blinks as frames (half → closed →
  half, 2–3–2 frames at 30 fps, seeded, 15 % doubles, a forced blink on a big look or an expression change), and makes
  small saccades; the eyes lead (≈ 70 ms) and the head follows (≈ 0.55 s). Hair, hems and scarves trail on springs.
- **Lips flap on threes.** Mouth shapes switch (never tween) and hold ≥ 3 frames, from syllables of the typed text; a
  mood with an open mouth (laugh, gasp) flaps against the rest mouth, a closed one (pout, frown) sits under a / i / o.
  Silent, an open mouth holds only 1.6 s (a frozen laugh is a dead face); a surprise passes back to neutral by itself.
- **Joint limits.** A flat painting turns only so far: yaw ±16°, pitch −6° (chin up) … +11°, roll ±9°, lean ±3.6°,
  soft-limited after the acting is summed. `check.mjs` fails a pose past them.
- **No teleports, no pops.** Per frame: yaw ≤ 4.5°, pitch ≤ 4.5°, head ≤ 14 art px, placement ≤ 0.02, alpha ≤ 0.2; the
  listener's dim eases over 0.4 s; draw order never swaps mid-scene.
- **Faces stay crisp.** Bloom comes from lamps, sky and glows; a character feeds it at 15 %. Night tints and rims the
  characters; it does not wash them out. Check night faces in full-size stills, not in a contact sheet.
- **Takes are not committed.** `raw/`, `build/` and `out/` are git-ignored; `assets.json` (URLs) is what the repo keeps.
  The one exception is the samples page: its demo's processed layers (WebP parts and plates, ≈ 2–3 MB) live in
  `docs/live2d-novel/`, by the owner's yes (2026-12-14, "docs/에 커밋"), because a CDN link may not last. Raw takes never.
- **Paid sound needs a yes.** The novel is silent by default. ElevenLabs, VARCO Sound or Suno only after the owner says
  yes for that request (what, which model, how many takes, rough cost); audio at `-ar 48000`.
- **Show the cut before the full render.** Timeline (`--cut`), contact sheet and time estimate first; tests and
  previews need no yes.

## Contract
The page (`templates/index.html` + `lib/`) exposes `window.__ready`, `window.DURATION`, `window.FPS`, `window.seek(t)`
(a frame is a pure function of t: physics re-simulates from 0 when time goes back) and `window.novel`. `?render=1` hides
the controls and runs the story clock straight through, taking choices from `story.path` (override any with
`?<choice>=<id>`); `?scale=0.5` renders at half size. Live mode holds each line until a click (the world keeps breathing),
AUTO advances on its own, the choice buttons are real buttons.
