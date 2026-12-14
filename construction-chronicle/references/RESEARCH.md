# Research: from records to a dossier

The film is only as good as its dossier. Research first, in `research/`; the model reads its numbers from there and
`scripts/audit.py` checks that every number has a source and that the built model measures what the dossier says.

## Where to look (in this order)

1. **Primary records.** The building account (texts, chronicles, building contracts, accounts of payments), the
   architect's drawings, surveys and measured drawings, dated photographs of the works. For an ancient building the
   texts; for a modern one the archive (city archives, the architect's foundation, national libraries, HABS/HAER for
   US buildings, Wikimedia Commons for dated photographs with their sources).
2. **Excavation and survey reports.** Plans and sections of what survives; for a building that does not survive,
   the excavated buildings of the same time and region (parallels).
3. **Scholarly readings.** Where the records are unclear or disagree, the main readings and who holds them.
4. **The site.** An elevation model and a satellite picture (`scripts/fetch_site.py`): AWS Terrain Tiles (Terrarium,
   open data; SRTM, GMTED, ETOPO1 and others) and Sentinel-2 cloudless (EOX, CC BY 4.0). Read the landform: valleys,
   spurs, slopes, where water runs, where the city stood.

`scripts/fetch_sources.py` copies every source's `fetch` URL into `cache/sources/` (git-ignored) so a measurement
can be checked against its verse or page. Texts that are in copyright are quoted short, by reference.

## The dossier

`research/sources.json` — every source: `id`, `kind` (text, drawing, survey, photo, excavation, article, elevation,
satellite, note), `title`, `url`, optional `fetch`, `use` (what it gives the model).

`research/measurements.json` — the unit (`unit.cubit_m` or the metres per unit; what was chosen, why, the
alternatives) and every size the model uses: `value`, `unit` (cubit, m, palm, finger, foot, count, deg), `src` (an id),
`ref` (verse, page, figure), `grade`, `note`; `alt` for the other readings.

| grade | means | needs |
|---|---|---|
| text | stated in a primary record | `ref` |
| derived | computed from stated numbers (circumference -> diameter) | `note`: the computation |
| parallel | taken from an excavated or surviving building of the period | `note`: which and why |
| interpretation | one reading where the records disagree or are unclear | `note` or `alt`: the other readings |
| estimate | no evidence; chosen by building logic | `note`: why, and that it can be replaced |

`research/timeline.json` — story day 0 (`day0_doy`: its day of the year, for the sun), `events` (each with `T`, the
year, `ref`, `grade`) and `phases` (`name`, `T: [start, end]`, `grade`). Most schedules are estimates inside the
recorded start and end: say so.

`research/AUDIT.md` — written by `scripts/audit.py`: the model's measured sizes against the dossier and the evidence
count by grade. Commit it; it is the answer to "how do you know?".

## The ground of the period

Today's DEM is today's ground: later platforms, fills, quarries, terraces, roads and buildings are in it. Find what
changed since the period (in the example: Herod's platform, about 300 x 480 m of fill and vaults a thousand years
later) and sculpt it back in `model.py`: cut out the later work, fill the hole from the slopes round it (iterative
averaging), put back what was there (the summit rock), and level only what the builders levelled (the court). Say
in the brief what was done and why.

The satellite picture is for reading the site, never a texture: it shows the modern city.

## Unknowns

Every building has parts no source gives (a door's leaves, a roof's finish, the height of a socle). Fill them from a
parallel of the period first, then from building logic, and grade them so. Show what the record supports; leave out
what is pure invention (a decorated surface no one described stays plain).
