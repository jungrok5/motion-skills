# THE FIRST TEMPLE — brief

## 1. The building and the story

The House that Solomon built on Mount Moriah in Jerusalem (1 Kings 5-8; 2 Chronicles 2-5): a long-room temple
facing east, 60 by 20 cubits inside and 30 high, a porch of 10 cubits in front with two bronze pillars, three
storeys of side chambers round it, cedar inside and gold over the cedar, a court with a bronze altar, a cast bronze
Sea on twelve oxen and ten wheeled stands. The work began in the month Ziv of Solomon's fourth year (966 BCE in the
conventional chronology) and ended in the month Bul of his eleventh year: "seven years" (6:37-38). The film covers
more: David bought the threshing floor of Araunah and built an altar there (2 Sam 24:18-25), gathered stone, cedar
and bronze (1 Chr 22) and gave Solomon the plan (1 Chr 28:11-19). It ends with the dedication, when the cloud filled
the House (1 Kgs 8:10). The viewer should come away knowing how it was built and how much of that is written down.

## 2. The sources

Texts (Sefaria, the JPS translation, quoted short by verse): 1 Kings 5-8, 2 Chronicles 3-4, 1 Chronicles 22 and 28,
2 Samuel 24, Jeremiah 52:21-23 (the pillars hollow, the pomegranates), Ezekiel 40-41 only where Kings is silent
(wall thickness, door widths) and graded interpretation. Parallels: the temples of Ain Dara and Tell Tayinat
(tripartite plan, two-pillared porch, podium, side galleries) and Tel Motza (a contemporary temple near Jerusalem).
Readings: Ritmeyer's placement of the Holy of Holies over the summit rock (the Foundation Stone). The cubit: the
long (royal) cubit of 52.5 cm ("the former measure", 2 Chr 3:3), with 44.5 cm and 48 cm named as the other
readings. Site: AWS Terrain Tiles DEM and Sentinel-2 cloudless (EOX). All in `research/sources.json`.

