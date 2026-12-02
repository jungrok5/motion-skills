# painted-cinemagraph

A living painted illustration in one fixed form: a small lit place seen low and at 3/4 in a snowstorm at night, apartment
blocks close behind it leaving the frame, painted in code as rough digital gouache (hard-edged broken-colour dabs, a
mid-value azure key) with its light landing on the snow banked against its base (a lit top, a bright crest, the glow through
the snow's lip, a shadowed front) — then brought to life as a cinemagraph:
chip-shaped snow through four depths that warms in front of the light, a stuttering tube, switching windows, steam, snow
sliding off the roof, a passing car's light, a slow eased camera. Give it a topic and it builds that topic's own place
in the same form, then renders a 1920×1080 (or 1080×1920) MP4, optionally a seamless loop.

```bash
node painted-cinemagraph/scripts/check.mjs painted-cinemagraph/starter                 # gates → "all checks passed"
node painted-cinemagraph/scripts/render.mjs painted-cinemagraph/starter --shots        # out/starter-shots.jpg
node painted-cinemagraph/scripts/render.mjs painted-cinemagraph/examples/spin-cycle    # out/spin-cycle.mp4 (15 s, a coin laundry)
node painted-cinemagraph/scripts/new-film.mjs my-film --title "First Snow"             # a new project (fill BRIEF.md first)
```

Requirements: Node + Playwright Chromium, ffmpeg (Python 3 only to serve a page: `python3 -m http.server`).

Made from the Threads post by @jwo9500_illust — https://www.threads.com/share/BAPqVJKupq (a painted snowy-night kiosk
brought to life; see `references/SOURCE.md` and the owner's notes in `references/FEEDBACK.md`). Samples: https://jungrok5.github.io/motion-skills/painted-cinemagraph/
