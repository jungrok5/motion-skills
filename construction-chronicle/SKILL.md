---
name: construction-chronicle
description: A historically sourced, cinematic time-lapse of a building being built, made in Blender. Give it a topic (a temple, a cathedral, a castle, a bridge, a tower, a building from the Bible or history) and it researches the building first - primary texts and records, plans and drawings, excavation reports and parallels, an elevation model and satellite imagery of the site - writes every size and date into a graded dossier, sculpts the ground back to its period, then builds the building in Python for Blender part by part (every stone, beam, pole and fitting born on its day in a builder's order, with ramps, scaffolds, stockpiles, quarries and crews), and films it as a 2-minute chronicle with year captions, aerials, close shots, night and interiors, and an end title. An audit measures the model against the dossier. Use for "construction timelapse", "historical reconstruction film", "build it in Blender from historical sources", "how X was built", "건축 과정 타임랩스", "역사 고증 재현 영상", "블렌더로 성전 짓는 과정", "기록 · 도면 · 위성 영상 찾아서 3D로", "이 스타일로 ○○ 지어줘", "주제만 바꿔서 다른 건물로". Source — made from https://x.com/krishnerkar/status/2131877531280347304?a=ObIB2kFG-dqOdRyQdrE&s=19
---

# construction-chronicle

A film of a building being built, from its sources. Given a building, the agent first researches it - the primary
records (texts, building accounts, drawings, surveys, dated photographs), the excavated parallels of its period, the
scholarly readings where they disagree, the landform from an elevation model and a satellite picture - and writes a
dossier where every size and date has a source, a reference and a grade (text, derived, parallel, interpretation,
estimate). Then it writes the building as a Python model for Blender in which every part (each stone of each course,
each beam, pole, plank, panel, pomegranate) is born on its story day in a builder's order, held up by what is under
it, with the temporary works that built it: setting-out cords, ramps, scaffolds, stockpiles, sledges, a quarry, a
foundry, a crew at work. The ground is the ground of the period, sculpted back from today's DEM. The film is a
chronicle of 2:00-2:20: a year and one line top-left on every shot (the stage and its record), aerials and close
shots, a night and an interior, the building's completion from the air and the end title. `scripts/audit.py`
measures the built model against the dossier; nothing ships that the sources do not support or that is not graded.

Made from **@krishnerkar's post** (https://x.com/krishnerkar/status/2131877531280347304?a=ObIB2kFG-dqOdRyQdrE&s=19):
a 2-minute 4K time-lapse of the 144-year construction of the Sagrada Família, made in Blender by a model that "found
historical archives/images/blueprints/satellite imagery to construct the entire model in 3D to an excruciating
detail". This skill keeps its form (the year caption, the stage line, aerials of the site growing, scaffolds and
workers, night, the end title over the aerial, a warm hazy grade) and makes the method repeatable: a dossier with
graded evidence, an audit, a schedule, and a kit in which a building is a function of time. Its worked example is a
different building: **Solomon's Temple** (1 Kings 5-8, 2 Chronicles 2-4), from David's threshing floor to the
dedication (`examples/solomons-temple`). `references/SOURCE.md` lists what was taken.

**Fixed (the style)** - a chronicle in story time: every shot maps its frames to days of the work; the caption on
each shot (the year in big condensed numerals, one spaced line naming the stage and its record, top-left); one eased
camera move a shot; aerials with real aerial haze over the real landform; close shots of the work with the crew
small; a night or an interior for contrast; the completed building from the air; the end title (name, place, years)
over the last aerial with the © line; the repo credit on every frame; a warm, hazy, unsaturated grade with grain;
Cycles; silent MP4 at 1920x1080, 24 fps, 2:00-2:20.

**Designed per topic** - the building, its sources and readings, the unit and every measurement; the site (DEM,
what to sculpt back); the period's surroundings (the town, the trees); the schedule and phases; every part's
geometry and materials; the temporary works; the sets outside the building (quarry, forest, sea, foundry, ceremony);
the shots, their story days, hours, cameras and captions; the look of each shot; the title. Nothing is copied from
the example except the kit.

## What's in this folder

