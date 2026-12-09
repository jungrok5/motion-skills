# STYLE — what makes it read as a TV-anime opening

The look is a TV series' opening sequence, not a feature film: strong silhouettes, two tones per surface, ink lines whose
weight follows the light, painted backgrounds that hold still while the characters move, effects drawn as flat shapes,
and cutting that obeys the song. Everything below is in `lib/`; this page says *why* and *how much*.

## Layers of a frame (back to front)
1. **Sky plate** (`sky`, `stars`, `moon`, `cloudBank`) — painted once, put at depth .3–.5 so the camera parallax is small.
2. **Set plate** — a `Set3D` (street, roof, shrine, station …) painted once through the shot's `Cam` with `paintSet`
   (gouache dabs per face, fog by distance, lit windows, unlettered signs). The camera inside a shot moves in 2D over it
   (`cam` keys: zoom, x, y, rot) — the classic multiplane; a shot whose camera truly travels (a run) draws no set, it uses
   speed / focus lines instead.
3. **Live lights** drawn per frame over the plate: lanterns (lit by a function of the shot's time), glows.
4. **Bodies** (`Fig.draw`) and creatures — through the *same* `Cam` as the plate, inside `g.at(1, …)`.
5. **Effects** (`flame`, `bolts`, `shock`, `slash`, `smoke`, `debris`, `embers`) — on twos.
6. **Screen layer** (`g.screen`): weather (`rain`), sound lettering (`sfx`), written kanji (`writing`), manga pages.
7. **The finish** (film.js, automatic): diffusion (pro-mist), bloom, a split tone (cool top, warm bottom), lifted
   blacks, vignette, grain; impact frames after the grade.

## Bodies
- Seven heads tall (PROP in figure.js), long legs, narrow waist; girls 1.55–1.62 m, boys 1.68–1.75 m, adults taller.
- **Two tones and a rim.** Each part: ink under (2× line width), the shadow colour, the base colour shifted toward the
  light (`cel`), then one rim over the union of the body (`rim`) in the light's rim colour. Never gradients on bodies.
- **Light sets the palette.** `LIGHTS` mixes every design colour toward the key and fill of the shot: `lantern` (warm
  key, violet fill, gold rim), `night`, `fire` (from below), `rain` (grey-blue), `dusk`, `void`. Pick one per shot.
- **Silhouette first.** A character must read as a black shape: the hair locks (`at`, `dir`, `len`, `curl`, `tip`)
  make the silhouette — a ponytail, a cowlick, side locks, one long lock. Change at least two of them per character.
- **Faces.** Big irises with two highlights, lashes on top, brows drawn over the bangs; the mouth is a line until it
  opens. 12 expression presets; blend them between keys.
- **Clothes.** A colour block per garment, a collar (`high`, `hood`), a zip or belt, and something that trails: a scarf
  or coat tails (they follow late — figure.js `_cloth`).

## Backgrounds
- Built in metres, painted as gouache: flat planes with dabs of nearby values, thin ink edges at 55 %, fog toward a
  violet (night) or grey (rain).
- One horizon and one vanishing point per shot (the set is 3D, so this is automatic) — keep the camera height honest
  (eye level 1.4–1.6 m; a low 0.4–0.9 m for heroic shots looking up).
- Signs are panels of colour with a lit border — never real words.

## Effects
- **Fire** is three to five flat colours (rim red → body orange → amber islands → hot yellow → a pale core) plus thin
  dark-red flow lines, licking toward the tip, changing on twos. Colour means something: red/orange = the heroes' fire,
  gold = the final, united fire, blue = something cold or other.
- **Hits:** spark bolts (black core, hot edge) + a shock ring + 1–3 impact frames (`invert`, `black`, `red`, `white`)
  + a snap zoom of the camera (`e: 'snap'` key) + a shake that decays in ~.5 s + katakana lettering (`sfx`).
- **Smoke and soot** are cel puffs with an ink edge, not blur.

## Cutting
- On the bar grid; a cut lands on a downbeat (or a half bar in the chorus). Chorus shots are short (1–2 bars), verse
  shots 2 bars, the stop-time one long held image.
- One manga-page cut-in per film (the pre-chorus is its place): the panels slide in on beats.
- Transitions: cuts by default; `white` into the final chorus, `black` into the sorrow, `dissolve` between calm shots.

## What it must not look like
Flat vector clip-art, a slideshow of still drawings, bodies that slide or float, faces glued on the back of heads, a
camera that never moves, effects that fade instead of cut, lyrics burned into the picture, logos or characters from an
existing anime.
