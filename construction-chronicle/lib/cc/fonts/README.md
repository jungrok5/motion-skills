# Fonts

| file | font | license |
|---|---|---|
| `BarlowCondensed-700.woff2` | Barlow Condensed Bold: the year in the caption, the end title. © 2017 The Barlow Project Authors | SIL Open Font License 1.1 (`OFL-Barlow.txt`) |
| `BarlowCondensed-500.woff2` | Barlow Condensed Medium | SIL Open Font License 1.1 (`OFL-Barlow.txt`) |
| `JetBrainsMono.woff2` | JetBrains Mono: the caption line, the credit, the card's small print. © 2020 The JetBrains Mono Project Authors | SIL Open Font License 1.1 (`OFL-JetBrainsMono.txt`) |

PIL reads the `.woff2` files directly. For a caption in Hangul or another script, put an OFL font here (Pretendard:
this repo has a copy in `holo-pass/pass/fonts/`) and name it in `caption.py`'s `font()` calls.
