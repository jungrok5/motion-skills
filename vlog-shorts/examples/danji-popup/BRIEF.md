# Brief — danji-popup

- **Topic (the user's one line):** 광교 갤러리아 단지 팝업 뿌시러 가기
- **Footage** (the owner's family's; not in the repo — put your own in `footage/` to re-run):
  - `01_bus.mp4` 4.5 s, the bus there
  - `02_door.mp4` 3.3 s, the Galleria's revolving door and a Christmas tree
  - `03_showcase.mp4` 4.5 s, the popup case of chapssaltteok; a staff member's face at the top → `blur_faces`
  - `04_plate.jpg` the three at home, held up (black sesame, chocolate, matcha)
  - `05_cutting.mp4` 68 s, cutting them open on the table, dim. Speech: "밑에 엄청 딱딱한 … 두꺼운 떡이 있어" (24.6–27.6 s)
  - `06_section.jpg` the matcha cross-sections, sharpest frame of the day
- **Platform / length:** YouTube Shorts / Reels, ~30 s, 1080×1920.
- **Persona / tone:** a cheerful food-popup vlog, 존댓말 섞인 들뜬 말투, short lines.
- **Tone:** `mz` (the owner's 맛깔나게, 센스 있게): 못 참지, 반칙, 비주얼 그 잡채, 바삭함 실화?, 폼 미쳤다 — reactions, not a tour.
- **Voice:** `buddy` — our own designed narrator (the owner's pick ①), tuned to the tone and pace of the narrator in
  VLLO's version (a male voice, quick, lively ends) without copying it. First pass was `adam` (Supertonic M1).
  **Music:** the `pop` preset — `presets.py music --use pop --seconds 40` (best of 4 takes; loop measured at 71.4 bpm, cuts on
  half beats). Credit Google in the post.
- **Look:** `pop` captions, yellow `#ffd640` accent, `food` colour look, dim shots lifted.
- **Hook:** the matcha cross-section (06), tight and pulling out, title "광교 갤러리아 / 단지 팝업 [뿌시러] 가기" — the
  payoff first.
- **Story:** bus (whip = travel) → door (punch, sparkle) → showcase (zoom in, faces hidden) → the three on the plate (fade,
  "합격!" label) → cutting black sesame → their own voice on the thick rice cake → chocolate → matcha fast-forward →
  the reveal (flash, heart) → the section again with the closing line.
- **Kept voices:** 05 at 24.4–27.4, captioned "밑에 [두꺼운 떡]이 있어".
- **Guesses to confirm:** "겉이 바삭바삭", "촉촉한 초코 케이크" are read from the picture and the couple's talk.

## Stills review
1. Shot 1 stops the scroll — the green layer, big; title readable. ✔
2. Subjects clear of captions; the plate photo's `focus` on the three. ✔
3. Captions ≤ 2 lines, ≤ 14 a line; marked words carry the line. ✔ (the quote was one line too wide → shrink rule)
4. Lines add why / how and a reaction (못 참지, 그 잡채, 양심 있네, 손 떨렸다), not what's visible. ✔ (`tone.py`: 0 warn;
   two list lines run 4.1 s — the pauses between "흑임자, 초코, 말차" are worth it)
5. Order tells the trip; each transition has a reason. ✔
6. The kept voice is quoted, no narration over it. ✔
7. The staff face is mosaicked. ✔
8. Upbeat pop, ducked under the voice. ✔
