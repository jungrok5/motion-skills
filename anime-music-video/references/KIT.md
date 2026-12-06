# KIT — the API, by file

Units: the stage is 1920×1080 "stage units" (`g.ctx` is already scaled for `?scale=`); the world is metres (+y up);
angles in poses are degrees, headings and camera angles radians. Every function is pure in `t` and its seed.

## film.js — the runtime
```js
const F = new Film({ song: SONG, title: '灯せ · Light It', post: { grain: .05 } });   // bpm and bars come from the song
const P = F.plate(1920, 1080, (ctx, w, h) => { … }, { blur: 2 });                     // painted once (sets, skies)
F.shot('a1 rain · one light', 2, (g, lt) => { … }, {
  section: 'intro', light: 'lantern',
  cam: [{ b: 0, zoom: 1 }, { b: 8, zoom: 1.06, x: 20 }],        // 2D camera keys on beats (or t): x, y, zoom, rot
  shake: (lt, g) => g.pulse(4, .6) * 14,                         // px, sampled per frame
  tr: { type: 'dissolve', d: 1 },                                // INTO this shot: cut dissolve white black wipe (d in beats)
  events: [[0, 'rain', { d: 3 }], [6, 'hit']],                    // beat in shot, kind (sfx.js MAP), opts
  impacts: [[6, 'invert', 2]],                                   // beat, invert|black|white|red, frames
});
F.check('the film is as long as the song', () => Math.abs(F.dur - SONG.dur) < .01);
F.start();
```
In a shot, `g`: `ctx`, `lt` (s into shot), `b` (beats), `f` (frames), `u` (0..1), `t` (film s), `bar`, `beatAbs`,
`twos(v)` / `threes(v)` (held time), `pulse(every, d)` (1 on the beat, decaying), `s(b)` (beats → s), `cam`,
`put(plate, x, y, z, {a, op, w, h})` (multiplane: z = 0 fixed, 1 moves with the camera, > 1 foreground),
`at(z, ctx => …)` (draw in a layer's space), `screen(ctx => …)` (no camera), `light`, `film`.
`F.body(fig)` registers a drawn body for the checks (Fig.draw does it when `o.film` is passed).

## cam.js
`new Cam({ pos, look, f | mm, W, H, roll })` — `project(p) → [x, y, depth, px per metre]`, `projectPoly(pts)` (clipped to the near plane — use it for anything that can pass behind the camera), `ground(x, y)`, `look(from, to)`.
`camAt(list, t, base)` keyed cameras. Lens: `f = W · mm / 36`; close-ups 50–85 mm at eye height; wides 24–35 mm.

## figure.js — bodies
```js
const F = new Fig(HINA).at(t, motion);   F.draw(ctx, cam, { light: 'lantern', t, film });
motion = hold('ready', [x, 0, z], heading)              // a held pose (still breathes)
       | moves([{ t: 0, pose: pose('ready'), pos, heading }, { t: .4, pose: pose('windup'), e: 'slow' }, …])
       | cycle('run' | 'walk', { from, heading, speed, period, height, expr })
       | turn({ at, from, to, t0, d, steps, pose, height })   // stepped, pivot foot pinned
       | place(motionOrKeys, pos, heading)                     // offset a motion
```
Easing names in keys (`e`): `io` (default), `snap` (fast in — strikes), `slow` (heavy start), `over` (overshoot —
recoveries), `hold` (step), `lin`; `ep` eases the position separately. A key without `pos`/`heading` keeps the previous one.
Pose keys: `root` `hip` `spine` `neck` `head` (yaw, pitch, roll); `hL hR` wrist targets in the chest frame; `eL eR`
elbow poles; `fL fR` ankle targets from under the hip; `kL kR` knee poles; `toeL toeR`; `gL gR` hand shape (`fist open
point relax sign blade`); `expr`; `look`. Library `POSES`: `stand ready windup punch recover crouch leap kneel sign
point reach armsUp look`. `F.joints` (world), `F.check()` (broken limits).
Design (`cast.js`): `{ name, height, seed, head: {…Head knobs}, hair: { locks, ponytail, … }, pal: { skin, skinSh, hair,
hairSh, iris, line, … }, body: { top, topSh, bottom, bottomSh, shoes, collar: 'high'|'hood'|'open', sleeves, skirt,
scarf, tail, belt }, prop: (ctx, F, cam, side) => … }` — copy `templates/cast.js` and change it.

## head.js
`new Head(knobs).pose(cx, cy, s, yaw, pitch, roll)`; `drawHead(ctx, H, design, expr, light, t)`. `EXPR`: `neutral smile
laugh calm sad cry fear focus angry shout shock closed` (+ `expr(name, over)`, `blendExpr(a, b, k)`). `LIGHTS`: `day dusk
night fire lantern rain snow void` (or `{ key, fill, rim, dir, amt }`). `blink(t, seed)`.

## ink.js
`taper(ctx, P, w, col, {head, tail, sharp, min})` brush line · `outline(ctx, P, w, col, lightDir)` weight from light ·
`cel(ctx, shapes, base, shadow, lightDir, k)` two-tone · `rim(ctx, shapes, col, dir, k, a)` · `hatch` · `tone` (screentone)
· `dry` (dry brush) · `splat` · `speedLines(ctx, box, ang, t)` · `focusLines(ctx, cx, cy, r0, t)` · `impactFrame` ·
`glow(ctx, x, y, r, col, a)` · `ring(x, y, r, k, seed, n)` (a wobbly closed shape) · `blob`.

## world.js — sets
```js
const S = street({ len: 60, half: 5, lanterns: true, lit: .5 })   // or new Set3D()
  .box([x, y, z], [w, h, d], { col, roof, windows: { cols, rows, lit, col }, sign: { face, col, u0, u1, v0, v1 } })
  .quad(pts, col).ground(y, x0, x1, z0, z1, col).pole(p, h).wire(a, b, sag).lanterns(a, b, n, { col, lit }).light(p, col, r);
paintSet(ctx, cam, S, { sun, amb, fog: [col, near, far], ink, t, lit, R });   // gouache through the camera — in a plate
sky(ctx, w, h, stops) · stars · moon · cumulus · cloudBank · haze · skyline · gouache(ctx, poly, col, R) · dab
```

## fx.js — effects (flat shapes, on twos)
`flame(ctx, P, w, t, {pal, light, seed})` along a path · `bonfire` · `aura(ctx, pts, h, t)` · `bolts(ctx, x, y, r, k)` ·
`shock(ctx, x, y, r, k)` · `slash(ctx, x, y, r, a0, a1, k)` · `debris` · `smoke(ctx, x, y, r, k)` · `rain(ctx, box, t)` ·
`snow` · `embers` · `petals` · `motes` · `orb`. Palettes `FIRE BLUEFIRE GOLDFIRE` (`{rim, body, amber, hot, core, ink}`).

## letters.js · manga.js
`writing(text, size, o)` → `{ draw(ctx, x, y, k, o) }` brush-writes `GLYPHS` in stroke order as k goes 0→1 (add glyphs:
strokes as polylines in a 0..1 box, in order). `sfx(ctx, text, x, y, size, {k, col, ink, rot})` katakana sound lettering.
`mangaPage(ctx, panels, k, {paper})` — panels `{ box, draw: ctx => …, tilt }` slide on and are toneified.

## The song
`song(def)` (mix.js) → `SONG` (`bpm beat e8 bar bars dur lines render`). `sing(notes, {voice, sr})`, `choir` (voice.js);
`arrange(song)`, `renderBand(song, sr, dur)` (band.js); `FX`, `MAP`, `LEVEL` (sfx.js); `renderSong(S, {events, sr, dur,
stems, onProgress})`. dsp.js: `biquad filt reverb compress limit wav midi chord mtof db`. See SONG.md.
