# Light — how this style paints it

How the source painting handles light, from a painter's critique of v2 (2026-12-09, a painter agent asked by the owner:
"회화작가 불러와서 뭐가 문제고 어떻게 개선할지 물어봐") and the owner's notes after it (`FEEDBACK.md`). The engine
follows this; a new topic's place follows it too.

## The order a painter works in
1. **Value plan before any light.** Night here is mid-value (blocks #6f8fb8–#8aaacd, ambient snow #8a9bc0). Values
   above ~88 % and all warm hues belong to the interior and the snow it lights — nothing else.
2. **The interior is the lamp.** Hot pale yellow under the ceiling (#ffefb8), peach in the middle (#f6c09e), pink toward
   the floor (#e59a92). Contents are mid-to-high warm notes; frames are cream or rose, thin, lost in the glow at the top.
   The lamp takes no light from the scene (`lit: 0`) — tinting it washes it white.
3. **Frame the light.** The canopy's outward faces are a DIM ochre (#a8843c, sponged) the light does not reach, so the
   opening blazes under it; its lip is one hard bright line (#fbd4cd) along the opening only, fading to lilac at the ends.
4. **Spill on what is near.** Walls and machines next to the opening take a lilac-pink (#d89ab8–#c49aaf) only close to
   it and along the base; posts are mauve (#7a6378), never blue-black, with a warm rim on the side facing the light.
5. **Contact.** A thin dark warm-violet line (#5a4660) where everything meets the snow, the hottest snow right against it.
6. **Light on the snow, in layers of strokes** (the owner: "원본은 연한색으로 빛 범위까지 칠하고 더 진한색으로 빛의 강도를
   표현해서 위에 또 칠하고 붓의 느낌도 나고"):
   - a PALE colour (#c8bbd3) in broad strokes over the whole reach of the light;
   - a STRONGER warm colour (#eec1b6) on top where the light is strong;
   - the hottest cream (#fbe3c9 → #fff6ea) right against the base and on the lumps it hits.
   The layers **nest and overlap** — each runs under the next, and each thins and fades over a wide margin past its own
   edge — so there is no gap and no band between them ("경계는 없애죠 겹쳐서 … 실제로 빛은 저렇지않지"). The outermost
   strokes are half snow, half pale, laid over the edge so it melts into the snow. The snow's relief only shades the colour.
   The light stays short: about the place's width, and a fraction of its height deep.
7. **Halation is small and edge-eating.** The bright interior blurred and screened over itself and its frames, a few
   pixels out, then it stops (`p.halate`). The air around keeps its mid blue; the air glow is a whisper (`a` ≈ .1).
8. **Flakes** passing in front of the light take a faint warm tint.

## In the code
`p.brush` (a flat brush stroke with bristle streaks and tapered ends) · `p.spill(A, B, H)` (the layered snow light) via
`k.spill(p, cam, face, { u0, u1, cap, reach })` · `k.litFloor` · `p.contact` · `p.halate` · `k.rim` · `p.keep` (paint in
order, kept flat through the repaint) · `p.late` (draw after the repaint: lips, contact lines, halation).

## Kept as it is (the owner's decision, 2026-12-09)
The painter also advised removing the all-over broken-colour texture, the angular snow chips and the many small window
specks (they flatten the value hierarchy). The owner chose to fix only the light; those stay (`FEEDBACK.md`, "rough,
not hazy").
