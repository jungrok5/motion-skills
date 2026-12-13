# Brief — weekend-vlog

- **Topic (one line, as a user would type it):** 주말 하루 꽉 채우기
- **Footage** — four films from this repository standing in for phone clips (code only, the owner's own work; render them
  with `bash vlog-shorts/examples/weekend-vlog/footage.sh` into the git-ignored `footage/`):
  - `bibimbap.mp4` 21.1 s, 1080×1350 (4:5 — cropped to 9:16), no sound — `embroidery-reel`: a bibimbap stitched card by
    card: rice 1–2.8 s, egg 8 s, all six cards joined by thread 14–17 s, the recipe card from 18 s
  - `matcha-tulip.mp4` 17.1 s, 1080×1920, pour sound — `latte-art-pour`: the tulip poured in four steps, finished at 13 s
  - `pine-dusk.mp4` portrait, no sound — `canopy-light-loop`: the sun low through pine silhouettes, the camera drifting; only
    its first 3.5 s are used. `analyze.py` calls it dark / shaky — it is a silhouette on purpose, so `grade: 1.0` keeps it from
    being lifted
  - `spin-cycle.mp4` 15.0 s, 1920×1080 (landscape — a 9:16 slice is a third of it; `focus` x ≈ 0.4 keeps the lit front with the washers), no sound —
    `painted-cinemagraph`: a coin laundry in falling snow; its neon blinks off near 6 s and its own title card starts at 12 s,
    so both are cut around
- **Platform / length:** Shorts / Reels, ~30 s, 1080×1920.
- **Persona / tone:** a calm weekend diary, 반말, one short line a shot.
- **Tone:** `mz` — reactions and twists, not a tour of the plate: 정성 반칙, 폼 미쳤다, 그냥 느좋 (3 slang words).
- **Voice:** `bestie` (our designed voice, the owner's pick ②; Qwen3-TTS). **Music:** local AI (Magenta RT 2), best of 4 takes, a 4-bar loop at 90 bpm, cuts on
  the beat, -11 dB, ducked 0.55 under the voice:
  `python3 ../../scripts/music_pick.py --prompt "acoustic guitar fingerpicking, warm cozy folk pop, light percussion, shaker" --seconds 34 --out music/bgm.wav`
  (seed 2 wins, score 3.37). Credit in the post: "Music: Magenta RealTime 2 ©
  Google LLC, CC BY 4.0". (Without the model: `"music": {"engine": "procedural", "mood": "cozy", "bpm": 90}`.)
- **Look:** `pop` captions, warm yellow `#ffc94d` accent, `film` look.
- **Hook:** the finished tulip, tight and pulling out — the prettiest frame of the day first — with "주말 하루 / [꽉] 채우기".
- **Story (the day in order):** lunch: rice (whip = arriving) → the egg (punch, sparkle) → all six cards joined by thread (zoom-through,
  "점심 완성" label) → dessert: the pour, fast, its own pour sound under the line → the tulip (flash, heart) → dusk walk in the
  pines (fade) → night: the laundromat in the snow (whip) → slow push in, closing line, outro "다음 주말도 [기대 중]".
- **Kept voices:** none (no one speaks); the pour keeps its own sound at 0.12 (at 0.25 it smudged the line over it: CER 0.24 → 0.06).

## Stills review
1. Shot 1 stops the scroll — the tulip big, title clear of the cup.
2. Each subject is where the zoom points (the 4:5 and 16:9 films are cropped to their subject).
3. Captions ≤ 2 lines, ≤ 16 a line; the marked word carries the line.
4. Lines add what the picture can't (정성 가득, 무조건 반숙, 한 번에) rather than naming what's visible.
5. Morning → night order; every transition has a reason (whip = moving on, flash = the reveal, fade = time passing).
6. No kept speech to protect.
7. No faces.
8. Music under every line, never fighting it.
