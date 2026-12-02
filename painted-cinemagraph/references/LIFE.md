# The life — what moves

A cinemagraph is a held picture: most of it never moves. What does move is the weather, the light, the air and two to
four small moments. Everything is a closed-form function of t, so `seek(t)` draws any frame alone.

## Weather (`weather: { … }`)
| kind | what | notes |
|---|---|---|
| `snow` | painted chips (5–7 corners, white with pale lilac / blue / grey tints) in four depths: far (behind the middle ground), mid, near (in front of all), bokeh (out of focus) | sizes and speeds grow with nearness; each chip keeps its own turn and stretches along its diagonal path; chips passing in front of a light take its colour |
| `rain` | streaks (a 1/45 s shutter, angled by the wind) + drops that land on the lens and slide | with `p.ground` bands, rings spread on the wet street |
| `petals` | tumbling petals (rotating, foreshortening) | spring nights, a cherry tree in a lamp's light |
| `none` | no particles | steam, windows and moments carry the life |
`amount` (density), `size`, `speed`, `wind` (px/s, − = to the left), `gusts: [{ at, dur, k }]`, `color`, `bokeh`
(0–1.5), `after: { far: 'layer', mid: 'layer' }` (which layer each depth is drawn after; default: far after the last
layer with par < .7, mid after the subject, near and bokeh on top).

## Lights
Registered with `p.light(id, …)` or a kit. Per frame each draws a halo (`r`, `a`) at its level, dims its `area` when the
level drops, and breathes slightly. Kinds: `steady` (a slow drift), `neon` (a faint buzz), `flame` (flicker),
`fluo` (a tube: holds, and stutters on its own every few seconds). Events:
- `{ do: 'flicker', light, at, dur }` — a stutter (bright / dim / off in a few frames), then it holds.
- `{ do: 'light', light, at, to, dur }` — fade to a level (0 = off). A `fluo` turning on stutters as it starts.
Outside a named flicker (or a `fluo`), a light changes by < .12 per 1/60 s (`check.mjs` → light ease).

## Windows
`p.windows({ live: n })` paints n windows dark and lets the film light them: `life: { windows: n }` spreads n switches
over the film, `{ do: 'windows', at, n, stagger }` switches n at a moment. A window warms up over .22 s and goes out over
.38 s (no pops). In a loop each switch is paired with its return.

## Moments (`events: [ … ]`)
- `{ do: 'slide', ledge, at, x, w, ant }` — snow on a registered ledge (`p.ledge`, the kiosk and shelter kits register
  one) trembles for `ant` seconds (≥ .3: anticipation), falls with gravity stretched along its path and breaks in three
  pieces, lands at the ledge's `ground` in a puff of powder that spreads and settles (follow-through).
- `{ do: 'sweep', layer, at, dur, from, to, r, flat, color, a }` — a passing light (headlights over the snow, a bus, a
  train's windows), eased in and out, drawn on that layer's ground.
- gusts (in `weather`) — the snow or rain leans and the steam bends with it.
Keep 2–4 moments, at least two kinds, spaced so each is seen alone.

## The topic's own moving parts (`live`)
A layer may have `live(c, t, x)`: drawn every frame in that layer's scene pixels after the layer, before its weather.
`x` holds `U, W, H, hash, noise, rgb, css, mix, E, lerp, clamp, light(id), wind(t)`. Use it for washer drums, a sign's
letters, a fan, a flag, drips off an awning, a cat's tail. It must be pure: only t and the hash (no state between
frames, no `Math.random`). Key it like any motion: eased, with weight; nothing jumps.

## Camera (`camera: [{ t, x, y, zoom, e }]`)
Keys in scene pixels; each layer moves by its `par` (far moves less, near more), so even a small move opens depth. A
held camera still breathes (`cameraSway`, default .6). Gates: zoom ≤ ×1.16, drift ≤ 6 % of the width, eased from rest to
rest (< 8 % speed change per 1/60 s). Typical: a push `zoom 1 → 1.06` with `x` 30 px over the whole film.

## Loops (`loop: true`)
Every particle wraps a whole number of times, every sway and spin completes its periods, windows return, the camera
only breathes, words fade in mid-film and out before the end. `check.mjs` compares the first and last frame (< 1.2).
`render.mjs --loops 3` writes it three times end to end.
