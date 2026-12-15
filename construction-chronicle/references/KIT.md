# The kit: `lib/cc/`

Pure Python for Blender's `bpy` module (`pip install bpy`, 5.x on Python 3.13) or Blender's own Python. Geometry is
built in numpy and written to meshes in one call (`foreach_set`), so a building of tens of thousands of stones is
rewritten every frame in well under a second. Nothing is keyframed: the world at frame f is a function of story
day `T` (and the hour); any frame renders on its own, in any order, in any process.

| module | what |
|---|---|
| `util` | `clamp`, `lerp`, `smooth`, `ease_io/in/out`, `remap`, `rng(*tags)` (seeded by text), `keys(t, pts)`, `hex_lin` |
| `units` | `Units.from_measurements(root)`: `U.c(n)` cubits -> m, `U.m('key')` a dossier measurement in metres |
| `geo` | pieces `(V, F, smooth)`: `chamfer_box`, `box`, `boss_stone` (drafted margin and boss), `cylinder`, `lathe`, `prism`, `uv_sphere`, `tube`, `grid`; `place`; `Mesh` (add pieces with position, rotation, scale, `tint`; `to_object`) |
| `build` | the two clocks (`CLOCK`: days per frame and seconds of film, set each frame by `Shot.apply`; `ARRIVE_S`, `arrival_days`), `Batch` (parts with `birth`, `death`, `arrive` offset over `arr` days but never under `ARRIVE_S` of film, lifted over on an arc; `update(T)`), `schedule`, `ashlar_wall` (running bond, two leaves, course by course, `openings` cut at their jambs; stones slide in from the outer face), `beam_row`, `scaffold` (lifts rise with a wall, struck from the top down over `strike_days`), `ramp_mesh`, `Dynamic` (`fn(T) -> Mesh`: ramps, sledges, molten metal; `alpha=True` for crew-material meshes), `cords`, `stockpile` (built up layer by layer, used up over a span) |
| `mat` | node recipes that read the `tint` attribute: `stone`, `rock`, `terrain` (soil, limestone, dry grass, scrub by slope and noise), `earth`, `wood` (grain along x), `metal` (never a mirror), `cloth`, `plaster`, `skin`, `rope`, `emit`, `glow_metal`, `water`, `smoke` (volume), `flat` |
| `site` | `Dem.load(root)` (from `fetch_site.py`) or `Dem.procedural`; `sculpt(fn)`; `height(x, y)`; `object` (with a `hole` for the near patch), `far_object` (the horizon from `dem_far.npy`), `patch`; `scatter`; `olive_tree`, `house` (a period house), `instances` |
| `crew` | figures from joint angles (`POSES`, `LIMITS`, `check_pose`, `joints`), `Crew(name, spots, material)`: people at work spots who change pose every `dwell` days or `dwell_s` seconds of film; `live=True` for a crowd in real time (breathing); `Walkers(name, routes, material)`: people walking paths in screen time (carriers, yard hands) with `gait_figure` walk cycles (`GAITS`: walk, carry, haul, push) whose feet plant |
| `scene` | `setup` (Cycles, CPU/GPU, denoise, persistent data, mist pass, EXR), `Sky` (physical sky + sun lamp; `set(el, az)`), `sun_position(lat, lon, doy, hour)`, `render` |
| `film` | `Chronicle` (reads `chronicle.py`), `Shot` (`s.model()`, `s.track()`, `s.every_frame()`, `s.daylight()`, `s.camera()`, `s.move()`, clocks `s.T(f)`, `s.hour(f)`) |
| `exr` | multilayer / multipart EXR reader (RGB and the mist pass) without OpenEXR |
| `works` | `HaulLine(name, path(T), T, mats)`: sledges loaded up one lane and empty down the other, their gangs on ropes (gait 'haul') and walking back, all in seconds of film; `.things()` -> Dynamics to add to the model. `on_ground(dem, [(x, y), ...])` lays a path on the land |
| `finish` | the look in numpy: exposure, haze by depth (mist), ACES-like tone, grade, bloom, vignette, grain, sharpen, upscale |
| `caption` | the year and line top-left, the credit bottom-right, the title card |

## A part's life

```python
walls = B.Batch('walls', mat.stone('limestone'))
B.ashlar_wall(walls, (0, -5), (30, -5), thick=3.0, z0=0, z1=15, t0=420, t1=1250, course=0.55,
              length=(0.9, 1.8), seed='south', boss=(0.06, 0.04), openings=[(12, 15, 0, 5)])   # a door 3 m wide, 5 m high
M.add(walls)                       # model.update(T) -> walls.update(T): only stones with birth <= T, lowered into place
```

`birth` is the day a part is set; with `arrive=(0, 0, 1.2)` and `arr=2` it is lowered 1.2 m over the 2 days before
-- or over `ARRIVE_S` seconds of film when the shot runs faster than that (a time-lapse at days per frame): a part
always travels on screen, never pops. Motion that is work rather than growth (sledges, gangs, carriers) runs on
`build.CLOCK['sec']`, not on T.
By default (`arrive=None`, `arr=None`) a part is lowered 0.6 m over `ARRIVE_S` of film; by default it leaves
(`leave=None`: lifted 0.8 m over `ARRIVE_S` before its death). `arr=0` / `leave=False` make it pop: only for marks
made in a moment, in a batch with `pop_ok = True`, or `check.py` fails the shot.
`death` takes it away (scaffold struck, ramp cleared, stockpile used up). Order matters: a course is laid after the
one under it; a roof beam after the wall top under it reaches its height (`wall_top(T)` helpers in the model).

## The model contract

`model.py` has `build(s, what=(...)) -> Model` with `.update(T)` and `.P` (named points for cameras: `'Jachin'`,
`'sea'`, `'court'`...), `.U`, and `.dem` when it has a site; and `audit(M) -> [(name, measured m, dossier m)]`,
measured from the built geometry (not restated from the numbers). `what` lets a shot leave out what it does not see
(the crew in a close shot, the city in an interior) and lets `audit.py` build fast.

## Shots

`shots/<id>.py` has `build(s)`: build or load the model, add the shot's own things (a set, lamps, a volume), the
sky, the camera and one move. Sets outside the building (quarry, forest, foundry, ceremony) go in a module of
their own (`sets.py` in the example) so shots stay short.
