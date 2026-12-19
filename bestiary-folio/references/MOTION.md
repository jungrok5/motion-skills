# Motion — inking, waking, one act

Read the repo's `references/MOTION-QUALITY.md` and `references/ANIMATION-PRINCIPLES.md` first. This skill is
**code-keyed**: no generated or downloaded motion; the moves are keyed by hand with `lib/principles.js`.

## 1. The inking (0 → the wake)

- **Order is the story.** Frame → border → initial → rubric and words → vignette (disk, arch, far bank, ground,
  plants) → the creature → stars. Overlap neighbours a little; never ink everything at once.
- **One scribe's hand.** Inside a layer shapes ink in the order they are drawn, each taking time in proportion to its
  length on the page. Edges first (`lines: [0, .6]`), pigment second (`fills: [.4, 1]`), wiped in along the pencil's
  diagonal. Written lines use `one: true` (a line, then its filler, then the next line).
- **The nib** rides whatever a `nib: true` layer is writing — the stroke's end, or the pigment's wipe front — and is
  gone once the page is inked (`check.mjs` → nib).
- **Draw the creature back to front**, as a scribe would: far leg, body, neck, head, wing, near leg. It is asleep while
  drawn (eyes shut): it wakes when its last stroke lands.

## 2. Stable ink

- `q.seed('<part>')` at the start of every part, every frame: the grain is bound to the part and turns with it.
- Give separately animated details their own seed and their own shapes so a blink cannot change the outline of a wing.
- **Never skip a shape** (inking counts them): draw a closed lid at zero height, an absent fish only inside a branch
  that is the same on every frame of a layer's inking — the creature's props appear after the wake.
- Layout randomness is seeded by name (`seeded('reeds')`), never `Math.random`; nothing reads the wall clock.

## 3. The rig

- Local px, origin on the ground (or perch) under the body, `y` up negative. `pose(t)` returns every channel and any
  derived points (IK, springs); `draw(q, pose, t)` only draws.
- **Joint ranges as numbers** in `actor.lim`; `check.mjs` fails a frame outside them. Legs are two-bone IK with the bend
  side fixed (a bird's heel bends back; a quadruped's front wrist folds back, hind hock forward — CONTRIBUTING.md).
- **Planted feet:** the feet are constants of the pose (IK reaches them); `planted` lists them for the meter.
- **Marks** (`q.mark`) at the root, head, the working end (bill, beak, wing tip), a follower (crest, tuft) and each foot:
  the meter reads exactly what is drawn.
- **Cast sheet:** `cast: [{ label, t }]` — rest, the anticipation, the big move, the recovery; `render.mjs --cast` draws
  each as drawn and mirrored. Score it before the beats.

## 4. The act — story keys, then the principles pass

1. **Story keys** (pose to pose): rest → the gather → the act → the hold → the recovery → rest.
2. **Timing:** weight sets it — a tall light bird waits long and strikes in ~0.2 s; a heavy beast takes twice as long
   both ways (`timeFor`).
3. **Anticipation:** before the act the working end moves *the other way* (the heron draws its head up and back before
   striking down; the owl sinks before it rises). The meter wants ≥ 4 % of the move, measured at the working end.
4. **Ease:** never start at full speed. `in` into a contact (the strike accelerates all the way in), `inOut` out of a
   hold; `snap` only *into* a pose. The meter fails a speed jump over 35 % of peak in one frame (impacts excepted).
5. **Overlap:** the body leads, the neck follows, the head arrives last (0.03–0.1 s apart); one wing before the other.
6. **Follow-through:** plumes, crests, tufts, ears, tails on `dynamics()` springs of the head's angle and the body's
   height — and their marks *on* the springing part.
7. **Secondary:** breath (2.6–3.2 s), blinks (irregular, 0.15 s), the eye on the target; the scene's own life — reeds
   sway, stars breathe, each its own phase.
8. **Events by their own clock:** a splash, a ring of ripples, ink bursts start where the contact happened
   (`marksAt(folio, t)`) and live by `t − t_contact`, never by the current pose.

`node scripts/check.mjs index.html` runs the meter; every principle it can measure must pass.
