# Film QA — faults found, and what catches them

Every fault seen in a vlog-shorts render: how it showed, the cause, what catches it now, the fix. A fault found once
does not come back — if a machine can see it, it is in `check.py`.

| fault | how it showed | cause | caught by | fix |
|---|---|---|---|---|
| caption under the Shorts buttons | a one-line quote ran to x 0.90 at y 0.7 | caption width allowed 900 px | `check.py` safe zone (ink boxes, not padding) | shrink to 820 px; check fails past 0.90 W below 0.52 H |
| title over shot 2 | title card visible on the bus shot | `title.until` > shot 1 length | storyboard | shot 1 `len` ≥ `until` |
| stepped whip | double image, edge wrapping in mid-whip | 7-tap `np.roll` blur | frames at full size around the cut | running-sum box blur |
| whites turned black | the latte cup and every highlight black in the player preview | the fast colour look's saturation step in int16: (255 − y) × 307 overflowed | `check.py` looks (a grey ramp stays in order, white stays white, every look × gamma) | int32 |
| slowed "monster" voice after sending | over KakaoTalk the voice played deep and stretched | AAC at 96 kHz (`loudnorm` upsamples; no output rate given) — the messenger re-encoded it as 48 kHz | `check.py` format: audio must be 44.1 / 48 kHz | `aresample=48000`, `-ar 48000` after `loudnorm` |
| narration drift | film length changed between renders | unseeded TTS noise | `check.py` duration vs timeline | seeded per line |
| muddy dim shots | the cutting footage dark next to daylight | phone exposure indoors | storyboard | `grade: auto` |
| stickers too small | sparkle / label barely visible at phone size | default size 130 px, label text 0.3 | storyboard | default 170 px, label text 0.42 |
| flicker | — (none seen) | an overlay that pops for one frame | `check.py` flicker (a jump answered by the opposite jump, away from cuts) | — |
| black / frozen frames | — (none seen) | a short clip under a long line | `check.py` black / frozen | clips stretch (`rate` down to 0.5) instead of freezing |