Readings that change the building, and the ones taken: the porch height (2 Chr 3:4 MT has 120 cubits; the LXX and
most commentators 20; taken 20); the Shrine's 20-cubit cube under a 30-cubit roof (a raised floor or a lower
ceiling; taken: a lower ceiling); the main wall's thickness (Ezekiel's 6 cubits); the podium (Ain Dara's, scaled).

## 3. The numbers

`research/measurements.json`: 50 measurements, 39 from the texts, 2 derived (the pillar's diameter from its
circumference), 1 from a parallel, 8 interpretations; each with its verse. `research/AUDIT.md` measures the built
model against them (house width, length and height, the pillars, the Sea's brim and depth, a stand's frame, the
altar, the cherubim's span: all within 1 %).

## 4. The site and the ground of the period

Lat 31.7781, lon 35.2354; a 6 km square at 8 m and a 40 km far field at 80 m. Today's ground carries Herod's
platform (about 300 x 480 m of fill and vaults, a thousand years later): it is cut out and filled from the slopes
round it; the summit rock is put back as a low crest; Solomon's court is levelled into it, retaining walls of great
stones where the ground falls. The City of David is on the spur to the south (houses of the Iron Age), olive trees on
the slopes; the Kidron to the east and the Mount of Olives beyond.

## 5. The schedule

Day 0 = 2 Ziv, year 4 (`day0_doy` 118). Phases (estimates inside the recorded seven years): site 0-40, foundations
40-420, walls 420-1250, porch 700-1300, side chambers 800-1500, roof 1250-1560, scaffolds struck 1560-1700, interior
1560-2450, court 1600-2500, casting 1700-2350 (in the Jordan plain, 7:46), bronzes set 2300-2500, altar 2450-2650;
complete day 2737 (Bul, year 11); dedication day 3070 (Ethanim). The stones come dressed from the quarry (6:7); the
earth ramp rises with the walls on the south side and is cleared when the roof is on.

## 6. The cut (16 shots, 3,144 frames, 2:11)

| shot | frames | story | caption | camera |
|---|---|---|---|---|
| s01_floor | 192 | one day c. 975 BCE | c. 975 BCE · The threshing floor of Araunah · David builds an altar (2 Sam 24:25) | half-orbit at shoulder height, dawn to afternoon |
| s02_stores | 168 | 3 years | c. 974 BCE · David lays aside stone, cedar and bronze (1 Chr 22:2-5) | high slow push |
| s03_quarry | 216 | 40 days | c. 967 BCE · Stones made ready at the quarry (1 Kgs 6:7) | high three-quarter, drifting down |
| s04_cedar | 168 | 40 minutes | c. 967 BCE · Cedar floated down the coast (1 Kgs 5:23) | aerial tracking the rafts |
| s05_plan | 168 | 60 days | 966 BCE · Year four, Ziv · the House is laid out (1 Kgs 6:1) | straight down, descending |
| s06_found | 216 | 390 days | 966 BCE · Great stones, eight and ten cubits (1 Kgs 7:10) | low dolly |
| s07_walls | 240 | 840 days | 965 BCE · The walls rise · no hammer was heard (1 Kgs 6:7) | aerial quarter-orbit |
| s08_rebates | 168 | 700 days | 964 BCE · Side chambers, five, six, seven cubits (1 Kgs 6:6) | crane up at the south-west corner |
| s09_roof | 192 | 340 days | 963 BCE · Beams and planks of cedar (1 Kgs 6:9) | high oblique, closing in |
| s10_casting | 216 | 6 hours, night | 962 BCE · Cast in clay in the plain of the Jordan (1 Kgs 7:46) | slow push at eye height |
| s11_pillars | 192 | 55 days | 960 BCE · Jachin and Boaz, eighteen cubits (1 Kgs 7:15-21) | low, looking up |
| s12_sea | 168 | 70 days | 960 BCE · The Sea on twelve oxen (1 Kgs 7:23-25) | low orbit |
| s13_shrine | 216 | 880 days | 961 BCE · Cedar within, then gold (1 Kgs 6:15-28) | walk down the Great Hall |
| s14_complete | 216 | 137 days | 959 BCE · In the month Bul the House was finished (1 Kgs 6:38) | aerial half-orbit, morning |
| s15_dedication | 216 | 1 hour, dusk | 959 BCE · The cloud filled the House (1 Kgs 8:10) | rise behind the crowd |
| s16_title | 192 | held | title: THE FIRST TEMPLE / JERUSALEM · c. 966 – 959 BCE / © line | slow pull back |

Sets outside the building (`sets.py`): the threshing floor, David's stores, the quarry, the sea with cedar floats,
the casting yard, the dedication crowd and cloud.

## 7. The look

Late-spring light for the work's start, the seasons turning through the long shots (the hour held, the sun's path
moving with the day of the year), morning on the east front for the completion, dusk for the dedication, night
with furnaces for the casting. Pale limestone (meleke) with drafted margins on the great stones, cedar brown (not
red), bronze and gold hand-finished. Aerials with haze to 7 km. People small.

## 8. Still review

Scored on the preview contact sheet (three stills a shot; 0-2 per row of `references/BRIEF.md`). Fixed before the
render: spiky lily capitals (now a cast lotus crown), red cedar, the quarry's boxes above ground, the rafts shot into
the sun, the side chambers hidden by the ramp, the completion and title shots after sunset, a mannequin in the
pillars shot, orange gold in the interior, black stair-stepped holes at the windows, 'praise' poses that read as ears.

| shot | evidence | period | order | time | picture | material | people | captions |
|---|---|---|---|---|---|---|---|---|
| s01_floor | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| s02_stores | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| s03_quarry | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| s04_cedar | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| s05_plan | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| s06_found | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| s07_walls | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| s08_rebates | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| s09_roof | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| s10_casting | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| s11_pillars | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| s12_sea | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| s13_shrine | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| s14_complete | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| s15_dedication | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| s16_title | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |

The rafts and boats (s04), the furnaces and moulds (s10) and the cloud's form (s15) come from parallels and
interpretation, not from a measured source, and the dossier grades them so (Evidence 2 by its own rule). Fixed after
this sheet: the smoke's hard edge against the sky (the `veil` pass), the
foundation shot's figures (camera higher and further back).
