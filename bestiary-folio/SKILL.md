---
name: bestiary-folio
description: Make a living medieval bestiary folio in the Rune "Medieval Storybook" hand — a 1920×1080 page that inks itself (ruled frame and gold band, thorny gold vines with the topic's flowers round the border, an illuminated initial, a carmine rubric and lines of text written with a quill that rides the writing, a pointed or round arch over a moon disk, water and reeds or a branch), then draws one creature contour first and pigment second, and the creature wakes, breathes, gathers and does one thing (a heron strikes a fish, an owl opens its wings) and settles. Uneven dark contour, jewel pencil-tile pigments laid on the diagonal, tarnished gold between them, ivory light cuts, warm grained paper. Everything is Canvas 2D code (no images, no models, no AI art): the Rune drawing kit (MIT) extended with inking in time, a rigged creature with planted feet, joint ranges, springs and a principles meter. Give it a topic — a creature, a fable, an emblem — and it writes a brief, designs the border, initial, words, vignette, the creature and its act, and outputs a silent 1920×1080 30 fps MP4, stills, a cast sheet and a live page. Use for "medieval storybook animation", "illuminated manuscript", "bestiary page", "storybook illustration that animates", "hand-inked fantasy look", "Rune style", "중세 동화책 스타일", "중세 필사본", "채색 필사본 애니메이션", "동물 우화집 페이지", "그림책 삽화가 움직이는 영상", "이 스타일로 ○○ 만들어줘", "주제만 바꿔서". Source — made from https://github.com/kevintngo/inkloop
---

# bestiary-folio

A page of a medieval bestiary that makes itself and then comes alive. The input is a topic ("a heron who keeps the ford
at evening"). The output is a 1920×1080, 30 fps, silent MP4 (18–30 s), stills, a contact sheet, a cast sheet and a live
page that plays it in a loop. The page inks in the order a scribe would work — frame, border, initial, words (a quill
riding the writing), the vignette, then the creature, contour first and pigment second — and when the creature's last
stroke lands it wakes, breathes, gathers, does one thing, recovers and keeps breathing.

Made from **Inkloop — Rune · Medieval Storybook** by Inkloop contributors (Kevin Ngo), https://github.com/kevintngo/inkloop
(`skills/rune/`, MIT © 2026 Inkloop contributors; gallery https://kevintngo.github.io/inkloop/rune/). Rune's paper,
pigments and seeded random are bundled unchanged (`lib/rune/`, licence beside them); its pen is adapted into the quill
that inks in time (`lib/quill.js`); a few of its ornaments (spark, leaf, rose, the disk, the spire, the initial's rings)
are adapted in `lib/folio.js`; its look and review method are rewritten in `references/LOOK.md`. Its subjects — the red
dragon, the moon moth, the lantern, the rose initial, the mouse, the cat in the submarine, the astronomer, the rulers —
are its own and are **never recreated** (`references/SOURCE.md`). Starter: `templates/` 「Of the Owl」 (20 s). Worked
example: `examples/heron` 「Of the Heron」 (24 s), a topic Rune does not have, made brief-first.
Live: https://jungrok5.github.io/motion-skills/bestiary-folio/

**Fixed by the style** (every folio):
- the hand: an uneven dark contour (1.8–2.6 px per ~100 px of subject), construction lines, hatch groups of 3–7, one
  broken ivory light stroke; pigments are Rune's pencil tiles named for the material, split into a deep plane, a middle
  pencil and one light plane; tarnished gold bands between jewel colours; warm grained paper with its tooth over all;
- the page: landscape 16:9; a ruled frame with a gold band and jewel studs; gold stems cased in ink round all four sides
  with leaves, thorns and flowers; a text column on the left (illuminated initial, carmine rubric, italic line, body
  lines on faint ruling with ¶ marks and gold line fillers, optional labelled marginal studies); a vignette on the right
  (an arch in ink and gold, a disk behind the creature, a far bank in thin brown line, ground or water as marks on
  paper, plants that break the arch, small four-point stars); the page stays pale (≥ 45 % paper);
- the form: inked in time (frame → border → initial → words → vignette → creature, contour before pigment, the nib on
  the writing) → the creature wakes → one act with anticipation and recovery → it keeps breathing; 18–30 s, silent.

**Designed per topic** (never reused): the creature (build, pigments, rig, act), the border's plants and motifs, the
initial's letter and jewels, the rubric and the words (your own prose), the studies, the arch, disk, far bank and ground,
the palette's one jewel and one accent, the beats and their timing.

## What's in this folder
| path | what |
|---|---|
| `lib/rune/` | Inkloop Rune's `paper.js`, `pigment.js` (41 pencil recipes, `INK`, `IVORY`), `random.js`, `surface.js` — unchanged, MIT (`LICENSE`) |
| `lib/quill.js` | the pen that inks (adapted from Rune's `pen.js`): `shape` `line` `oval` `dot` `band` `hatch` `at` + `text` `glyph` `mark` `ink(id, u, draw, opts)` `measure` |
| `lib/folio.js` | the kit: `frame` `vine` `leaf` `rose` `iris` `bell` `daisy` `spark` `initial` `rubric` `subtitle` `ruling` `lines` `arch` `disk` `hills` `spire` `slabs` `water` `reed` `cattail` `star` `ripple` `burst` `nib` |
| `lib/film.js` | `Folio` (layers inked in windows, still-layer cache, the nib), `actorLayer`, `marksAt`, the cast sheet, `mount` (the page contract) |
| `lib/principles.js` | copy of `principle-pass/lib/principles.js`: `keys`, `E`, `breath`, `dynamics`, `audit` (the meter) |
| `lib/fonts/` | Source Serif 4 roman + italic (OFL 1.1, `OFL-SourceSerif4.txt`) |
| `templates/` | the starter 「Of the Owl」: `BRIEF.md`, `piece.js` (steps ①–⑥ commented), `index.html` |
| `examples/heron/` | the worked example 「Of the Heron」: `BRIEF.md`, `piece.js`, `index.html` |
| `scripts/new-folio.mjs` | start a project (starter or `--from heron`) with its own `lib/` |
| `scripts/render.mjs` | `--stills t,t` · `--sheet [n]` · `--cast` · `--preview` · the MP4 (`--workers 3`) |
| `scripts/check.mjs` | brief · loads · deterministic · inks · nib · page readings · layout · body (joint ranges, cast sheet) · motion (the principles meter) · alive |
| `scripts/measure.py` | Rune's pale / ink / chroma readings for any PNG (optional, Pillow) |
| `references/` | **BRIEF** (template + rubric) · **LOOK** (the style) · **KIT** (the API) · **MOTION** (inking, stable ink, rig, the act) · **SOURCE** · **LESSONS** |

## Project layout (what you create)
```
my-folio/
  BRIEF.md     topic → fixed / designed → palette → layout → creature → beats → review log
  piece.js     export folio (new Folio({ layers, actor })) and actor
  index.html   the page (import map "bf/" → ./lib/)
  lib/         copy of the skill's lib/
  out/         MP4, stills, sheets (not committed)
```
Requirements: Node 18+ and Playwright's Chromium; ffmpeg. No GPU, no network, no npm install. A 24 s folio renders at
1920×1080 in about 2–4 minutes with 3 workers.

## Workflow
1. **Topic → brief.** Write `BRIEF.md` (references/BRIEF.md) before code: the creature and its one act; what the border,
   initial, words, studies and vignette are *for this topic*; one jewel, gold, one accent; the layout; the creature's
   build, rig channels and joint ranges; a beat table (pose · gaze · anticipation · action · recovery).
2. **Start the project.** `node <skill>/scripts/new-folio.mjs my-folio` (or `--from heron`). The owl is one example of
   the style: replace its words, border, vignette, creature and beats with what the brief designs.
3. **Lay out the page** (references/LOOK.md, KIT.md): `frame`, `vine` with the topic's flowers, `initial`, `rubric`,
   `lines`, the arch, the disk, the far bank, the ground — each a layer with an ink window, in the scribe's order.
   Anything the kit lacks is drawn with the quill in the piece. Serve it and look (`?t=`, `?still`).
4. **Draw the creature** (references/MOTION.md §3): local px, back to front, `q.seed` per part, `q.mark` at the root,
   head, working end, follower and feet; `pose(t)` holds the rig (IK legs, springs); joint ranges in `lim`.
   `render.mjs index.html --cast --scale .5` and score the cast sheet (both facings) before keying.
5. **Key the act** (MOTION.md §4): story keys, then the principles pass — anticipation the other way, `in` into the
   contact, staggered onsets, overshoot on recovery, springs, breath and blinks; events (splash, ripples, ink bursts)
   by the contact's clock at `marksAt(folio, t_contact)`.
6. **Check.** `node <skill>/scripts/check.mjs index.html` must pass every row.
7. **Look.** `render.mjs index.html --sheet 12 --scale .5`, stills at the wake, the gather, the contact, the recovery and
   the end; score with the rubric at full and thumbnail size; fix the lowest; log the round in the brief.
8. **Deliver.** `render.mjs index.html --preview` for a quick look, then `render.mjs index.html` → `out/<folder>.mp4`;
   the live page is `index.html` served over HTTP.

## Rules
- **Design each folio from its topic.** A new creature, act, border, initial, words, studies and vignette every time;
  the owl and the heron are examples, not menus. Never re-skin one for another topic.
- **Never recreate Rune's subjects or plates** (dragon, moon moth, lantern, rose initial R, mouse, submarine cat,
  astronomer, rulers, the Briar King). Take the hand, the materials, the motifs and the review method.
- **One style.** Every mark goes through the quill and Rune's pigments; paper first, tooth last; no image files, no
  other fonts than the bundled Source Serif 4, no clean vector fills, no gradients on things.
- **The page stays pale** (≥ 45 % paper): water, sky and ground are marks on paper. One jewel colour carried through,
  gold between, one bright accent.
- **Words are your own,** short and plain; the rubric names the creature; nothing outside the text box or the frame.
- **Ink in the scribe's order,** contour before pigment; the nib only on what is being written; everything inked
  before the creature wakes.
- **Stable ink:** a seed per part, the same shapes in the same order every frame (hide by zero size, never skip).
- **Bodies are possible:** joint ranges as numbers; legs by IK with a fixed bend side; check the cast sheet both ways.
- **Weight sets timing; planted feet never move; every rest breathes; the act gathers the other way first and
  recovers after;** followers (plumes, tufts, tails) on springs, marked on the springing part.
- **Events live by the clock of what made them**, from where it happened — never by the current pose.
- **Deterministic:** seeds only; `seek(t)` keeps no state; never `Math.random` or the wall clock.
- **Code-only:** no generated or downloaded images, video or motion; the creature is drawn and keyed in code.

## Contract
- `piece.js` exports `folio` (a `Folio`) and `actor`; `index.html` imports `mount` from `bf/film.js` and calls
  `mount(folio)`.
- `window.READY` / `__ready`, `DURATION`, `FPS`, `seek(t)`, `showCast(i)`, `__folio = { folio, report(), marksAt(t),
  tipAt(t), extents() }`, `__principles = { fps, track() }`.
- 1920×1080 virtual px; `?render=1` (no loop), `?scale=`, `?t=`, `?still`, `?cast=<i>`.
