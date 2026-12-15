# The brief, and how stills are judged

Write `BRIEF.md` in the project before any geometry (`scripts/new_chronicle.py` puts the form below there). A topic
("Solomon's Temple") is not a brief. The brief settles which building, as it stood when, from which sources, told
in which moments. The research, the model and the shots answer to it.

<!-- form -->
## 1. The building and the story

What it is, where, who built it and when (the recorded start and end), how long the work took. The span the film
covers: from which moment (a purchase, a plan, the first stone) to which (completion, a dedication, today). What the
viewer should understand at the end. *(One paragraph.)*

## 2. The sources

The primary records (texts, building accounts, drawings, surveys, photographs, excavation reports), the scholarly
readings, the parallels of the period, the elevation model and the satellite picture. Each gets an id in
`research/sources.json`. Where they disagree, name the readings and which one this film takes and why.

## 3. The numbers

The unit (and its length in metres, with the alternatives), every size the model uses, each with its source, its
reference and its grade (text / derived / parallel / interpretation / estimate) in `research/measurements.json`.
What the sources leave open, and how the model fills it.

## 4. The site and the ground of the period

The place (latitude, longitude), what the DEM shows today and what was different then (later platforms, fills,
quarries, roads). How the ground is sculpted back. The town or landscape round the building at the time.

## 5. The schedule

Story day 0 and its date; the phases in order with their days (`research/timeline.json`), each graded; what holds
up what (foundations before walls, walls before roof beams); what is temporary (ramps, scaffolds, cords, stockpiles)
and when it comes and goes.

## 6. The cut

The shots in order (2:00-2:20 for a film to post): for each its id, frames, story days, hour, the caption (year and
one line with the verse or record), the camera (one eased move) and what it shows that no other shot does. Which
moments are outside the building (a quarry, a forest, a workshop, a ceremony) and their own sets. The last shot
carries the title card.

## 7. The look

The light of each shot (hour, season, weather), the haze, the grade. What must read as which material (the stone,
the timber, the metal). What stays small (people).

## 8. Still review

Scores (below) for each shot's stills, and what was fixed.
<!-- end form -->

## The still review (score each shot's stills 0-2; fix anything under 2 before the full render)

| | 2 = right | ask |
|---|---|---|
| Evidence | every visible size is in the dossier and the audit passes; anything shown that the sources do not give is graded interpretation or estimate | could a scholar ask "where does that come from?" and get an answer? |
| Period | nothing later than the date on screen (no later walls, roads, tools, materials); the ground is the ground of the period | is anything anachronistic in frame? |
| Order | parts appear in a builder's order and are held up by what is under them; temporary works come and go | does anything float or appear before its support? |
| Time | the shot shows time passing (things rise, light moves) and the caption's year matches its story days | would a still of the first and last frame look the same? |
| Picture | the subject reads at a glance; light shapes it (no flat noon unless chosen, no backlight that blacks it out); no blank walls up close | what is the first thing the eye lands on? |
| Material | stone reads as that stone, timber as timber, bronze as bronze, gold as gold, never plastic, never a mirror; old things do not shine | would a builder name the material? |
| People | small in frame, in poses of the work, feet on the ground; never a close-up mannequin | does any figure read as a doll? |
| Captions | year big, line small, top-left, inside the safe area, English, short | can it be read in a second and a half? |
| Motion | in the motion preview (`motion_preview.py`), consecutive frames: parts travel into place and settle, nothing pops or vanishes; sledges and porters walk with feet that do not slide; poses hold about a second | play it: is it animation, or a slideshow of states? |
