# The look

The look is not in the render: Cycles writes linear EXR (colour + mist), and `scripts/finish.py` makes the picture
in numpy. Change `look=` in `chronicle.py` (film-wide) or a shot's `look=` and run finish again; nothing re-renders.

| key | default | what |
|---|---|---|
| `exposure` | -3.2 (example: -3.0) | stops; the physical sky is bright. Night and interiors: -1.6 to -2.0 |
| `haze_dist`, `haze_start`, `haze_amount`, `haze_color`, `haze_auto` | 2600 m, 40 m, 0.85, warm grey, on | aerial perspective from the mist pass; the colour from the horizon when `haze_auto`. Aerials: `haze_dist` 6000-8000 |
| `contrast`, `saturation`, `warm`, `lift` | 1.06, 0.88, 0.05, 0.012 | the source's warm, slightly lifted, unsaturated grade |
| `bloom`, `threshold` | 0.05, 0.85 | soft glow round the sun's glints, fire and molten metal |
| `vignette`, `grain`, `sharpen` | 0.22, 0.018, 0.35 | the lens and the film |
| `out_size` | 1920x1080 | frames are rendered smaller (`--scale 0.75`) and upscaled with a Lanczos filter and sharpening |

## Light

- The sun is placed by the site's latitude and longitude, the story day and the hour (`s.daylight()`); a physical
  sky (multiple scattering) fills. A fixed sun (`fixed=(el, az)`) for night or an exact moment.
- Night: a sun a few degrees under the horizon (blue dusk) plus warm point lights (fires, furnaces, lamps).
- Interiors: the building's own lamps or work lamps, whiter than you think (a warm lamp on gold turns orange-red).
- Old things do not shine: stone and timber rough 0.85-0.95; bronze and gold rough 0.25-0.35 with a wandering
  roughness, never a mirror.

## Materials that read from 200 m

Large-scale variation per part (`tint`) matters more than fine texture: stones a few percent lighter or darker from
each other read as masonry from the air; fine noise averages away to a flat colour. Cedar and other red woods go
muddy-red from the air at full saturation: keep them brown (`#8c5f42`).