| path | role |
|---|---|
| `lib/cc/` | the kit (`references/KIT.md`): geometry in numpy, parts with birth/death days that arrive and leave in seconds of film, walls in courses, beams, scaffolds, ramps, stockpiles, cords; hauling lines and walkers (`works`, `crew.Walkers`); materials; the site from a DEM; the crew; sky and sun by date; shots and story time; EXR reader; the look; captions |
| `lib/cc/fonts/` | Barlow Condensed and JetBrains Mono (OFL) for captions and the title |
| `scripts/new_chronicle.py` | a new project from `starter/`, with the brief form |
| `scripts/fetch_site.py` | the site: DEM (AWS Terrain Tiles) and a far-field DEM, Sentinel-2 cloudless picture, hillshade -> `cache/site/` |
| `scripts/fetch_sources.py` | copies of the sources in `research/sources.json` -> `cache/sources/` (texts as plain verse lines) |
| `scripts/audit.py` | the evidence audit: every number sourced and graded; the built model measured against the dossier -> `research/AUDIT.md` |
| `scripts/cast_sheet.py` | the crew's poses turned four ways, the joint-limit and ground check |
| `scripts/render.py` | stills (`--still s07:0.5`) or frames (`--shots`, `--all`), one process per shot, resumable |
| `scripts/finish.py` | EXR -> frames: haze, tone, grade, bloom, grain, upscale, captions, credit, title card |
| `scripts/encode.py` | frames -> `out/film.mp4` and a 720p preview |
| `scripts/build_strip.py` | the whole build from one camera: n frames from bare ground to the finished work at a fixed hour, for the samples page and a schedule check -> `out/strip/` |
| `scripts/motion_preview.py` | a few seconds of consecutive frames from chosen shots, finished and encoded -> `out/motion/<shot>.mp4`, `all.mp4`: the animation as it will play, before the full render |
| `scripts/contact.py` | a contact sheet of every shot (from stills or from finished frames) |
| `scripts/check.py` | structure, research, bodies, builds, motion (nothing pops or vanishes, poses hold, someone walks), pictures, determinism, deliverables |
| `starter/` | a placeholder tower on procedural ground, two shots: runs offline and already moves (stones slide in, sledges hauled on the road, porters walking), the base of a new project |
| `examples/solomons-temple/` | the worked example: `BRIEF.md`, `research/` (sources, measurements, timeline, `AUDIT.md`), `model.py`, `parts.py`, `sets.py`, `chronicle.py`, `shots/` |
| `references/BRIEF.md` | the brief form and the still review |
| `references/RESEARCH.md` | where to look, the dossier, evidence grades, the ground of the period, unknowns |
| `references/SHOTS.md` | story time, the camera, the grammar of the film, the render plan |
| `references/KIT.md` | the kit's API and the model contract |
| `references/LOOK.md` | the finish, light, materials that read from the air |
| `references/LESSONS.md` | problems met and how they were fixed |
| `references/SOURCE.md` | the post and what was taken |

## Project layout

```
<project>/
  BRIEF.md              the brief, written first
  chronicle.py          FILM: title, place, years, site, day0, look, shots [id, frames, T, hour, caption, look, title]
  research/
    sources.json        every source with an id
    measurements.json   the unit and every size: value, unit, src, ref, grade, note/alt
    timeline.json       day 0, events and phases, graded
    AUDIT.md            written by audit.py
  model.py              build(s, what) -> the building as a function of story day T; audit(M)
  parts.py              detailed pieces (optional)
  sets.py               places and moments outside the building (optional)
  shots/<id>.py         build(s): model, sets, sky, camera, one move
  cache/                (git-ignored) site/ DEM + satellite, sources/
  out/                  (git-ignored) stills/, exr/, frames/, film.mp4, film-720.mp4, contact.jpg, render.log
```

## Requirements

