# Script — story.js

```js
const DUSK = { light: {...}, grade: {...}, fx: {...} };     // presets: one per place / time of day
export default {
  title: 'The Last Ferry of Lanternfall',
  fps: 30,
  path: { letter: 'keep' },                     // the choice the render takes (?letter=read overrides)
  cast: { seren: { name: 'Seren', rig: 'cast/seren/', color: '#7fd6cf', h: 1190, seed: 11 }, … },
  bgs:  { harbor: 'bg/harbor/', deck: 'bg/deck/' },
  defaults: DUSK,
  script: [ …steps… ],
};
```
`h` is the figure's height on the 1080 plate; `seed` drives that character's idle, blinks and saccades (two characters
never share one). The walker lays every step on one timeline; nothing is time-coded by hand except durations.

## Steps
| step | what it does |
|---|---|
| `{ bg: 'harbor', variant: 'night', mix: 0, fade?, wind?, light?, grade?, fx?, cam? }` | cut (with a fade through black after the first) to a place; `mix` 0..1 shows the variant |
| `{ night: 1, dur: 8 }` | crossfade the place to its variant over `dur` |
| `{ show: 'seren', at: 0.34, expr?, look?, from?, dur?, wait? }` | enter at x = 0.34 of the width, sliding in from `from` (0.03 default), fading in over `dur` |
| `{ hide: 'seren', dur?, wait? }` · `{ move: 'seren', at: 0.3, dur? }` | exit · walk across (a lean into the move, settled at the end) |
| `{ say: 'kael', text, expr?, look?, act?, amt?, dir?, to?, pause?, hold? }` | a spoken line: name plate, typed text (34 chars/s), lip flap; `to: 'seren'` turns the listener's eyes to the speaker |
| `{ narrate: 'text' }` · `{ who: 'seren', think: 'text', expr?, look? }` | narration (italic, no plate) · a thought in brackets, acted but silent |
| `{ act: 'seren', do: 'startle', amt?, dir? }` | a gesture or hold right now (see ACTING.md) |
| `{ expr: 'seren', to: 'surprised' }` · `{ look: 'seren', at: 'right' }` | change a face · the gaze (eyes first, head after) |
| `{ cam: { zoom, x, y, focus: 'seren' }, dur, e? }` | camera move; `focus` frames a character; `e` an easing name |
| `{ light: {...}, dur }` · `{ grade: {...}, dur }` · `{ fx: {...}, dur }` | ramp the light, grade or effects to new values |
| `{ title: 'Title', sub: 'a line', dur }` · `{ wait: 1.2 }` · `{ end: 'The End' }` | title card · a held beat · fade out to the end card |
| `{ choice: 'letter', prompt: 'The letter', options: [{ id: 'read', text: 'Open it now' }, …] }` | the choice (render mode: `path.letter`) |
| `{ branch: 'letter', cases: { read: [steps], keep: [steps] } }` | steps for the picked option |

Line timing: a line starts `pause` (0.25 s) after the previous one, types at 34 characters a second, then holds
`0.9 + 0.032 × length` seconds (`hold` overrides). Live mode waits for a click at the end of typing instead.

## Presets
```js
light: { rim: [r,g,b], rimDir: [-1, -0.25], rimAmt: 0.5, tint: [r,g,b], tintAmt: 0.22, shadow: [r,g,b] }
grade: { gain: [r,g,b], lift: [r,g,b], gamma: 1, sat: 1.04, vig: 0.38, bloom: 0.42, bloomTh: 0.7, charBloom?: 0.15, grain? }
fx:    { glow: 0.55, motes: 24, moteAmt: 0.8, stars: 0, lanterns: 0 }
wind:  px/s² sideways on hair and cloth (150 dusk breeze, 240 on a moving deck)
```
`rimDir` points from the character toward the light (the rim lands on that edge). Night: cool rim and tint
(`tint ≈ [0.7, 0.78, 1]` at 0.45), more bloom from lamps, stars and sky lanterns on; characters feed bloom only at
`charBloom` (15 %) so their faces stay crisp.

## Writing lines
- Short. One thought per line; 40–90 characters reads best in the panel.
- Plain spoken English, no AI tone: people interrupt, deflect, joke, say less than they mean.
- Every line carries acting for the speaker, and the listener reacts on the next line or with `to:`.
- A narration line covers a place change or a jump in time; do not narrate what the faces already show.
