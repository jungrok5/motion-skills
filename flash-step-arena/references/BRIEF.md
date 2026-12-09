# The brief

Write `BRIEF.md` in the project before any code: the user's topic turned into everything `design.js` holds. Each
section below maps to a field. A topic the template does not fit gets its own hero, powers, foes and arena — never a
recoloured RAI or SHUN.

## Template

```
# <KANJI> · <NAME> — <one line: who cuts what, where>

TOPIC        the user's words, verbatim
TITLE        kanji (one glyph) · name (Latin caps) · sub (a short line in English)
WORLD        the arena: the ground (slab colours, wet or dry, puddles, row height), light (moon colour and direction,
             ambience), lanterns or other light posts (count, colour), leaves or nothing, fog colour
HERO         silhouette in one sentence; build (scale, limbs), hair, coat (length, panels, collar), sash, scarf, band,
             mask, weapon (kind, length, grip: forward or reverse), skin, cloth, rim, accent
  mass       light · middle · heavy — sets the dash prep and recover, how far the body lands past the line
  idle       how it breathes and where it looks (it turns to the nearest foe; it never stands dead)
POWERS
  dash       name · glyph · how it reads (blink, smoke, a streak) · prep / blink / recover (s) · range · width
  charge     name · element (fire | lightning) · the beats while held (seals, breaths — one glyph each) ·
             levels (1–3) · what it throws and how far · where it comes from (hand | blade)
  ult        name · glyph · how many echoes · what the stillness and the sheathe look like
FOES         per kind: what it is (in the topic's world), how it arrives, mass, speed, its attack (strike | smash |
             throw), windup (≥ .2 s, the telegraph), lunge, reach, recover, hp, look (colours, scale, weapon)
WAVES        what each wave n brings; every kind by wave 3 (check.mjs wants all of them within its seconds)
PALETTE      power colour, element colour, spark, danger (telegraphs), strings / tethers, embers, dust
TEXT         every word on screen (English): start, help, hint, wave / kills / combo labels, game over
SOUND        what each sound should feel like (the synth in lib/audio.js has whoosh, blink, ring, cut, crack, thud,
             roar, zap, seal, level, poof, taiko, gong, sheathe, boom, throw, clink, hurt, windup, land)
MUST NOT LOOK LIKE   names, characters, costumes or moves from an existing work (see SKILL.md Rules)
```

## Review — score every still and every clip

| # | question | fail when |
|---|---|---|
| 1 | Is it the topic? | the hero, foes or arena would fit any topic; a template recoloured |
| 2 | Does the hero read at phone size? | the silhouette blurs into the floor; the weapon is lost |
| 3 | Does every power read in one frame? | the charge aura or the jutsu covers the screen in white; you cannot tell dash from jutsu |
| 4 | Does each foe kind read before it acts? | two kinds look the same; an attack lands with no windup glow / telegraph |
| 5 | Weight | heavy foes move like light ones; the hero lands with no skid; a big move has no anticipation |
| 6 | Feet | a planted foot slides; a body turns on the spot without stepping; a body floats or sinks |
| 7 | Body | a joint bends the wrong way; a blade goes into the ground; head and chest face different ways |
| 8 | Light | the floor is black or flat; lanterns read as white boxes; the scene goes orange or cyan everywhere |
| 9 | Between frames (judge 20 consecutive frames at full size) | a particle pops in or out; an effect jumps; a flicker |
| 10 | Is it original? | a name, costume, sign or move from an existing work |
