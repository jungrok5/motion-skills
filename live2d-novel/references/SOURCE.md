# Sources — what came from where

The skill was made in this repo after reading three Live2D-from-AI projects. Nothing was copied from langcore; from the
two MIT projects the methods were re-written here (no file is a copy), with the numbers credited where they are used.

| project | licence | what this skill takes |
|---|---|---|
| **live2d-forge** — Peng Xiao, https://github.com/pengx17/live2d-forge | MIT © 2026 Peng Xiao | The acting director's grammar: a breath that is not a sine (inhale 32 % · hold 10 % · exhale 46 % · pause 12 % of 4.2 s), blinks drawn as frames (half → closed → half), micro-saccades every 1.8–4 s, the eyes leading and the head following, everything seeded. `lib/acting.js`. |
| **koma-rig** — haskaomni, https://github.com/haskaomni/koma-rig | MIT © 2026 haskaomni | Cutting one painting into parts by asking an image model for each part on a flat background; registering every part back onto the master; hair, hems and accessories as damped pendulums driven by the motion of what they hang from (the frequency / damping table in `lib/physics.js`); an idle that never stops. `scripts/cut.py`, `lib/physics.js`. |
| **langcore-live2d-studio** — Misakago, https://github.com/Misakago/langcore-live2d-studio | AGPL-3.0 (code), CC BY-NC-ND (art) | Read for methods only, no code or art taken: every part has a role and something it is attached to; an expression is a set of part states, not a new drawing of the whole face; the mouth is driven by the speech. These shaped `rig.json` (role, group, state) and how expressions are cut into eyes and mouth parts. |

What is this repo's own: the Varco3D job list and prompts (in-place edits for lids, mouths, expressions; isolations for
hair, body, face), the keying with contour despill and magenta-hue suppression, the eye clip, the under-chin fill and
neck hinge, the residual fix layers and restack QA, the head-as-a-ball mesh warp, holds timed by distance with
anticipation and overshoot, syllable lip flap on threes, the soft joint limits, the novel player, stage and checks.
`lib/principles.js` is copied from this repo's `principle-pass`.

Varco3D (https://3d.varco.ai) paints every character and place; its takes are referenced by URL in each example's
`assets.json` and are not committed. Fonts: Cinzel and Nunito, SIL Open Font License (`fonts/`).
