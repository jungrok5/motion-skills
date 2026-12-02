# Fonts

`film.js` loads these with `FontFace` from `./fonts/` next to it, so pages and renders work offline. The end title uses
`PCSerif` (Source Serif 4); the small kicker and caption use `PCSans` (Inter) with `PCKR` (Noto Sans KR) for Hangul.

| file | family | used for | license |
|---|---|---|---|
| `SourceSerif4-Variable.woff2` | Source Serif 4 (latin subset, variable, from Google Fonts) | title | SIL OFL 1.1 — `OFL-SourceSerif4.txt` |
| `Inter-500.woff2` | Inter 500 (latin subset, `@fontsource/inter` 5.1.0) | kicker, caption | SIL OFL 1.1 — `OFL-Inter.txt` |
| `NotoSansKR-500.woff2` | Noto Sans KR 500 (KS X 1001 subset) | Hangul kicker and caption | SIL OFL 1.1 — `OFL-NotoSansKR.txt` |

The Korean file is a subset (the 2,350 KS X 1001 syllables, Latin-1, punctuation). A syllable outside it falls back to
a system font — look for it in the stills.
