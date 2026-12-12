# BRIEF.md — template

Write this in the project before `plan.json`, after reading `analysis/OVERVIEW.md` and every sheet.

```markdown
# Brief — <short name>

- **Topic (the user's one line):** …
- **Footage:** each file — what it shows, length, usable windows, speech (from OVERVIEW.md), faces.
- **Platform / length:** Shorts / Reels / TikTok, N s (12–45), 1080×1920.
- **Persona / tone:** whose voice (a cheerful food vlogger, a calm day log, a reviewer), 반말 / 존댓말, the energy.
- **Language on screen:** the user's language (their one line decides it).
- **Voice:** engine + name + speed (sampler: `voices.py`). **Music:** procedural mood + bpm / model prompt / file; beat-synced?
- **Look:** caption style (pop / box / clean), accent colour, colour look (food / bright / film / cool / mono / none).
- **Hook (first 2 s):** which frame, the title words, why it stops the scroll.
- **Story:** beats in order → file + seconds for each (getting there → the place → the thing → the reveal → close).
- **Kept voices:** which speech moments play with their own sound, and the quoted caption.
- **Privacy:** faces to hide (strangers, staff), anything else to keep out (plates, screens, addresses).
- **Guesses to confirm:** facts the footage cannot tell (taste, price, name) — ask, or mark as a guess.
```

## Stills review (answer in BRIEF.md after `render.py --storyboard`)
1. Does shot 1 stop the scroll — the best frame, a readable title, the subject big?
2. Is the subject in every frame, clear of the caption and the right-hand buttons (`focus` on it)?
3. Can each caption be read in one glance (≤ 2 lines, ≤ 16 a line)? Is the marked word the one that matters?
4. Does each narration line say something the picture doesn't (why, how it felt, what's next)?
5. Does the order tell the day (getting there → the thing → the reveal), and does each cut have a reason?
6. Are kept voices clear and quoted, with no narration over them?
7. Any stranger's face visible? Anything private (an address, a card, a screen)?
8. Is the music's mood the user's mood — and quiet under every voice?
