# The brief

Write `BRIEF.md` in the project before any code (`templates/BRIEF.md` is the form). A painted cinemagraph is one look
held for 8–20 seconds, so the brief is mostly about the picture and its light; the life comes second and must be small.

## The look
- **Topic → place.** The form is fixed (references/LOOK.md "The form"); the topic gives the place. One small place where a light is on while the rest of the world is cool and quiet: a bus stop, a
  kiosk, a coin laundry, a pojangmacha, a bookshop window, a phone booth, a ferry ticket hut, a greenhouse, a lighthouse
  keeper's door. Say why this place carries the topic (whose light is it? who is it on for?).
- **Hour and weather.** Night is the default key (`key: 'night'`); dusk or dawn work with a warmer sky. Weather: snow
  (soft, big near the lens), rain (streaks, wet ground, drops on the lens), petals (spring night), none (then steam,
  windows and a moment carry the life). Weight: `amount` .6 light → 1.4 heavy.
- **The light.** What is lit, its colour, its kind (steady / fluo / neon / flame), where it lands (a pool on the ground
  in front, reflections on a wet street, a glow on the snow of the roof). One warm light leads; others are smaller.
- **Layers, far → near.** 3–6 layers: sky (par 0), far blocks or hills (.25–.45, blur 2–3, haze), middle (.55–.75,
  blur ~1), the subject (1), a near edge (1.3–1.5, blur 1.5–2.5). Name each, say what is painted on it.
- **Palette.** The cool key (sky top / bottom, the far colour, the ground), the warm light, one accent (a red ad, a pink
  machine, a striped awning). The accent appears once.
- **Frame.** 1920×1080 (default) or 1080×1920. The subject sits in the middle third, its base about two thirds down; the
  ground in front of it is where the light lands, so leave room for it.

## The life
- **Always moving:** the weather in four depths; small: a breathing glow, a drum, a sign, steam, rain rings.
- **Moments** (2–4 over the film, at least two kinds): a tube stutters, windows switch, snow slides off a ledge, a car's
  light crosses, a gust leans the snow. For each: time, what happens, the anticipation (the tremble, the stutter) and
  the settle (the puff, the hold).
- **Camera:** held (it breathes), a slow push (≤ ×1.08 is plenty) or a pull back. Eased from rest to rest.
- **Duration** 10–16 s; a loop 8–12 s (`loop: true`, no push).

## Words
Kicker (place · weather · hour), title (2–4 words), caption (one line, who the light is for). English on screen unless
asked otherwise. Held from ~3.5 s before the end; `words: false` for the painting alone.

## Stills review (answer in BRIEF.md from rendered frames, tick only when true)
1. Beside the source frame at the same size: the same form (low 3/4, blocks leaving the frame, no sky), the same hand
   (rough, crisp, not foggy), the same light on snow? Does it read as the same painting with another topic?
2. Does the light land the way the source's does — on a bank of snow with height (lit top, bright crest, a glow
   through the lip, a shadowed front), stopping short — not a soft glow or a flat field reaching far?
3. Is the subject the brightest, clearest thing, sitting where the eye lands first?
4. Does depth read? Far layers softer and hazier, the weather bigger and faster towards the lens.
5. Is the weather the right weight — present in every part of the frame, never hiding the subject?
6. Is every moment of the film alive (something moves in every second) and still calm (nothing jumps)?
7. Do the moments have their anticipation and settle?
8. Is anything borrowed from the starter or the example rather than designed for this topic?
9. Do the words read at phone size, held at the end, clear of the subject?
10. Would it pass for a frame of a hand-painted illustration if someone paused it?
