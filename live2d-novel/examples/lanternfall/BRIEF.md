# Brief — The Last Ferry of Lanternfall

The worked example, filled from references/BRIEF.md. Original story, characters and places.

```
Title:            The Last Ferry of Lanternfall
Logline:          On the night the last ferry leaves a sky harbor, its young lamp keeper is handed a letter sealed
                  with her mother's mark by a courier who flew in late.
The turn:         the letter (41.8 s), then the forty-second lamp (75.5 s): the harbor goes blue and lets its
                  lanterns go.
Length:           125.3 s in render mode; 23 beats on the render path.

Cast:
  seren  Seren, 19, keeper of the sky harbor's lamps
         look:      long ash-blonde hair to the waist, one braid on her left tied with a teal ribbon, two slim side
                    locks, bangs above the brows; teal eyes; navy and ivory captain's coat with gold buttons and trim,
                    short capelet, white high-collar blouse with a teal ribbon, belt with a brass lantern charm
         palette:   navy, ivory, gold; name plate #7fd6cf
         wants:     to keep the pier lit and not hope about her mother
         acting:    idle calm; gestures sigh, startle, tilt, down, up, nod;
                    expressions sad, surprised, pout, shy, happy
         accessory: none (the braid and side locks swing)
         height:    1190 px; seed 11
  kael   Kael, 20, a wind courier between sky islands
         look:      messy short dark-navy hair with one teal streak, bangs above the brows, aviator goggles pushed up;
                    amber eyes; long white scarf with both ends down the chest, olive flight jacket with brass buckles
                    and a fur collar, satchel strap, fingerless gloves
         palette:   olive, white, brass; name plate #ffb35c
         wants:     to deliver the letter, and then not to leave
         acting:    idle restless; gestures lean, nod, tilt, laugh; expressions happy, sad, surprised, pout, shy
         accessory: the scarf (acc_scarf, swings from the chest)
         height:    1230 px; seed 29

Places:
  harbor  a sky-harbor pier at dusk: lamp posts along the rail, a moored airship ferry, cloud sea below;
          near = the pier and posts on magenta sky, far = sky and clouds with the far islands; light from the low sun
          on the left
          variants: night (same pier, blue hour, every lamp lit, sky lanterns rising)
          presets: DUSK (warm rim from the left, bloom 0.42, motes) → NIGHT (cool rim, blue tint 0.45, stars,
                   lanterns), wind 150
  deck    the ferry's open deck at night: rail, rigging, a lantern on a post; far = the harbor's lights falling
          behind and lanterns rising
          variants: none (NIGHT preset), wind 240

Choice:           "The letter" — Open it now / Keep it for the crossing. Open: she reads it on the pier ("She's coming
                  home. On this ferry."), shy; on the deck she rereads it. Keep: she waits for the sky; Kael invites
                  himself along ("It is now."), and on the deck she breaks the seal and reads it aloud.
Render path:      keep (story.path); the live page lets the reader choose.

Beats (render seconds, keep path):
  0.7–5.3     title card over the harbor at dusk
  5.5–13.1    narration: the last ferry, someone keeps the pier lit
  13.1–23.5   Seren enters looking down; "Forty-two lamps. Forty-one lit." (sigh, looks along the rail);
              thought about her mother (sad, looks down); camera eases in to 1.08 on her
  23.8–28.3   narration: a gust, a courier; Seren startles toward the right, surprised; Kael slides in from the right
  28.6–41.6   Kael leans in, asks about the ferry; Seren tilts, pouts: "So, no."; Kael nods, happy, holds out the letter
  41.8–57.2   narration: the blue wax seal; camera in to 1.12 on Seren; "Where did you get this?" (surprised, resets);
              Kael, sad and tilted: "She said you'd be angry, too."
  57.5–60.6   choice: The letter
  61.4–75.3   keep: Seren sighs, sad; Kael happy and nodding; she pouts, tilts; he laughs: "It is now."
  75.5–84     both reset, she looks up; 8 s crossfade to night (light, grade, fx), camera drifts up;
              "She lit the forty-second lamp, and the harbor went blue."
  84.6–93.9   fade to the deck, both back on; narration: the harbor lets a light go with every last ferry
  94.2–104.6  she breaks the seal; camera in to 1.14; reads it aloud (sad, head down), then shy, looking at Kael
  104.9–118.8 Kael asks who keeps the pier lit; "Everyone. Look." (happy, looks up, chin up); camera tilts up over
              the lanterns; "She'll see it from a long way off." (nod)
  120.0–125.3 "The End"
```

## Takes (assets.json)
Seren: 14 jobs (master, back_hair, body, face, front_hair, eyes_half, eyes_closed, eyes_white, mouth_a/i/o,
expr_happy/sad/surprised/pout/shy). Kael: the same plus acc_scarf. Harbor: base, near, far, night, night_far; deck:
base, near, far. 41 picked takes at about 50 Varco3D points each, plus the redone ones.

## Scores (full-size stills; references/FILM-QA.md)
| moment | faces | edges | acting | light | type |
|---|---|---|---|---|---|
| title 3.0 s | – | 2 | – | 2 | 2 |
| first line 15 s | 2 | 2 | 2 | 2 | 2 |
| Kael's entrance 29 s | 2 | 2 | 2 | 2 | 2 |
| the choice 59 s | 2 | 2 | 2 | 2 | 2 |
| night 82 s | 2 | 2 | 2 | 2 | 2 |
| last line 117 s | 2 | 2 | 2 | 2 | 2 |
Check: PASS on both branches (cut p99 24.7 / 16.6, fringe 1 / 0 px; lip flap 6.7–10 changes a second; 12 holds, all
anticipated; hair lag 67 / 133 ms).
