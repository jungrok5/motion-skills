# The source

**@krishnerkar's post** — https://x.com/krishnerkar/status/2131877531280347304?a=ObIB2kFG-dqOdRyQdrE&s=19 (read
through `api.fxtwitter.com`, CONTRIBUTING.md "X · Threads 게시물에서 출처 읽기").

> i gave gpt 6.3 astra one prompt to recreate a historically accurate cinematic timelapse of the 144 year long
> construction of the famous Sagrada Familia. over the course of 20 hours it found historical
> archives/images/blueprints/satellite imagery to construct the entire model in 3D to an excruciating detail inside
> blender…

The clip: 2:00, 4K, silent in the feed. Read from a contact sheet of the clip (the film itself is not kept here):

| what the clip does | what this skill keeps |
|---|---|
| a year in big condensed numerals top-left ("1882") with a small spaced-capitals line under it ("BARCELONA · SAGRADA FAMÍLIA", "NATIVITY FAÇADE", "THE NAVE IS COMPLETE") | the caption: a year and one line naming the stage (`caption.py`); this skill adds the verse or record the stage comes from |
| close shots of stones being laid, cranes and scaffolds, workers small in frame | the building made part by part on its real schedule (`build.py`): every stone, beam and pole is born on its day; scaffolds rise with the walls and are struck; the crew stay small |
| aerial shots of the site growing as the city grows round it | the site from a real elevation model and the city of the period round it (`site.py`, `fetch_site.py`) |
| interiors, night, a vision of completion, fireworks | moments outside the building (here: the quarry, the cedar rafts, the casting at night, the dedication at dusk) built as their own sets |
| an end title over an aerial: name, city, "1882 — 2026" | the title card at the end only, over the finished building, with the years and the © line |
| warm hazy grade, long lenses on the aerials, slow eased moves | the look in `finish.py`: aerial haze by depth, warm grade, soft bloom, grain, vignette; one eased move a shot |

What is not taken: the Sagrada Família (its model, plans or any frame of the clip), the post's prompt, its music.
This skill is written from scratch; its worked example is a different building, Solomon's Temple, from its own
sources (`examples/solomons-temple/research/`).
