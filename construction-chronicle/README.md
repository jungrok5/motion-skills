# construction-chronicle

A cinematic time-lapse of a building being built, researched from its sources and made in Blender. Give it a
building: it gathers the records, plans, excavations and parallels, an elevation model and satellite picture of
the site; writes every size and date into a graded dossier; builds the building in Python part by part on its real
schedule (stone by stone, beam by beam, with ramps, scaffolds, quarries and crews) on the ground of its period; and
films a 2-minute chronicle with year captions and an end title. An audit measures the model against the dossier.

Made from @krishnerkar's post, https://x.com/krishnerkar/status/2131877531280347304?a=ObIB2kFG-dqOdRyQdrE&s=19 (a
Sagrada Família construction time-lapse made in Blender from archives, blueprints and satellite imagery). Worked
example: **Solomon's Temple**, from David's threshing floor (c. 975 BCE) to the dedication (959 BCE), in
`examples/solomons-temple/`.

## Quick start

```bash
pip install bpy numpy pillow          # Blender 5.x as a Python module (Python 3.13)
cd construction-chronicle/starter     # a placeholder tower, offline
python3 ../scripts/render.py --still s01:0.5,s02:0.9 --q draft      # -> out/stills/*.jpg
python3 ../scripts/check.py --no-render
python3 ../scripts/motion_preview.py --shots s01_rise --seconds 2   # consecutive frames -> out/motion/s01_rise.mp4

cd ../examples/solomons-temple        # the worked example
python3 ../../scripts/fetch_site.py --lat 31.7781 --lon 35.2354 --size 6000 --spacing 8   # DEM + satellite (network)
python3 ../../scripts/audit.py        # the evidence audit -> research/AUDIT.md
python3 ../../scripts/render.py --still s07:0.5,s11:0.5 --q preview
python3 ../../scripts/build_strip.py --shot s14 --t0 -5 --t1 2740 --n 48 --hour 8.5 --hold 0.8   # the whole build, one camera -> out/strip/
```

A new building: `python3 scripts/new_chronicle.py my-building --title "…" --place "…" --span "…" --lat … --lon …`,
then follow `SKILL.md`.

Requirements: Python 3.13 with `bpy`, numpy and Pillow; ffmpeg for the MP4. Samples page:
https://jungrok5.github.io/motion-skills/construction-chronicle/
