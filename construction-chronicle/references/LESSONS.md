# Lessons

Problems met while making the skill and its worked example, and how they were fixed. Add to it.

## Blender as a Python module

- `pip install bpy` gives Blender 5.x for Python 3.13 (`--break-system-packages` on Debian). No GPU here: Cycles on
  4 CPU cores. EEVEE needs `libegl1 libegl-mesa0 libgbm1` and was not faster on CPU.
- `bmesh` is not importable outside bpy in plain Python tools: the chamfered box is a numpy template.
- Blender 5.3: the sky type `NISHITA` is gone, use `MULTIPLE_SCATTERING`; `World.use_nodes` warns (deprecated); a
  multilayer EXR is written multipart (the reader handles both); there is no compositor in background renders, so
  haze and grade are done in numpy from the mist pass.
- Persistent data (`render.use_persistent_data`) makes frames after the first 2-3x faster: render a shot's frames in
  one process (`render.py` does).

## The site

- A seam crack of sky showed between the far terrain and the near patch: the far mesh's hole is shrunk by 1.5 grid
  steps so the meshes overlap.
- The terrain's edge showed on the horizon from aerials: a coarse far-field DEM (40 km at 80 m) goes round it.
- The modern platform was in the DEM: cut out, refilled from the slopes by iterative averaging, the summit rock put
  back as a low crest, the court levelled with a smooth blend into the slope.

## Pictures

- Linear sky renders are bright: exposure -3.0 in finish, not in the render.
- Auto haze plus a 2600 m haze distance washed out the aerials: aerial shots take `haze_dist` 7000.
- Half-transparent figures (fading in and out) speckle at low samples: crew poses switch whole (binary exposure).
- Close figures read as mannequins: no crew in close shots; the crew stays small in frame.
- Sledge stones were red: they shared the cedar material. One Dynamic per material.
- The terrain was too green and flat: a terra rossa / limestone / dry-grass palette by slope and noise; packed
  earth for ramps and fills.
- A flat disc for a threshing floor showed its edge on a slope: sink a tall cylinder so only its top shows.
- Thin petal plates on the pillar capitals read as spikes: a solid lotus crown with petals in relief.
- Warm lamps on gold and cedar went orange-red: whiter lamps (1.0, 0.86, 0.68), browner cedar.
- A sunset on an east-facing front leaves it in shadow: light the front at sunrise; backlight only on purpose.
- The quarry made of boxes stuck out of the ground: the pit is a hole in the ground mesh with rock walls under it.
- Wall stones skipped whole at windows and doors left stair-stepped black holes: `ashlar_wall(openings=...)` cuts the
  courses at the jambs and drops slivers.
- The 'praise' pose (arms up) read as rabbit ears at crowd size: crowds stand, bow and kneel.
- `hour` is local mean solar time: on a late-October day in Jerusalem the sun is down by ~17.0. Check the sun
  elevation the render prints (`sun=(elev, az)`) before blaming the exposure for a black shot.

## Showing the build

- A samples page of one still per shot looked like a slideshow; the owner asked where the building goes up. The page
  now plays the whole build from one camera (`build_strip.py`), cross-faded, with a scrubber for the day.
- The first strip flickered: 48 frames over seven and a half years at one hour land in every season, and the winter
  frames are dark. `sun_day` holds one season while the years run.

- Then: "that is not animation". Stones were set with a two-day arrival, so at three and a half days per frame
  they simply appeared; the crew changed pose every frame; the sledges looped six times a frame. Arrivals now last
  `ARRIVE_S` seconds of film whatever the days per frame (`build.CLOCK`, set by `Shot.apply`), stones slide in from
  the scaffold side, sledges go up loaded and down empty with their gangs walking in screen time, carriers walk the
  ramp, and work-spot poses hold for a second of film.
- Then: "make the skill do this from the start". The example had been fixed by hand; a new project would have
  started still. Now `Batch.add` arrives and leaves by default, `Crew` holds poses a second of film by default,
  `works.HaulLine` makes the hauling for any building, the starter hauls and walks, `motion_preview.py` plays
  consecutive frames before the full render, and `check.py` has a motion check (it found 35 pops and vanishings in
  the example the first time: scaffold struck in one frame, stores and quarry stones blinking in, crews changing pose
  every 6 frames; all fixed in the kit's defaults and the sets).

## Smoke and cloud

- A volume for altar smoke read as a lamp-shade cone, and a volume cloud as a speckled ball at film samples: both are
  clusters of `mat.mist_blob` spheres (a grey transparent filter plus emission, faded by facing).
- Overlapping blobs need `transparent_max_bounces` 32, and `emission_sampling` NONE (their light is seen, not cast).
- White speckles stayed after both: the mist pass is per-sample, so through a half-clear blob some samples read sky
  and get the full haze. A 3x3 minimum fixed them but grew the land into the sky by a pixel; a median alone let
  them back. `finish.haze_depth` takes the distance from the 3x3 minimum and the share of sky from the 3x3 median.
- A pale line along every skyline: an edge pixel's mist averages land and sky, reads as land far away and gets more
  veil than the ridge. The same split veils an edge pixel only by its share of land.
- A hard outline round the cloud and a white triangle of smoke against the sky: the mist pass mixes the near blob
  with the sky behind, haze reads that mix as far land. Blobs write their cover to a `veil` AOV and `exr.layers`
  returns the depth behind them.

## The audit

- Measure the model, not the numbers: the first audit caught the cherubim's wingspan (each wing was 5 cubits from
  the body, not from the centre) and a lily height that ignored the petals' tilt.
- Measure a round thing where its size is stated: a pillar at mid-shaft, the Sea at the brim, a stand at its frame.
- The body check compared bone lengths to the default body while figures are scaled each: compare to the figure's
  own body (`J['_B']`).
