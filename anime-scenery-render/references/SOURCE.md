# The source, and what this skill takes from it

**Post:** そとうみ (@sotoumisorato) on X, 2026-12-13 —
https://x.com/sotoumisorato/status/2132025146982772840?a=W7DvDlVAmIjINuARnOU&s=19
"#今年も残りわずかなので今年一番伸びた作品を貼る / 手描きアニメ風レンダリングでした" (the year's most-watched piece:
a hand-drawn-anime-style rendering). Read through `api.fxtwitter.com`; the clip from `video.twimg.com` (scratch only,
never committed).

## The clip (10.4 s, 1280×720, 24 fps)

One held shot, split down the middle: left the grey clay of a 3D scene, right the same frame rendered as a hand-painted
anime background. The owner asked for the right half only ("회색부분은 안보여줘도되") — this skill renders whole frames
of the painted side and never shows clay.

- **Camera.** Low, at the foot of a stone stair, looking up it; held still (a few pixels of drift at most).
- **Composition.** The stair climbs steeply into the frame to a vermilion torii on the crest; the grass hill's flank
  fills the lower right, its ridge falling from the torii to the right edge; a towering cumulus fills the sky behind the
  crest; deep blue sky in the top-right corner.
- **What moves.** Only the wind: the grass strokes bend and come back in travelling waves, lighter where a gust
  presses them. The clouds and the stone hold still.

## The look, measured (frame at 5 s, painted half)

| region | colours (k-means, share) |
|---|---|
| sky, top | `#294768` → near the horizon `#4086a3` |
| cumulus | lit `#faf4ed` (37 %), pearl `#e0e1de`, shade `#d1d6d5` — light, cool, never dark |
| grass | dark `#3d512d` (46 %), mid `#566c37` (29 %), light `#778b47` (13 %), yellow-green highlights on top |
| stair | treads `#56554e`, risers `#312f2d`, lit wall top `#998e7c` |
| torii | vermilion lit ~`#d9643a`, shade ~`#a8462a`, black feet, dark grey kasagi |

- **The hand.** Every surface is flat painted tones with hard, slightly broken edges; no gradients except the sky. Grass
  is long fern-like strokes, each one flat colour, laid along the slope; dark hollows are painted shapes, not shading.
  Cumulus: cream lit masses, pale cool-grey crescents under every bump, a crisp lumpy silhouette against the blue.
  Stone: grey tones with hairline dark cracks and soft worn patches.
- **The light.** High sun from the left: grass tops yellow-green, risers in shade, the wall throws a shadow strip onto
  the grass beside it, clouds lit on their left / front.

## Taken / not taken

Taken: the form (a held low shot of a 3D place painted as an anime background, wind in the grass), the rendering
language above (flat tones split by light and cast shadow, stroke grass, cel cumulus, deep blue sky), the frame size
and rate.
Not taken: the artist's own scene, model or textures (everything here is built in code), the clay/painted split, the
artist's name on anything the skill makes.
