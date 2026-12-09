# KIT — the design file and the engine

A game is `createGame(DESIGN, { root })` (lib/engine.js) with one design object (`design.js`, default export).
Everything topic-specific lives in the design; the engine is the style. A topic never edits `lib/`.

## The page

```html
<div id="game"></div>
<script type="module">
import DESIGN from './design.js';
import { createGame } from './lib/engine.js';
createGame(DESIGN, { root: document.getElementById('game') });
</script>
```

Query options: `?demo=1` (the bot plays) · `?render=1&w=1920&h=1080` (frame-stepped, for render.mjs / check.mjs) ·
`?q=low|med|high` (fluid grid, dye, pressure iterations, pixel ratio, reflection size; phones default to low) ·
`?seed=N` · `?dur=60` (window.DURATION).

Controls: tap or click = Flicker Cut to that point (through everything on the line) · swipe = cut along the swipe ·
hold (≥ `powers.charge.hold` ms) = form the seals, drag to aim, release = the jutsu · the ◎ button or Space = the
ultimate when the gauge is full · R = new game. A title screen plays the bot behind it until the first tap.

## design.js

| field | what |
|---|---|
| `seed` | the bot's game (`?seed=` overrides) |
| `title` `{ kanji, name, sub }` | the title screen |
| `mark` | the repository's address, shown on every rendered frame |
| `text` | `start help hint wave kills combo over` — every word on screen (English) |
| `palette` | `chakra` (the hero's power colour: streaks, aura, ult) · `fire` · `spark` · `danger` (telegraphs) · `string` · `ember` · `dust` |
| `hero.hp` | hit points (pips) |
| `hero.design` | the fighter (lib/fighter.js): `build` (scale and bone lengths), `hair` (`style` messy · long · tied · bob · cropped, `bangs`, `col`, `tie`), `coat` (`len panels collar collarCol layers rag`), `sash`, `scarf` (`len col side`), `band` (headband: `col tails len`), `mask` (`col top`), `weapon` (`kind` katana · odachi · spear · twin, `len curve guard`), `skin gloves face ink cloth rim accent`. `false` removes a piece |
| `hero.poses` | named poses that replace the engine's (whole). Reverse grip: `by ≈ 3`. Needed names: `idle ready crouch dash slashEnd seal0 seal1 seal2 sealHold jutsu hurt down sheathe0 sheathe` (missing ones come from `POSES` / `GAME_POSES`) |
| `powers.dash` | `name glyph prep blink recover range min width smoke` — the blink: prep (anticipation) → blink (the body crosses the line) → recover (skid, follow-through) |
| `powers.charge` | `name element ('fire' | 'lightning') seals[] sealT levelT hold slow dur[3] len[3] from ('hand' | 'blade')` — one glyph per seal beat, three levels, `slow` = world time while held |
| `powers.ult` | `name glyph clones` — echoes that take the marks in turn, then the sheathe |
| `foeLook` | the puppets' colours: `wood woodDark lacquer cloth clothDark paper glyph iron edge accent` |
| `foes.<kind>` | `hp speed range band windup strikeT lunge reach recover cool gauge mass radius swing spawnMin keep attack ('strike' | 'smash' | 'throw') projSpeed look { build, colours } weapon poses { foeStance foeWindup foeStrike foeHit foeLand foeHang … }` |
| `waves(n)` | `{ kind: count }` for wave n |
| `arena` | `radius camPitch camDist camFov camYaw maxAlive spawnGap lanterns lanternCol lanternI lanternLook { stone } leaves leafCols grove groveCol bloom exposure lift gain floor { … }` |
| `arena.floor` | `slateA slateB grout amb ambK moon moonK moonDir fog wet puddle rain rowH arenaR fire0 fire1 ch0 ch1` |

Pose numbers are root-local (metres × the body's scale): `py` pelvis height, `lean arch side hipYaw twist`, feet
`lfx lfy lfz rfx rfy rfz lft rft`, the weapon hand `gx gy gz`, blade yaw / pitch `by bp`, the free hand `lhx lhy lhz`,
`both` (two-handed, `ls` = left hand along the handle, negative toward the pommel), head pitch `hp`.

## lib/

| file | what |
|---|---|
| `engine.js` | `createGame`: state, input, powers, foe AI, waves, the bot, drawing (base, reflection, emit layers), HUD, sound log, the contract |
| `gpu.js` | WebGL2: a stable-fluid sim in screen space (heat · charge · smoke, bodies as obstacles, follows the camera) and the compositor (ray-cast wet flagstone floor with moon and up to 16 point lights, planar reflection, emissive ramps, bloom, impact frames, grade) |
| `fighter.js` | the hero's rig: IK legs and arms, cloth chains sampled from the pose history, hair, scarf, band, mask, weapons, `limitsOf` (LIM), `fighterLive` (pose history pushed every tick) |
| `puppet.js` | the foes: wooden capsule limbs, ball joints, a barrel torso with bands, tabard, a talisman head; cut halves |
| `gait.js` | planted feet: a foot stays where it was planted until it steps (an arc); turns are stepped; a foot left too far behind hurries the other down; works in metres (`scale`) |
| `fx.js` | emit-layer helpers (glow lines, ribbons, blade sweeps, arcs, rings, glyphs, focus lines) and base-layer ones (shadows, decals, debris) |
| `audio.js` | every sound synthesised (no samples); `renderAudio(log, seconds)` plays the game's sound log offline → WAV |
| `core.js` · `cam.js` | rng, noise, easing, vectors, IK · the camera (`view`) |

## The contract (window.game)

`step(frames, sub = 2)` (two 1/60 ticks and one draw per frame) · `sim(seconds)` (ticks, no drawing — the state
never depends on drawing) · `update()` · `frame()` · `reset(seed)` · `hashState()` · `limits()` (every body's joints)
· `motion()` (every body's root, act and feet: planted point vs ankle) · `sound()` · `audio(from, seconds)` (base64
WAV) · `G` (the state; `G.stats` counts powers, kills, spawns) · `D` · `IN` (the inputs). `window.__ready`,
`window.FPS = 30`, `window.DURATION`.