Python 3.13 with `bpy` (`pip install bpy`; Blender 5.x as a module; or run the scripts with Blender's own Python),
numpy, Pillow; ffmpeg. Network only for `fetch_site.py` and `fetch_sources.py`. A full film is ~3,000 frames: about
6-8 hours on a 4-core CPU at the film settings, far less with a GPU.

## Workflow

Run from the project folder. `SKILL` = this folder.

1. **Topic -> brief.** `python3 $SKILL/scripts/new_chronicle.py <project> --title "…" --place "…" --span "…" --lat …
   --lon …`, then write `<project>/BRIEF.md` by `references/BRIEF.md`: which building, as it stood when; the span of
   the film; the sources; the cut. Settle the readings that change the building (the unit, a disputed height).
2. **Research -> dossier.** By `references/RESEARCH.md`: find the primary records first, then excavations and
   parallels, then the readings. Write `research/sources.json`, `measurements.json` and `timeline.json` (every entry
   with its reference and grade). `python3 $SKILL/scripts/fetch_sources.py` keeps copies to check against.
   `python3 $SKILL/scripts/fetch_site.py --lat … --lon … --size 6000 --spacing 8` fetches the DEM and the satellite
   picture: look at `cache/site/sat.jpg` and `hillshade.jpg` and note what has changed since the period.
3. **The model, part by part.** Replace `model.py` (`references/KIT.md`): the ground of the period (sculpt back
   what is later), the surroundings, then the building in a builder's order - setting out, foundations, walls in
   courses with their openings, floors, roof, interior, fittings - every size from `U.m(...)`, every day from the
   phases; then the temporary works and the crew, and the work that moves: loads hauled on sledges
   (`works.HaulLine`, paths laid on the land with `works.on_ground`) and people walking between yard and wall
   (`crew.Walkers`). Detailed pieces in `parts.py`, places outside the building in
   `sets.py`. Run `python3 $SKILL/scripts/audit.py`: every number sourced and graded, every measured size within
   1 % or 3 cm of the dossier. Fix the model, not the tolerance.
4. **The crew.** `python3 $SKILL/scripts/cast_sheet.py` renders every pose turned four ways; `--check-only` must
   pass (joints inside their limits, feet on the ground, toes forward, bones their length). New work poses go in
   the project, checked the same way.
5. **The cut.** Write the shots in `chronicle.py` and `shots/` by `references/SHOTS.md` (2:00-2:20; one eased move a
   shot; caption = year + stage + record; title card on the last shot only). Render stills:
   `python3 $SKILL/scripts/render.py --still s01:0.08,s01:0.5,s01:0.92,… --q preview`, then
   `python3 $SKILL/scripts/contact.py` and look at every frame. Then the whole build from one camera:
   `python3 $SKILL/scripts/build_strip.py --shot <wide shot> --t0 <before the first stone> --t1 <done> --n 48`, and
   flip through it: nothing floats, appears before its support or jumps. Then the motion itself:
   `python3 $SKILL/scripts/motion_preview.py --shots <the construction shots> --seconds 3` renders consecutive
   frames and plays them (`out/motion/all.mp4`): stones slide in and settle, sledges and porters walk with planted
   feet, nobody snaps from pose to pose. Score the stills with the still review and the clips with the motion row
   (`references/BRIEF.md`); fix anything under 2 and render again. Write the scores in `BRIEF.md`.
6. **Checks.** `python3 $SKILL/scripts/check.py` (structure, research, bodies, every shot builds, motion, first and
   last frames are pictures and differ, determinism). All pass.
7. **Show the cut, then the film.** Show the owner the shot list, the contact sheet, the motion previews and the
   render time, and wait
   for a yes. Then render detached (it resumes): `setsid nohup python3 $SKILL/scripts/render.py --all --q final
   --scale 0.75 --spp 12 > out/render.out 2>&1 &`; `python3 $SKILL/scripts/finish.py`; `python3
   $SKILL/scripts/encode.py`; `python3 $SKILL/scripts/contact.py --from-frames`; `python3 $SKILL/scripts/check.py`
   (deliverables). Watch the film and consecutive frames at film size; fix and re-render only the shots that need it.

## Rules

- **Everything moves; nothing pops (the owner, 2026-12-14: "that is not animation").** A time-lapse is sped-up
  footage of real work, not a building changing state. Two clocks: story time (days) says what exists, screen time
  (seconds of film) says how it moves. Every part arrives over at least `build.ARRIVE_S` seconds of film (a stone
  slides in from the scaffold side and settles, a beam is slid along, a pole stood up); sledges, the gangs on their
  ropes and the carriers walk in screen time with a walk cycle whose feet plant (`crew.Walkers`, `crew.gait_figure`);
  people at work spots hold a pose for about a second of film (`Crew(dwell_s=...)`), never a new pose every frame.
  This is the kit's default, so a project moves from its first render: `Batch.add` gives every part an arrival
  (lowered 0.6 m) and a leaving (lifted 0.8 m) unless told otherwise, `Crew` holds poses 1 s of film, and the starter
  already hauls and walks. `check.py` fails a part that pops in or vanishes inside a shot, a crew that changes pose
  under 10 frames, and warns when a construction shot has people but nobody walking. Before the full render, look at
  the motion, not at stills (`motion_preview.py`).
- **Show the building being built (the owner, 2026-12-14).** The reference shows the whole construction; a page of
  one still per shot does not. Every construction shot shows the work rising inside it, and the samples page plays
  the whole build from one camera (`build_strip.py`, cross-faded in the demo, a scrubber for the day) before any
  storyboard of stills.
- **Design each building anew from its topic.** Its own sources, numbers, site, schedule, parts, sets and cut. The
  temple's model, parts and shots are not a template for another building; the starter's tower is a placeholder.
- **Keep the one style** (Fixed, above): a chronicle in story time with the year caption, real aerials over the real
  landform, the work in a builder's order, the end title over the finished building.
- **Sources before geometry.** Every size the model uses is in `measurements.json` with `src`, `ref` and `grade`
  before `model.py` uses it (`U.m('key')`); every phase in `timeline.json`. Where sources disagree, choose one
  reading and name the others (`note`/`alt`). The audit passes before any film render.
- **The ground of the period.** Today's DEM carries later platforms, fills and roads: sculpt them back and say how.
  The satellite picture is a reference, never a texture.
- **Nothing anachronistic in frame** (no later walls, roads, tools, materials, plants); the town and the landscape
  are of the period.
- **A builder's order.** A part is born after what holds it up; temporary works come before what they serve and go
  after; stones arrive lowered, beams slid; stockpiles are used up as the walls rise.
- **Story time is a function.** The world at a frame depends only on its story day and hour (`Batch.update(T)`): no
  state carried between frames, all randomness seeded (`rng(...)`), any frame renders alone. `check.py` renders a
  frame twice and compares.
- **People stay small and plausible.** The crew are time-lapse exposures: each figure holds a pose of the work for
  its dwell and changes whole (never tweened limbs, never half-transparent). Feet on the ground; joints within
  limits (`cast_sheet.py --check-only`). In real-time shots (a ceremony) they stand and breathe (`live=True`).
  No figure close enough to read as a mannequin.
- **Light like a cinematographer.** The sun from the site's latitude, the day and the hour; fronts lit (an east
  front in the morning); backlight only on purpose; nights lit by their own fires and lamps.
