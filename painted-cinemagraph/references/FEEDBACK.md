# The owner's feedback on this skill

Kept as standing rules for painted-cinemagraph (the shared ones are in the repo's `references/OWNER-FEEDBACK.md`).

## 2026-12-02 — v1 did not look like the source at all
> "원본이랑 다시 비교해봐 느낌 많이 달라서 같은 형태로 주제만 바꿨다는 느낌이 안들어 전혀"
> "빛이 반사되는 느낌 표현이 원본이랑 달라"
> "원본이 훨씬 더 거칠다고 해야 되나 우리는 그냥 뿌옇잖아"
> "그 방향으로 다 고치고 예제도 눈으로 바꿔" · "신경써서 만들어"

What v1 got wrong, and the rule each became (v2):
- **The form, not only the subject.** v1 took the nouns (snow, night, a lit kiosk, towers) and painted them frontally on a
  stage with a sky band. The source is a low 3/4 view: a small lit place left of centre, blocks close behind it and
  cropped by the top of the frame (no sky). → `lib/persp.js` is the style's camera; every film is built in it.
- **Rough, not hazy.** v1 laid soft round strokes, then blurred layers, bloomed and hazed them — fog. The source is flat,
  opaque, hard-edged marks whose neighbours differ in value and hue. → `lib/repaint.js` re-lays every layer as squarish
  broken-colour dabs; no layer blur; bloom ≤ .1. `check.mjs` → crisp (mean neighbour difference ≥ 13.5; the source 15.2).
- **Light on snow is painted, not glowed.** v1 used soft radial pools. The source throws a blotchy field of light below
  the opening — near-white at the threshold, warm pink further out, sinking into the cool snow at a ragged edge — and
  every lump of snow in it is lit on top with a cool hollow under it; the snow banked at the base glows; the roof's
  underside carries a bright line; edges facing the light get a rim; flakes in front of the light turn its colour.
  → `p.spill` / `k.spill`, `k.rim`, the shelter kit's lit underside, warm flakes in `weather.js`.
- **Value and hue from the source, measured.** v1 was a dark navy night (median .47); the source is a mid-value azure
  snowstorm (median .56, blocks ≈ #6c89ad, ground ≈ #8798bc, interior ≈ #dfac99). → `check.mjs` key: median .38–.68.
- **The example uses the same form.** v1's example changed the weather to rain; the owner asked for snow, so that the
  example reads as "the same painting, another topic".

## 2026-12-02 — the light on the snow (v2 → v2.1)
> "원본의 빛은 눈의 쌓인 느낌 높낮이 때문에 빛도 딱 그렇게 반사되고 눈의 투명함까지 느껴지는데 우리는 뭔가 저만큼 반사
> 안될것 같은데까지 멀리 반사되네"

- **The snow has height, and the light follows it.** In the source the snow is banked against the base: the light lands
  on the bank's top, the crest is the brightest line, and the bank's front drops at once into lilac shadow. Beyond it
  the ground stays cool. v2 laid a flat field of light far out over the snow. → `p.spill` is now a lit drift: a run of
  rolls and lumps (crest and foot from layered noise), its top modelled cream → peach (rising sides brighter), the crest
  a lumpy bright line, a few lumps close by lit on top; nothing lit past a short distance.
- **The snow is translucent.** Under the crest the light glows through the lip — a broad soft pink-orange band fading
  into the shadow. → the bank's front is painted as a gradient plane (lip → shadow → ground), then broad strokes.
- **The light starts at the base.** The ground under a lit roof is the brightest snow (`k.litFloor`), running into the
  bank, so there is no cool gap between the place and its light.
- **The field barely takes the scene's light.** The snow field's tint from the lights is .15: light on snow is the
  spill's, not a glow over the whole ground.

## 2026-12-02 — three steps, not two
> "너무 경계가 뚜렷해 원본은 한 3가지 단계로 빛을 표현했다면 우리는 그게 좁아서 어둡고 밝고 이런느낌인데"

- **The light comes down in three wide steps.** Cream at the threshold → a broad peach-pink middle running over the
  crest and down the lip → a mauve that sinks into the blue ground. v2.1 went from cream straight to a dark lilac shadow
  in a narrow band, so it read as just "bright / dark". → `p.spill` paints s1 cream, s2 peach-pink (the lip colour with a
  little cream), s3 mauve (lip and shadow mixed), each a wide band; broad strokes straddle the steps so each melts into
  the next; the crest line is soft; nothing in the bank is dark. Banks are deeper (`drop` .42–.46 at a place, .26 at a
  machine) to give the three steps room.
