---
name: flash-step-arena
description: Make a one-touch flash-step action game for the browser — tap to blink-cut through everything on a line, hold to form seals (or breaths) and release an elemental jutsu, fill the gauge for an ultimate where echoes of the hero take their marks and fall them all with one sheathe — in a lit, wet stone arena at night with AAA-style effects: a screen-space fluid (fire, chakra, smoke) that bodies push aside, a per-pixel lit flagstone floor with reflections, impact frames and hit-stop, bloom. A rigged cel-shaded hero with trailing scarf, coat and hair; string-puppet foes in four kinds that telegraph before they strike; waves; a bot that plays it; synthesised sound. Drawn entirely in code (WebGL2 + Canvas 2D, no models, no sprites); outputs a live page that runs on phones and a 1920×1080 MP4 with sound. Give it a topic and it designs the hero, the three powers, the foes, the waves and the arena. Use for "ninja action game", "one-touch slash game", "dash slash game", "thunder breathing style game", "anime sword game in the browser", "make my game look AAA", or "나루토처럼 / 닌자 액션 게임", "번개의 호흡처럼", "일섬 게임", "탭하면 베는 게임", "이 게임 고퀄리티로 다시 만들어줘", "이 스타일로 ○○ 게임 만들어줘". Source — made from https://x.com/r4nM4_64/status/2121168371509322107?a=Y3g-aKj_4LARu2_WHnY&s=19 and https://x.com/aimikoda/status/2126611775206387867?a=jLv9UfoAOQg7B3VJzow&s=19, with the owner's own game 霹靂一閃 Thunder Breathing v30.
---

# flash-step-arena

A one-touch arena action game, the kind where one tap blinks the hero through a line of enemies and they fall a beat
later: tap or swipe to cut, hold to form seals and aim an elemental jutsu, and a gauge that fills into an ultimate —
echoes step out of smoke, each blinks to its marks, a stillness, the sheathe, and everything marked falls at once on
an impact frame. It is a real game (waves, foes that telegraph and strike, HP, a chain counter, game over), with a
bot that plays it for demos and renders. Everything is code: a WebGL2 screen-space fluid for fire, chakra and smoke
that the bodies push and the camera carries; a ray-cast wet flagstone floor lit by the moon, lanterns, the blade and
the powers, reflecting the bodies; a rigged hero (IK limbs, trailing cloth and hair, planted feet that step), wooden
string puppets that split along the cut; bloom, impact frames and a grade; every sound synthesised.

Made in this repo from three sources. The owner's own game 霹靂一閃 Thunder Breathing v30 (a 2D canvas game made
with Gemini: tap = dash slash, hold = charge, 六連 ultimate, zombies on hanji) gave the controls and the rhythm. rAnMA
(@r4nM4_64) on X — https://x.com/r4nM4_64/status/2121168371509322107?a=Y3g-aKj_4LARu2_WHnY&s=19 — a 2.5D fluid that
runs on a 2D plane yet interacts with 3D objects, gave the fluid that bodies push. Kōda (@aimikoda) on X —
https://x.com/aimikoda/status/2126611775206387867?a=jLv9UfoAOQg7B3VJzow&s=19 — "Playing with sabers [013]", glowing
blades with floor reflections and streaks of light, gave the blade light. The worked example `examples/shun`
「瞬 · SHUN」 is an original masked ninja (asked for as "Naruto, like thunder breathing": the genre's hand seals, clones and
fire jutsu, none of its characters or names) cutting through puppets in a lantern-lit court; the template
`templates/design.js` 「雷 · RAI」 is a lightning ronin in a rain-slick shrine yard.

**Fixed (the style)** — the controls (tap / swipe = blink cut along the line, hold = seals → aim → release, full gauge
= ultimate); the order of every power (anticipation → the act → follow-through); a high three-quarter camera over a
lit stone arena at night with reflections; power as light and air (one power colour, one element colour, the fluid);
telegraphs before every foe attack; impact frames, hit-stop, shake; glyphs for names and seal beats; the HUD layout
and the repository's address on rendered frames; planted feet, stepped turns, breathing idles; the look in
references/LOOK.md.