- **Old things do not shine.** Rough stone and timber; metal hand-finished, never a mirror; gold whiter than orange.
- **Captions are short and true.** English; a year (with "c." where it is an estimate) and one line naming the
  stage and its record (verse, page, archive). No AI tone.
- **The film for posting:** silent MP4, 2:00-2:20, the title card only at the end, the repo credit on every frame,
  © and the no-reuse line on the card (`MEDIA-LICENSE.md`), "made with AI" said where it is posted.
- **Never commit** the DEM, the satellite picture, fetched sources, renders or MP4s (`cache/`, `out/` are
  git-ignored); never put MP4s in `docs/`. Generated images or video are references only (`ref/`, git-ignored),
  never assets; paid generators only on the owner's yes for that request.
- **Show the cut before the full render** (shot list, contact sheet, time) and wait for a yes; stills and tests
  need none.
- **Check frames, not code.** Every change ends with stills or a contact sheet you have looked at, and `check.py`
  passing.

## Contract

- `chronicle.py` defines `FILM` with `title`, `place`, `span`, `fps`, `size`, `out_size`, `seed`, `site {lat, lon}`,
  `day0_doy`, `credit`, `look`, and `shots[]`: `id` (a file `shots/<id>.py`), `frames`, `T (start, end)` story days,
  `hour (start, end)`, optional `time_ease` (`'linear'`, `'io'`, or a function), `caption {year, line}`, `look`,
  `fade_in`, `fade_out`, and on the last shot `title {title, sub, small, at}`.
- `shots/<id>.py` defines `build(s)`, which must call `s.camera(...)` and `s.move(...)` and should call
  `s.daylight(...)`; things with `update(T)` go to `s.track(...)`, per-frame functions to `s.every_frame(fn(s, f, T))`.
- `model.py` defines `build(s, what=(...)) -> Model` (`update(T)`, `P` named points, `U` units, `dem` if a site) and
  `audit(M) -> [(name, measured_m, dossier_m)]`; `AUDIT_WHAT` names the parts the audit builds.
- `research/measurements.json`: `unit {cubit_m | …, chosen, why, alternatives}`, `items {key: {value, unit, src, ref,
  grade, note?, alt?}}`; `research/timeline.json`: `day0_doy`, `events[] {T, year, what, src, ref, grade}`,
  `phases[] {name, T: [start, end], grade}`; `research/sources.json`: `sources[] {id, kind, title, url, fetch?, use}`.
- Renders: `out/exr/<id>/NNNN.exr` (multilayer, RGB + mist), finished `out/frames/NNNNN.jpg` numbered through the
  film, `out/film.mp4`.
