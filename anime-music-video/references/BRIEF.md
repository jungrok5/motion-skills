# BRIEF — the template (copy to the project as BRIEF.md and fill it before any code) and the rubrics

```
TITLE        Japanese · English            (e.g. 灯せ · Light It)
LOGLINE      one sentence: who, what threatens the thing they love, how they win it back
TOPIC        the user's words, verbatim

SONG         key · BPM (150–175) · bars (24–48) · the section plan with bars and styles
             chords, one per bar
             every line: bar · voice · Japanese · English · mora:pitch:eighths

CAST         for each character (original — no existing anime's design):
             name · age · height (m) · MASS (light / medium / heavy → timing) · silhouette (hair, one shape that reads in black)
             palette (skin, hair, eyes, top, bottom, shoes, the trailing thing: scarf / tails) · light they are seen in
             IDLE: how they breathe and shift · what they carry (a prop that swings late)
ANTAGONIST   not a person: a creature, a weather, a machine — its 2D module, its colour, how it moves (with weight),
             how it is beaten (burns, shatters, scatters)
WORLD        the set(s) in metres · sky palettes per section · weather · the magic and its colours

SHOT TABLE   shot · bars · section · camera · who · POSE / GAZE · ANTICIPATION · ACTION · RECOVERY · events · impacts
             (shots add up to exactly the song's bars; big hits on downbeats)

ON SCREEN    the kanji written on (add GLYPHS for new ones) · the sound lettering · the title card
MUST NOT     look like an existing anime / use its names, crests, techniques or songs · put lyrics in the picture
```

## Cast rubric (score the cast sheet PNG; every line must be yes)
- Front, ¾, side and back read as the same person **both ways**; head, chest, pelvis and feet face one way.
- In ¾ and side views the near shoulder and hip are in front; the far eye is narrower; ears sit toward the back.
- No knee bends forward, no elbow backward; no limb stretched or shrunk; feet on the ground.
- The silhouette in black is recognisable (hair, scarf/tails) and differs from the other characters.
- The expressions read at thumbnail size: smile, laugh, sad, cry, fear, angry, shout.
- The motion row: the idle breathes, the stepped turn keeps its pivot foot still (cast.mjs prints the cm), the strike
  winds up first and settles after, both ways.

## Still rubric (score `render.mjs --stills` at each hit and each section change; 0–2 each, ship at ≥ 16 of 20)
1. Reads as TV anime at a glance (ink, two tones, rim, painted set) — not vector clip-art.
2. Silhouettes clear; the subject is where the eye goes first.
3. Bodies possible: no twisted torso, no backwards joint, no face on the back of a head ("did the neck turn or the body?").
4. Weight: nothing floats or slides; a hit has a wind-up before and a settle after (look at neighbouring stills).
5. The light of the shot colours everyone in it (lantern, fire, rain …).
6. Effects are flat shapes on twos; impact frames are frames, not fades.
7. The set holds one perspective; the camera height is honest.
8. The cut lands on the music (check `shotAt` against the bar grid) and each section looks like its kind.
9. On-screen lettering is whole (no lost strokes), the kanji written in stroke order.
10. Nothing from an existing anime; no real words on signs; lyrics only in the subtitle track.
