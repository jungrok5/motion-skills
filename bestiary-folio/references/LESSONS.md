# Lessons

Problem → cause → fix, from building the skill (2026-12). Add to it.

- **The strike's head pointed down while the neck went flat.** The head's angle was added to the neck's, so every neck
  change turned the bill. → `hd` is the bill's own angle (0 = level, + = up); the neck only carries the head's position.
- **"Anticipation 0 %" though the heron clearly coiled.** The coil sank the body, which lowered the bill — the same
  way the strike goes. Anticipation is measured at the working end, along the move. → The heron draws itself *up and
  back* before it strikes down (≈ 9 %). Check the working end's path, not the pose.
- **Recovery started at full speed** (meter: 79 % speed jump). `out3` from a hold leaves at peak speed. → `inOut` out
  of a hold; `out`/`snap` only *into* a pose; `in` into a contact.
- **Overlap 0 s.** Every channel's keys left the hold on the same frame. → Hold keys per part a few hundredths apart:
  body 16.26, neck 16.32, head 16.36.
- **Follow-through 0 s on the owl's tufts.** The mark sat on the head, outside the tuft's spring rotation. → Put a
  follower's mark *on* the springing part.
- **The rig's `back` ease folded the wing past rest** (a joint-range FAIL). → `inOut` into a rest that sits on a limit.
- **The nib vanished half the time.** It rode only edges, and a fixed number of strokes "in flight" left gaps at the
  ends of a layer and between a line and its filler. → Inking became one scribe's clock weighted by stroke length;
  the nib rides the pigment's wipe front too; written lines use `one: true`.
- **The water was a dark block** and the page stopped reading as paper (Rune's plates are 52–85 % pale). → Water is
  strokes on paper that thin toward the viewer, plus the moon's broken reflection; `check.mjs` asks ≥ 45 % pale.
- **The pointed arch looked round.** Cubic handles made a horizontal tangent at the apex. → Sample the true arcs (an
  equilateral arch: two arcs of radius = the span).
- **A cached layer drew NaNs.** Still layers are cached with `t = Infinity`. → A `still` layer must not use `t`; a live
  one guards with `Number.isFinite(t)`.
