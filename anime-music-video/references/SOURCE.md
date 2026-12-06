# SOURCE — what noroi-iwai taught, and what was left behind

**Source:** ChetasLua, *noroi-iwai* — https://github.com/ChetasLua/noroi-iwai (read at commit `edd3b89`). A 114-second
anime fan film whose picture is Python (numpy, OpenCV, pycairo, numba) and whose song — voice, band, effects, mix — is
zero-dependency JavaScript for Node. No image models, no samples, no text-to-speech.

**Licence:** the repository has **no licence file**, so all rights are reserved by its author. Nothing was copied: no
code, no score, no lyrics, no character, no shot, no palette table. This skill is a re-implementation in a different
language (browser JavaScript + Canvas 2D for the picture) of the *methods* the repository demonstrated, written from the
ideas, not from its files. It is also a fan film of *Jujutsu Kaisen*: none of that world (characters, techniques, crests,
places, names) is used here — the skill's cast, songs and stories are original, and its Rules forbid an existing anime's.

## What was learned (the idea → how this skill does it)
| idea in noroi-iwai | here |
|---|---|
| A whole anime opening — picture and song — can be code; the song is a score on a bar grid at 160 BPM and the cuts follow it | `song.js` (bars, chords, sections, lines) drives `Film`: shots are measured in bars, the film is as long as the song |
| A head drawn once in front view, correct at any angle (3-D head construction) | `lib/head.js`: a face as 3-D points and curves projected at any yaw/pitch/roll; hair as locks |
| Full figures from a 3-D skeleton: runs, punches, cloth | `lib/figure.js`: IK limbs, lofted capsules drawn as ink + two-tone cel + rim, breathing, cloth chains, limits |
| Cel ink, dry brush, hatching, screentone, manga panels | `lib/ink.js` (`taper`, `cel`, `rim`, `hatch`, `tone`, `dry`) and `lib/manga.js` |
| Flat-shape anime fire (no particles-as-fire), black flash, shatter, weather | `lib/fx.js` (`flame` on twos with flow lines, `bolts`, `shock`, `debris`, `rain` …) and `impactFrame` |
| Painted backgrounds built as 3-D places | `lib/world.js` `Set3D` + `paintSet` (gouache dabs through a metric camera) |
| A singer from physics: a glottal pulse through a many-tube vocal tract singing Japanese morae | `lib/voice.js`: a KLGLOTT88-style glottal source → a Kelly–Lochbaum tube tract with vowel area functions and consonant gestures; `voice-check.mjs` measures its formants |
| A band synthesised and arranged from cues per section | `lib/band.js`: `arrange` by section style (calm … wrath), drums / bass / guitars / keys / strings / synth synthesised |
| Sound effects from the picture: shots emit events, an event map turns them into sounds | `events` on each `F.shot`, `lib/sfx.js` `MAP` → `FX`; the mix ducks the band under them |
| Mix: stems, rooms, levels, a limiter | `lib/mix.js` `renderSong` |
| Stills with crops, one module per shot, QA tools | `render.mjs --stills/--sheet`, `check.mjs`, `cast.mjs` |

## What is different on purpose
- **One language, one runtime:** the picture runs in the browser, so the page is the film: live, seekable, and it sings
  (♪). The same `song.js` renders in Node for the MP4.
- **A topic in, a new film out:** a brief template, a song template, shot grammar per section (STORY.md) and a template
  film — not one fixed film.
- **Motion rules made checkable:** joint limits every frame, planted feet, teleports, breathing and anticipation in
  `check.mjs`; a cast sheet turned both ways (the repo's `references/MOTION-QUALITY.md` and `ANIMATION-PRINCIPLES.md`).
- **Shorter:** 30–90 s and 16–24 shots rather than 114 s and 37, so a film renders in minutes on a laptop CPU.
