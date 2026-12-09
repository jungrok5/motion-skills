# STORY — song sections → shots

An anime opening tells its story in the song's shape. Write the song plan first (sections, bars), then fill each section
with shots of its kind. The film's length is the song's: shots add up to exactly `bars`.

## The sections (default 160 BPM: a beat = .375 s = 9 frames, a bar = 1.5 s = 36 frames)
| section | style (band.js) | bars | what the picture does | shot kinds |
|---|---|---|---|---|
| intro | `calm` | 2–4 | the world before; one image of the thing that matters; a kanji written on | establishing wide, a close-up that looks up, the title brush |
| verse | `warm` | 4–8 | the cast in their life; walking, turning, laughing | wide street walk, a stepped turn into a wave, a two-shot laugh |
| pre-chorus | `dread` | 2–4 | the threat arrives; light goes out; tension | low angle on the threat, the manga-page cut-in, heartbeats |
| chorus | `action` | 6–8 | the fight: ignition, a run, strikes, a leap, a setback | ignite (impact), run (focus lines), strike (wind-up → punch), recoil, leap · slash, snuffed |
| bridge | `sad` | 2–4 | loss, rain, a hand held out | a kneeling figure, a reach |
| stop-time | `stop` | 1–2 | silence and one word; a kanji in black | black frame, brush, a whispered line |
| final chorus | `wrath` (up a tone) | 4–8 | everything at once, together, the victory | every light, the united strike, the sky |
| outro | `outro` | 2 | after; the title card | wide, backs to camera, the title |

## A shot, written down (the brief's shot table)
`shot · bars · section · camera (pos, look, mm; 2D cam keys) · who · pose / gaze · anticipation · action · recovery · events · impacts`

Example (from the worked example):
`strike · 1 · chorus · side ¾, 30 mm, snap-zoom on beat 1.5 · Hina · ready → eyes on the moth · wind-up (beat 0–1, slow) ·
punch (beat 1.5, snap) · recover (beat 2.4, over) → ready · punch, impact @1.5 · black 1 frame, invert 2 frames`

## Timing on the grid
- Big hits on beat 1 of a bar or the "and" before it; the anticipation fills the beat(s) before; the recovery the beats
  after (`over` overshoots).
- A strike's snap takes 1–2 frames on screen (4–8 hundredths); the wind-up 4–10 times as long.
- Walks: two steps per two beats (`period: 2 * B`) so footfalls land on beats; runs: `period: 2 * B` as well (faster
  speed, longer stride).
- Hold drawings on twos for effects; a held "impact" pose 3–6 frames after the hit.
- Leave the stop-time silent apart from the voice (`events: [[0, 'silence']]`).

## Motion pass (after the story keys; references/ANIMATION-PRINCIPLES.md at the repo root)
1. **Timing** — keys on beats; mass sets the spacing (a heavy body starts `slow`).
2. **Anticipation** — crouch before a leap, wind-up before a punch, a dip before raising the lantern, the head turning
   before the body (`turn` does it).
3. **Arcs** — the leap's root follows a parabola (`pos` y = 4h·u(1−u)); slashes are arcs.
4. **Planted contacts** — `cycle` and `turn` pin the feet; in a standing shot every key repeats the same `fL`/`fR`.
5. **Follow-through / overlap** — `over` keys; scarf and coat tails sample past poses; the held lantern swings late.
6. **Squash / stretch** — on effects only (flames, shock rings); bodies stay on model.
7. **Secondary** — breathing (automatic), blinking (automatic), hair sway, wind in hair (`wind` option).
8. **Exaggeration** — impact frames, snap zooms, focus lines, the lettering.