**Designed per topic** — the hero (build, hair, coat, scarf, band, mask, weapon and grip, colours, poses); the three
powers (names, glyphs, timings, the element — fire or lightning —, the seal beats, ranges, the number of echoes); the
foes (what they are in the topic, their colours, the four kinds' numbers, weapons and poses); the waves; the arena
(slabs, wetness, rain, moon, lanterns, leaves, fog, grade); every word on screen; the palette.

## What's in this folder
| path | what |
|---|---|
| `lib/engine.js` | `createGame(DESIGN, { root })`: state, input, powers, foe AI, waves, the bot, the layers, HUD, sound log, the contract |
| `lib/gpu.js` | WebGL2 fluid (heat · charge · smoke, obstacles, camera shift) and compositor (lit wet floor, reflection, emissive ramps, bloom, impact, grade) |
| `lib/fighter.js` · `lib/puppet.js` | the hero's rig (IK, cloth, hair, scarf, band, mask, weapons, `LIM` limits, `fighterLive`) · the puppet foes |
| `lib/gait.js` | planted feet that step (turns, walks, landings), in metres |
| `lib/fx.js` · `lib/audio.js` · `lib/core.js` · `lib/cam.js` | effect helpers · synthesised sound + offline render · rng, noise, vectors, IK · the camera |
| `examples/shun/` | the worked example: `BRIEF.md`, `design.js`, `index.html` |
| `examples/cast/` | the cast sheet: the hero at 8 angles in every pose, motion rows (idle breath, stepped turns, the cut, both ways), every foe kind in every pose; `?design=` |
| `templates/` | `design.js` (「雷 · RAI」, commented), `BRIEF.md`, `index.html` |
| `scripts/new-game.mjs` | start a project (template or `--from shun`) |
| `scripts/check.mjs` | loads clean · the bot plays · deterministic · every power and foe · body limits · feet · teleports · idle · anticipation · cast · sound · no `Math.random` |
| `scripts/render.mjs` | stills, a contact sheet, consecutive frames, or the MP4 with sound |
| `references/` | **BRIEF** (template + review) · **LOOK** · **KIT** (design fields, API) · **QA** (every fault found) · **LESSONS** |

## Project layout (what you create)
```
my-game/
  BRIEF.md     the topic written into the brief (references/BRIEF.md) — written first
  design.js    hero · powers · foes · waves · arena · text · palette (references/KIT.md)
  index.html   the game (imports ./lib/engine.js and ./design.js)
  cast.html    the cast sheet for this design
  lib/         a copy of the skill's lib/ (new-game.mjs) — not edited by a topic
  out/         stills, sheets, frames, the MP4 (not committed)
```
Run every script from the project root, e.g. `node <skill>/scripts/check.mjs index.html`. The page is an ES module:
open it through a server (`python3 -m http.server`).

Requirements: Node + Playwright Chromium, ffmpeg. No npm install, no network. A browser with WebGL2 (phones included).

## Workflow
1. **Topic → brief.** Fill references/BRIEF.md from the user's topic and save it as `BRIEF.md`: the world, the hero
   (silhouette, mass, idle), the three powers (names, glyphs, element, beats, timings), the four foe kinds as things
   of the topic's world, the waves, the palette, every word on screen, the sound, MUST NOT LOOK LIKE. If the user names
   an existing work ("like Naruto"), take its genre (hand seals, clones, a fire jutsu, masked ninja) and design an
   original cast — no names, costumes, signs or moves from it.
2. **Start the project.** `node <skill>/scripts/new-game.mjs my-game` (or `--from shun`). Rewrite `design.js` from the
   brief: every field, not a recolour. New hero poses go in `hero.poses`, new foe poses in `foes.<kind>.poses`.
3. **Cast sheet first.** Open `cast.html`: the hero at 8 angles (front, back, both sides) in every pose, the motion rows
   (idle breath, a stepped turn each way, the cut each way), each foe in every pose. Score it with review rows 2, 6, 7
   (references/BRIEF.md) and fix poses until `window.limits` is empty ("limits: ok" under the sheet).
4. **Check.** `node <skill>/scripts/check.mjs index.html` — the bot plays 45 s; it must end `all checks passed`.
   Feet, joints, teleports, the idle, anticipation, coverage of every power and foe kind, determinism, sound. Run it on
   two or three seeds (`--seed 11`): each seed is a different game.
5. **Look.** `render.mjs index.html --sheet 12 --w 1280 --h 720`, then `--frames 20 --at <t>` around every power and
   look at the frames at full size, in order (review rows 3, 8, 9). Fix and look again; never judge from the sheet alone.
6. **Play it** on a phone-sized window (`?q=low`) and a desktop one; tap, swipe, hold, the ◎ button.
7. **Render.** `render.mjs index.html` → `out/<name>.mp4` (60 s, 1920×1080, sound) — show the owner stills or a
   low-resolution preview first. Changed only the sound? `--resound out/<name>.mp4` swaps the track in.
8. Write every new fault into references/QA.md (how it showed, cause, what catches it, fix).

## Rules
- **Design per topic.** A new topic gets its own hero, powers, foes, waves, arena and words, written from its brief.
  The template and the example are examples of the style, never a menu; do not hand a topic a recoloured RAI or SHUN.
- **One style.** New pieces keep the grammar: the controls, anticipation → act → follow-through, power as light and
  fluid, telegraphs, the lit wet arena, glyphs, the HUD.
- **Original casts.** No characters, names, costumes, signs, jutsu or breathing-style names from existing works, even
  when the user names one; take the genre, not the property.
- **A topic never edits `lib/`.** Everything topic-specific is in `design.js`; a needed engine change goes into the
  skill (with a check), not into a project's copy.
- **Deterministic.** All randomness from the game's rng (`R0`) and the seed; `Math.random` only in `audio.js`'s noise.
  The state never depends on drawing (`sim()` and `step()` give the same game).
- **Bodies.** Joints stay in `LIM` (lib/fighter.js); planted feet never slide (≤ 2 cm, ≤ 1 cm a tick); turns are stepped;
  a body moves fast only with its feet released (a blink, a lunge, a knockback); the pelvis sinks before a leg
  overreaches; every idle breathes; every foe attack has a windup ≥ .2 s with a telegraph; the dash has a prep and a
  recover; heavy foes are slower and longer in every phase.
- **Effects are light, never a white screen.** The aura, the jutsu and the blade glow stay readable at their peak;
  only the ultimate's impact frame goes white (inverted, two frames). Particles live by the time they were born.
- **Words** on screen are English; replies to the owner are Korean.
- **Check before showing.** `check.mjs` passes; consecutive frames have been looked at; faults go into QA.md.
- No generated motion, images or sound: this skill is code-only.

## Contract
`createGame(DESIGN, { root })` builds the game in `root`. `window.game`: `step(frames, sub)`, `sim(seconds)`,
`update()`, `frame()`, `reset(seed)`, `hashState()`, `limits()`, `motion()`, `sound()`, `audio(from, seconds)`, `G`,
`D`, `IN`. `window.__ready`, `window.FPS = 30`, `window.DURATION` (`?dur=`, default 60). `?demo=1` (the bot plays),
`?render=1&w=&h=` (frame-stepped), `?q=low|med|high`, `?seed=`. Details: references/KIT.md.
