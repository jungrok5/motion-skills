# Source

**Inkloop — Rune · Medieval Storybook** by Inkloop contributors (Kevin Ngo) — https://github.com/kevintngo/inkloop
(MIT, © 2026 Inkloop contributors), read at commit `ccf0e80` (2026-12-17). Gallery: https://kevintngo.github.io/inkloop/rune/.

Rune is "an art style for coding agents": an agent skill (`skills/rune/SKILL.md`) with a Canvas 2D drawing kit (pen,
paper, pigments, a game stage), drawing / motion / review guides, four reference plates, a still-illustration sheet
(rose initial, moon moth, chapel lantern) and three small games (Bellpath, Reef Post, The Starwright).

## Taken (code, with its licence — `lib/rune/LICENSE`)

| here | from | change |
|---|---|---|
| `lib/rune/paper.js`, `pigment.js`, `random.js`, `surface.js` | `skills/rune/assets/rune/` | none |
| `lib/quill.js` | `skills/rune/assets/rune/pen.js` | the trace collected as points (same grain stream) so a stroke can stop part way; inking by order and length; wiped fills; `text`, `glyph`, `mark`, `measure` |
| `spark`, `leaf`, `rose` in `lib/folio.js` | `skills/rune/assets/illustration/ornament.js` | drawn with the quill; options for pigments |
| `disk`, `spire`, `star` in `lib/folio.js` | `site/rune/art/landscape.js` | sizes as parameters; `star` breathes with `t` |
| `initial` in `lib/folio.js` | `skills/rune/assets/illustration/initial.js` (the frame rings and the diamond chain) | any letter, set in Source Serif 4 and inked as a glyph |
| `scripts/measure.py` | `skills/rune/scripts/measure.py` | none |

## Taken (method, rewritten in this skill's words)

The look (`references/LOOK.md`) from Rune's `SKILL.md`, `references/drawing.md` and `references/review.md`: the line
widths, the pigment-by-material table, the treatments, the plate readings. Stable ink and actions tied to state from
`references/motion.md` ("bind texture to the part", "burst a few tapered ink marks in the impulse direction").

## Not taken

Rune's subjects and art: the red dragon, the moon moth, the chapel lantern, the rose initial R, the mouse of Bellpath,
the cat in the submarine, the astronomer, the six rulers, the Briar King, the plates themselves (linked, not copied).
The game shell (`stage.js`, `controls.js`) and the games — this skill makes films and live pages, not games. Rune's
skill text, README and site.

## This skill's own

The folio as a film: layers inked in time on one scribe's clock, the nib, the frame / vine / iris / bell / daisy / arch /
water / reed / slab / ripple / burst kit, the engine with `seek(t)`, the creature contract with marks, IK and springs,
the cast sheet, `check.mjs` (with the principles meter), `render.mjs`, `new-folio.mjs`, the owl starter and the heron.
The prose in both folios is written for this skill.
