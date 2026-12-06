---
name: anime-music-video
description: Make a TV-anime opening / anime music video (30–90 s) drawn entirely in code — hand-inked cel characters posed from a 3D skeleton (two-tone shading, rim light, hair locks, eyes that blink), gouache backgrounds built as 3D sets, flat-shape anime fire, black spark bolts, impact frames, a manga-page cut-in, brush-written kanji, katakana sound lettering, cut on the song's bar grid — with an original song that is also code: a synthesised singer (a glottal pulse through a tube model of the vocal tract singing Japanese morae), a band arranged from chords and section moods, and sound effects driven by the picture. Outputs a live page that plays and sings, a 1920×1080 MP4 with the song, and an English lyric subtitle track. Give it a topic and it writes the song, the cast and the shots. Use when asked for an anime opening, an AMV, an "anime OP" for a topic, a music video in TV-anime style, a fight-and-song short, or a code-only animated music video ("애니 오프닝", "애니메이션 뮤직비디오", "애니 OP 만들어줘", "이 주제로 애니 오프닝", "노래까지 코드로", "주제만 바꿔서 애니 뮤비", "anime opening", "anime music video", "AMV in code", "OP sequence"). Source — made from https://github.com/ChetasLua/noroi-iwai.
---

# anime-music-video

A TV-anime opening made of code, song included. Give it a topic ("a lantern festival in the rain", "the last train of
summer", "a lighthouse keeper's apprentice") and it writes a short song in the anime-OP shape (calm intro → warm verse →
dread build → action chorus → half-time sorrow → stop-time → the last chorus up a key → a quiet outro), an original cast
and an antagonist, and 16–24 shots cut on the song's bar grid. Every frame is `seek(t)`; the song is rendered by the same
JavaScript in the browser (♪ on the live page) and in Node (the MP4's soundtrack), sample for sample.

Made in this repo after ChetasLua's **noroi-iwai** (https://github.com/ChetasLua/noroi-iwai) — an anime opening whose
picture *and* song were both written as code. That repository has no licence, so nothing from it is copied: this skill
re-implements the *methods* it demonstrated (a song as a bar grid of mora:pitch:eighths, a sung voice from a glottal source
and a tube tract, a figure drawn from a 3D skeleton as ink and cel, flat-shape fire, impact frames, brush strokes written
by time of touch, manga panels, a picture → sound-effect map) in its own engine, and every character, song and story is
original. references/SOURCE.md lists what was learned and what was left behind. Worked example: `examples/lantern-festival`
「灯せ · Light It」 (54 s, 20 shots, 36 bars at 160 BPM).

## Fixed (the style) and designed per topic
| fixed — keep for every film | designed for each topic |
|---|---|
| TV-anime opening grammar: sections → shot types (references/STORY.md) | the story (who, what is lost, what is lit/won) |
| cuts on the bar grid (160 BPM default: a beat = 9 frames, a bar = 36), impact frames on hits, holds on twos | the song: key, chords, melody, words (Japanese morae + an English line each), BPM |
| ink + two-tone cel + rim light; figure.js proportions (7 heads) and head.js face grammar | the cast: hair locks, palette, clothes, height, mass, idle; the antagonist (a 2D creature module) |
| gouache sets built in 3D and painted once per camera; flat-shape fire, bolts, shock rings, smoke | the world: the set (streets, rooftops, shrines …), sky palettes, weather, the magic and its colour |
| the finish: diffusion, bloom, split tone, vignette, grain | sound lettering and the kanji that is written on screen (add glyphs to letters.js) |
| the song engine: voice (tube tract), band arranger, sfx from picture events, mix with duck + limiter | which sections exist and how long; which events make sound |
| English soft subtitles from the lyric lines | the title card |

## What's in this folder
| path | what |
|---|---|
| `lib/core.js` | seeded `rng`/`hash`/`noise2`, `keys`, `ease`, colour `mix`/`rgba`/`shade`, `v3`, two-bone `ik`, paths (`smoothPath`, `along`, `resample`, `trace`) |
| `lib/ink.js` | `taper` (brush line), `outline`, `cel` (two-tone fill), `rim` (union rim light), `hatch`, `tone` (screentone), `dry`, `splat`, `speedLines`, `focusLines`, `impactFrame`, `glow`, `ring` |
| `lib/cam.js` | `Cam` — a metric 3D camera (`project`, `projectPoly` clipped to the near plane, `ground`, `look`), `camAt` keyed cameras |
| `lib/head.js` | `Head` (a face projected at any yaw/pitch/roll), hair `locks`, eyes with blinks, mouths, brows; `EXPR` presets, `blendExpr`, `LIGHTS` (day dusk night fire lantern rain snow void), `drawHead` |
| `lib/figure.js` | `Fig` (a 3D skeleton drawn as ink + cel lofts; breathing; `check()` joint limits), `POSES`, `pose`/`blend`, `moves` (story keys with easing `io snap slow over hold`), `cycle('run'|'walk')` with planted feet, `turn` (stepped turn on a pinned pivot foot), `hold`, `place`; scarf / coat-tail cloth with follow-through |
| `lib/world.js` | `Set3D` (boxes with windows and signs, quads, poles, wires, lantern strings), `paintSet` (gouache through a Cam, fog), `street`, `sky`, `stars`, `moon`, `cumulus`, `cloudBank`, `haze`, `skyline` |
| `lib/fx.js` | `flame` (yellow/orange/red shapes with dark-red flow lines, on twos), `bonfire`, `aura`, `bolts`, `shock`, `slash`, `debris`, `smoke`, `rain`, `snow`, `embers`, `petals`, `motes`, `orb`; `FIRE` `BLUEFIRE` `GOLDFIRE` |
| `lib/letters.js` | `writing(text)` — kanji written on by a bristle brush in stroke order (time of touch); `sfx(text)` — katakana sound lettering; `GLYPHS` (add your own) |
| `lib/manga.js` | `mangaPage` (tilted panels slide onto paper; any drawing becomes ink + screentone), `toneify` |
| `lib/film.js` | `Film`: `plate()`, `shot(name, bars, draw, {cam, shake, tr, events, impacts, light, section})`, multiplane `g.put`/`g.at`, transitions, the grade, impact frames, lyric subtitles + SRT, live player (♪ sing, 字 subtitles), the contract |
| `lib/dsp.js` · `voice.js` · `band.js` · `sfx.js` · `mix.js` | the song: biquads, reverb, compressor, limiter, WAV · the singer (`sing`, `choir`, `VOICES`, the tube `Tract`) · the band (`arrange` by section style, `renderBand`) · sound effects (`FX`, the event `MAP`) · `song()` (parses lines) and `renderSong` (vox + band + sfx → duck → reverb → bus → limiter) |
| `templates/` | `film.html` (a commented 4-shot, 8-bar starting film), `song.js`, `cast.js`, `BRIEF.md` |
| `scripts/new-film.mjs` | start a project from the template or `--from lantern-festival` |
| `scripts/cast.mjs` | render a cast sheet page → PNG; fails on joint limits and a sliding pivot foot |
| `scripts/check.mjs` | proves the film: loads clean, draws, not blank, deterministic, rules, **bodies every frame** (joint limits, planted feet, teleports, breathing, anticipation), the song renders |
| `scripts/render.mjs` | stills, a contact sheet, or the MP4 — song rendered from `song.js` with the page's events, English subtitles muxed |
| `scripts/song.mjs` | the song alone → WAV (+ `--stems`), and a spectrogram PNG to look at |
| `scripts/voice-check.mjs` | measures the singer: vowel formants from the tract's impulse response, pitch accuracy, per-vowel loudness |
| `scripts/bundle.mjs` | one self-contained HTML file (engine + film + song inlined) that plays and sings |
| `scripts/site-demo.mjs` | copies the example and the template into the samples site (`docs/anime-music-video/demo/`) — re-run after any lib or example change |
| `references/` | **STYLE** (the look and what makes it read as TV anime) · **STORY** (song sections → shots, timing on the grid) · **SONG** (notation, voices, band styles, mixing, sfx events) · **BRIEF** (the brief template and the still rubric) · **KIT** (API) · **SOURCE** (what noroi-iwai taught, nothing copied) · **LESSONS** |
| `examples/lantern-festival/` | the worked example: `BRIEF.md`, `film.html`, `song.js`, `cast.js`, `moth.js` (the antagonist), `cast.html` (the cast sheet) |

## Project layout (what you create)
```
my-op/
  BRIEF.md   topic → story, cast (mass, idle), song plan, shot table — written first (references/BRIEF.md)
  song.js    export const SONG = song({ bpm, bars, chords, sections, lines })
  cast.js    the characters' designs (and any creature module, e.g. moth.js)
  cast.html  the cast sheet (both directions, poses, expressions, motion row) — rendered before the shots
  film.html  sets / plates → motions → shots (F.shot) → rules (F.check) → F.start()
  lib/       copy of the skill's lib/ (new-film.mjs); imported through an import map ("amv/")
  out/       stills, sheets, the WAV, the SRT, the MP4 (git-ignored)
```
Run scripts from the project root: `node <skill>/scripts/render.mjs film.html --sheet 16 --scale .5`. The page is an ES
module: view it through a local server (`python3 -m http.server`); the scripts pass Chromium the file:// flag.

Requirements: Node 18+, Playwright Chromium, ffmpeg. No network, no npm install, no GPU (Canvas 2D ~0.2–0.4 s a 1080p
frame; the 54 s example renders in ~10 min with 4 workers; its song in ~10 s).

## Workflow
1. **Topic → brief.** Copy references/BRIEF.md into the project as `BRIEF.md` and fill it from the topic *before any
   code*: the story in one line, what is lost and what is lit; the cast — each with height, **mass and how it moves**,
   its idle, its palette and silhouette, and an antagonist that is not a person; the song — title (Japanese + English),
   key, BPM, sections with bars and moods, a chord per bar, the words of every line with their English; and the shot
   table: shot, bars, section, camera, who, the beat's **pose · gaze · anticipation · action · recovery**, the events
   that make sound. Original designs only — never a character, crest, technique or song from an existing anime.
2. **Start the project.** `node <skill>/scripts/new-film.mjs my-op` (template, 8 bars) or `--from lantern-festival`.
3. **Song first.** Write `song.js` (references/SONG.md): chords per bar, sections and styles, lines as
   `mora:pitch:eighths`. Render it alone — `node <skill>/scripts/song.mjs song.js` → `out/song.wav` + `out/song-spectrum.png`
   — and look at the spectrogram (sections must differ; the voice must sit above the band) and listen if you can.
   The song's bars fix the film's length: the shots must add up to exactly `bars`.
4. **Cast sheet.** Design each character in `cast.js` (hair locks, palette, clothes, height) and any creature module, then
   `cast.html`: the turnaround **both directions** (front, ¾, side, back, both ways), the poses the film uses **facing
   right and left**, expressions, and the motion row (idle breath, a stepped turn, a big move with anticipation and
   recovery, both ways). `node <skill>/scripts/cast.mjs cast.html` must print ok; look at `out/cast.png` and score it
   (references/BRIEF.md "cast rubric"): does any body read as twisted, a knee or elbow bent the wrong way, a face on the
   back of a head?
5. **Shots.** Build sets once (`Set3D`, `street`) and paint a plate per camera; key motions as story poses first
   (`moves`), then the principles pass (references/STORY.md "motion pass"): timing on beats → anticipation → arcs →
   planted feet (`cycle`, `turn`, the same `fL`/`fR` in every key of a standing shot) → follow-through (`over`, cloth) →
   secondary (hair, scarf, lantern) → exaggeration (impact frames, camera snap-zoom on the hit). Declare every sound
   with `events` and every hit with `impacts`.
6. **Look.** `render.mjs film.html --sheet 16 --scale .5` and `--stills` at every hit and every section change. Score
   the stills with the rubric (references/BRIEF.md). Fix, render again. A wrong scale inside a scaled context, a face cut
   by the frame, lettering that lost a stroke — LESSONS.md has the usual ones.
7. **Check.** `node <skill>/scripts/check.mjs film.html` must print ok: every shot draws, nothing blank, deterministic,
   your rules, every joint within limits on every frame, planted feet do not slide, no teleports, every body breathes,
   every strike has an anticipation, the song renders without NaN or clipping.
8. **Render.** `node <skill>/scripts/render.mjs film.html --workers 4` → `out/film.mp4` (H.264 + AAC + an English
   `mov_text` subtitle track) plus `out/film.wav` and `out/film.srt`. Watch it (a contact sheet at least), then hand over
   the MP4, the live page (♪ sings in the browser) or `bundle.mjs`'s single HTML file.

## Rules
- **Design for the topic.** Every film gets its own story, cast, antagonist, world, song and words; the example and the
  template are examples of the style, used as-is only when the topic is exactly theirs.
- **One style.** New things are drawn with the same kit: ink (`taper`, outline weight from light), two-tone `cel` with a
  rim, flat-shape fire, gouache sets, the grade. No gradients-as-shading on bodies, no photographic textures, no emoji.
- **Original only.** No character, design, crest, technique name, song, lyric or logo of an existing anime or artist.
  The songs are written for the film; signs in sets carry no real words.
- **Code-only.** Every picture, motion and sound is code. No generated images, video, motion or audio (no ElevenLabs,
  no Suno, no samples); motion is keyed with the principles, not captured.
- **Cut on the grid.** Shot lengths are in bars (or half bars); hits land on beats; the film's length is the song's.
- **Bodies are possible.** `Fig.check()` limits (knee ≤ 160°, elbow ≤ 155°, knees bend back, elbows forward, neck ≤ 85°
  turn and −45…50° pitch, waist ≤ 50°, spine ≤ 95°) hold on every frame; head, chest, pelvis and feet face one way.
- **Weight and timing.** Big moves have an anticipation (crouch, wind-up, an inhale) and a recovery (`over`, a crouch on
  landing); a strike snaps (`snap`) — fast in, long settle; heavy things start late (`slow`); hair, scarf, coat tails,
  held lanterns and the antagonist's wings follow late.
- **Every idle breathes** (figure.js does it; never freeze a body by drawing a still image of it); eyes blink.
- **Planted feet never slide.** Turns are stepped (`turn`), runs and walks use `cycle`, standing shots keep `fL`/`fR` the
  same in every key; a foot moves only while lifted.
- **Hits are drawings.** Impact frames are whole frames (1–3) of invert / black / red / white, with a camera snap-zoom
  and shake that decays; never a fade.
- **Fire and effects on twos.** Effects change 12 times a second; bodies and cameras move on ones.
- **Determinism.** Every frame is a pure function of `t`; seeded randomness only; no `Math.random`, `Date`, or state
  carried between frames (`check.mjs` proves it). The song is deterministic too.
- **Text.** On-screen words are drawn (`writing`, `sfx`) or the title card; lyrics live in the subtitle track (English)
  and the live page's 字 toggle (Japanese + English), not burned into the picture.
- **Scaled contexts.** Library calls that take stage pixels (`taper` minimum width, `flame`, `glow` sizes) are wrong inside
  `ctx.scale(s)`; draw those in stage units (or pass `{ min: 0 }` to `taper`).

## Contract
The film page sets, once ready: `window.DURATION` (s), `window.FPS` (24), `window.SIZE` `{W:1920,H:1080}`,
`window.seek(t)` (draws frame t synchronously), `window.runChecks(t)` (names of broken rules), `window.shotAt(t)`,
`window.bodiesAt(t)` (every body drawn at t: name, world joints, broken limits), `window.EVENTS` (picture events in s),
`window.SRT`, `window.LYRICS`, `window.film`, then `window.__ready = true`. Query: `?render=1` (no player), `?t=`
(one frame), `?scale=.5`, `?off=grain,bloom,grade,vignette,diffusion,dof,impact`. `song.js` exports `SONG` with
`render({events, sr, dur, onProgress}) → Promise<[L, R]>` and `lines` (`{id, bar, voice, ja, en, notes}`).
