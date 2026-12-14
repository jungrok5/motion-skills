# 코덱스 도면 (Leonardo codex plan)

Kit: `kit.js` → vendored as `kit-codex.js`, global `window.Codex`. Source: one-scroll-bible
`motion/films/kingdom/veil-temple.js` (「kingdom」 part 5, the temple veil, 2026-11). The drawing engine was moved here
verbatim (same calls, same order, same seeds) and the film now draws its temple plan with this kit; stills before and
after were pixel-identical (portrait and landscape: the page turn, the plan drawing, the join into 3D). The temple itself
(walls, columns, lampstand, the red veil line) and the 3D it stands up into stay in the film. Template: `template.html`
(a different subject: a sheepfold whose gate is drawn last, in red).

## What it looks like
An aged cream sheet fills the frame: soft brown mottling, foxing spots, faint water-stain rings, paper fibres, and a warm
burnt vignette. On it a plan **draws itself** in brown iron-gall ink, seen from straight above. First the construction, in
faint red chalk: an axis, a cross line, a compass circle, two diagonals. Then every wall is outlined and, while it is
outlined, filled with 45° hatching (poché). Small circles mark column bases, tiny shapes the furniture. Each line wobbles a
little like a hand and bleeds faintly into the paper; the line being drawn carries a wet nib at its tip. Last comes one
heavier **red line**: the single thing the plan is about. The sheet pushes in slowly while it draws. It can arrive by a
page turn: the scene before folds away from the lower right corner, the flap showing the plain back of the paper.

## Meanings it carries
**Well:** a plan made in advance (the tabernacle and the temple, a city, the ark, "the pattern shown on the mountain");
what stands between (a veil, a wall, a gate: the red line); measure and order, a design behind events; a place explained
before the camera enters it (plan → 3D: the sheet becomes the ground the building stands on); an old-document tone.
**Badly:** people and feelings (no figures: a plan is seen from above); landscape and weather; speed; anything that needs
words on the art (this codex carries **no letters**: labels collide with captions, and fake script reads as fake).
Elevations and perspective drawings are not in the kit, only plans.

## Palette
| role | value |
|---|---|
| paper | `#ddcdab` (`Codex.PAPER`); mottling `rgb(120−60v, 95−55v, 60−40v)` at 6–26 %, foxing `rgba(140,88,40,.08–.24)`, stain rings `rgba(150,105,55,.05–.11)`, fibres `rgba(120,90,55)` / `rgba(255,250,235)` |
| ink | `[59,36,20]` iron-gall brown (`Codex.INK`): walls .9, hatching .55, column bases .75 |
| red chalk | `[168,82,52]` (`Codex.CHALK`) at 16–28 %: construction only |
| the one red | `[150,28,24]` (`Codex.RED`) at .95, a thinner second pass at .6 |
| burn | radial `rgba(90,60,30,0 → .42)`, centred a little above the middle |
| page back | `#b9b2a6 → #ddd7cc → #cfc8bb` across the curl |

## Fonts and words
The plan carries no words. Captions go under the drawing in ink colour (portrait) or over a dark band.

## API
- **Pen:** `const pen = Codex.pen(seed)` → `pen.strokes` (the list) and `pen.mk(pts, w, c, a, t0, t1, jit)`: one stroke
  through `[[x, z]…]` in world units, drawn from progress t0 to t1. `pen.block(x0, x1, z0, z1, { w, t0, d, sp, hatch })` is
  a wall (outline + poché). `Codex.ring(cx, cz, rx, rz, n, a0, turn)` gives points round an ellipse.
- **Paper:** `Codex.paper(w, h, { ppm, seed })`, built once; it covers the world rectangle `tex = { X0, Z0, ppm }`.
- **Frame:** `V = Codex.view({ s, cx, cy, Zc }, pivotZ, k)` frames the sheet (zoom k about (0, pivotZ));
  `Codex.frame(ctx, W, H, paper, tex, V, pen.strokes, p, burn)` draws the paper, the ink up to p and the burn
  (`Codex.burn(W, H)`, built once).
- **Into it:** `Codex.pageTurn(ctx, front, back, k, W, H)`: the scene before drawn into `front`, this sheet into `back`.
- **Into 3D:** `Codex.sheet(paper, pen.strokes, tex)` is the finished drawing on its paper. The film used it as the ground
  texture of a three.js temple (`veil-temple.js`: `planTex` + a "develop" shader that turns paper into lit stone outward
  from the sanctuary; the first 3D camera frame matches the 2D framing, so the join has no seam).

```js
const pen = Codex.pen(1203);
pen.mk([[0, -40], [0, 40]], .2, Codex.CHALK, .25, 0, .15, .05);     // the axis, faint
pen.block(-12, 12, -8, -6, { w: .3, t0: .2 });                       // a wall
pen.mk([[-2, 6], [2, 6]], .4, Codex.RED, .95, .86, .97, .03);        // the one red line, last
const tex = { X0: -60, Z0: -90, ppm: 10 }, paper = Codex.paper(1200, 1800, { ppm: 10 }), burn = Codex.burn(W, H);
function draw(ctx, t) {
  const V = Codex.view({ s: 24, cx: W / 2, cy: H * .45, Zc: 0 }, 0, 1 + .1 * ss(0, 20, t));
  Codex.frame(ctx, W, H, paper, tex, V, pen.strokes, ss(1, 12, t), burn);
}
```

## Motion grammar (what worked)
- **Construction, walls, details, then the red.** The faint chalk lines come first and fast, the walls in a planned order
  (outer → inner → the heart), small things last, and the one red line alone at the end (~10 % of the clock): the beat
  the narration lands on.
- **Each wall hatches while it is outlined** (the hatching starts at 60 % of its outline). Many short strokes read as a
  hand at work.
- **A slow push-in** (≤ 0.12× per second) toward what the red line marks, so the next shot can start closer.
- **In by a page turn** (1.2 s, eased) from the scene before: a change of material, not a cut.

## Performance (1080×1920, Windows laptop)
The paper is the cost: the film's 2400 × 3840 sheet (300 × 480 m at 8 px/m) builds in about a second, once. A frame is
one `drawImage` of the paper, the visible strokes (the film's ~600: a few ms) and the burn.

## Pitfalls
- **Insertion order is the seed.** `pen.mk` takes its wobble from one seeded sequence; a stroke inserted in the middle
  changes every stroke after it. Add new strokes at the end, or use a second pen.
- **The paper must cover the view.** `frame` samples the paper rectangle under the view; at every zoom you use the screen
  must lie inside `tex`, or the sheet's edge shows.
- **Widths are in world units** times the view's px per unit, never under 0.8 px: zoomed far out, the hatching thickens
  into grey. Keep the plan large on screen.
- **No letters.** Leonardo's mirror writing belongs to the real codex look; it is left out on purpose.

## What a scene author still draws
The plan itself (walls in world units, their order on the clock, what the red line is), the framing and the push, the
scene before the page turn, and whatever the plan becomes afterwards (3D, a dissolve).
