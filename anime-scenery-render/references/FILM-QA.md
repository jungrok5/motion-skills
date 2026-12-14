# Frame audit — after every MP4

The stills rubric (BRIEF.md) judges one frame; this judges the film. Do it on the rendered MP4, not on the page.

```bash
node <skill>/scripts/render.mjs piece.html --sheet 12          # 12 moments on one sheet → out/piece-sheet.jpg
node <skill>/scripts/render.mjs piece.html --run 5 6           # 6 consecutive frames at full size → out/piece-run/
ffmpeg -ss 5 -i out/piece.mp4 -frames:v 1 out/mp4-5.png        # a frame from the encoded film
```

| # | look for | at | fails when |
|---|---|---|---|
| 1 | the sheet | `--sheet 12` | the frame changes composition (the camera should be nearly still), a moment is blank or white |
| 2 | wind | `--run 5 6`, flip through | the grass does not move, moves all together like a sheet, or moves so fast it strobes |
| 3 | sizzle | `--run`, the far grass and the ridge | strokes pop on and off from frame to frame (aliasing) — check.mjs's sizzle number agrees |
| 4 | still things | `--run` | stone, road, props or the cumulus shimmer, crawl or shift (they must hold; only the paper tooth is fixed too) |
| 5 | the push | first and last frame | the move is more than a gentle push (≤ 50 cm) or it starts / stops with a jerk |
| 6 | the encode | the MP4 frame vs the PNG | banding in the sky or blocks in the grass (lower `--crf`) |
| 7 | length | `ffprobe` | the film is not the brief's length, not 1920×1080 at 24 fps, or has a sound track it should not |

Write what failed in BRIEF.md's review log, fix, render again.
