# The cut, the camera and time

## Story time

Every shot maps its frames to story days `T` (from `research/timeline.json` day 0) and to an hour of the day:

```python
dict(id='s07_walls', frames=240, T=(420, 1260), hour=(9.5, 9.5), time_ease='io',
     caption=dict(year='965 BCE', line='The walls rise · no hammer was heard in the House (1 Kgs 6:7)'))
```

- **Months in seconds:** the building shots run months or years in 6-10 s. Keep the hour fixed so the sun does not
  strobe; the season still moves the shadows slowly (`day0_doy + T`), which reads as time passing.
- **A day in seconds:** a single-day shot (a ceremony, a casting) runs the hour instead (`hour=(6.0, 17.6)`).
- **Real time:** a shot of a few minutes (`T=(-300.0, -299.97)`) for things that move (boats, a pour).
- **Two clocks.** Story days decide what exists; seconds of film drive how it moves (`build.CLOCK`, set by
  `Shot.apply`). A shot at days per frame still shows stones sliding in over half a second, sledges hauled and
  people walking at their own pace: the work is sped up, not cut into states. Check with `motion_preview.py`.
- `time_ease='io'` eases the story clock at both ends so a shot opens and closes on a held state.
- The caption's year is the year of the shot's story days; the line names the stage and its record (verse, page).

## The camera

One eased move a shot (`s.move`): a push, a pull, a crane, a slow orbit (`path(u, f)` for orbits). Keys are
`(u, position, target)`; positions in metres, x east, y north, z up. Lenses: 24-35 mm on the ground, 30-40 mm on
aerials. Aerials stand 70-250 m out; ground shots at eye height (1.6-2 m) or a little above a wall.

- Light from behind or beside the camera for a building shot; backlight only on purpose (a silhouette at dusk).
- The east front at sunrise, the west at sunset; north faces in the northern hemisphere never see the sun.
- People small. A figure within ~6 m of the camera reads as a mannequin: drop the crew from close shots
  (`s.model(what=(...))` without `'crew'`) or keep the camera away from the spots.
- Never inside something: `check.py` fails a camera under the ground.

## The grammar of the film (as in the source)

1. Open before the building: the site as it was, the first act (a purchase, a survey, a plan).
2. The materials: where they come from (quarry, forest, foundry), in their own sets.
3. The building in its order: setting out, foundations, walls, floors, roof, interior, finishes, fittings.
4. A night or an interior for contrast.
5. Completion from the air; the life of the building (a dedication, an opening); the title over it.

2:00-2:20 for a film to post (owner rule). 14-18 shots of 6-10 s. The title card only at the end; the repo address
on every frame (the credit, bottom-right); © and the no-reuse line on the card.

## Render plan

| quality | use | time a frame (4-core CPU, this example) |
|---|---|---|
| `--q draft` | stills to check framing | 2-4 s |
| `--q preview` | stills and contact sheets to judge | 5-8 s |
| `--q final --scale 0.75 --spp 12` | the film (960x540, upscaled to 1920x1080 in finish) | 6-9 s |
| `--q final` | 1280x720 at 24 spp | ~16 s |

Show the owner the cut (the shot list, a contact sheet, the time it will take) before the full render. Then render
detached so it survives the session's command limit (`setsid nohup python3 $SKILL/scripts/render.py --all --q final
--scale 0.75 --spp 12 > out/render.out 2>&1 &`); it resumes from the frames on disk.
