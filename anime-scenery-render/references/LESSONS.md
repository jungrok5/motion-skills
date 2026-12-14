# Lessons — what went wrong while building this skill, and the fix

**Matching a look: put our frame beside the source's at the same size.** Every big step forward came from a
side-by-side at film size, not from a thumbnail: the grass went from "too bright and fine" → "too dark, camouflage" →
"an upright hedge" → screen-space strokes only by comparing frame against frame. Measure the source's colours (k-means
per region) and write them down (SOURCE.md) before tuning a palette.

**Grass is placed on the picture, not on the ground.** Scattering by area gave dense far grass and a few huge near
blades. Roots now come from rays cast from the shot's eyes, so the density is even on screen; rays that go into the sky
or land where grass does not grow are not counted (otherwise 65 % of a low shot's rays are wasted in the sky and the
ground is bare).

**Strokes must hang down the picture.** Laid along the slope in 3D, then lifted by a lean, the strokes on a slope that
faces the eye pointed straight up (the lift dominates on screen). The direction is chosen on the picture (the fall line
as seen, forced to run downward), projected back onto the ground's tangent plane, and the lean is measured on screen too.
Long strokes on a ridge read as spikes: the length is clamped (`Lmax`).

**One tone per stroke.** Per-fragment jitter and a lighter tip on every stroke made salt-and-pepper chaos. Each stroke is
one flat palette tone from clump noise × sun × shadow; only a third of the strokes in sun get a lighter tip.

**Stairs read as a ramp unless the sun is low and the risers dark.** A high sun lit treads and risers alike. The sun's
z went down (.22), each step got its own small tone offset (`vary`), and the ink found the risers once its depth
threshold was small enough (.01–.03).

**Cumulus is a body with bumps, not a pile of balls.** Spheres stacked in towers read as snowmen, then as smooth blobs.
What works: a few big body puffs carrying a body normal (the cloud's overall light) with sun occlusion against the body,
grown into cauliflower in two levels of smaller puffs, toned by the body light (lit or shade region) with a crescent
from each puff's own rim. Keep the shade colours light and cool: a cumulus is never dark.

**GLSL3 is strict.** `gl_FragColor` does not exist (declare `out highp vec4 oc;`) and `projectionMatrix` is not given
to fragment shaders (pass `uProj`). A compile error leaves the frame white with nothing in the log unless the render
script prints every console error (`--debug`).

**Thin things need a minimum on-screen size.** Wires drawn at their real radius dissolved into dots. A wire's radius is
at least ~0.75 px at its distance from the eye.

**Ribbons are double-sided.** A road ribbon built in one winding was culled as a back face and vanished; solids, shadow
casters and the info pass are DoubleSide.

**Not everything blocks grass.** Grass skips points inside solids (by AABB); a road's AABB covered the whole hill and
left the verges bare. Flat things that grass may grow beside are `block: false`.

**Shadow bounds come from what casts.** A huge flat box (a sea) stretched the sun's shadow camera and smeared every
shadow; bounds now take only solids under 150 m that cast, and thin wires cast none.

**A convex hill hides its crest.** Looking up a convex road from its foot, the crest — and the bus stop on it — sank
behind the near slope. A concave profile (steepening toward the crest) puts the crest on the skyline. Things on the crest
need level ground under them (the lay-by cut into the height function), or a pad hangs over the drop.

**Height functions are called a lot.** A road level computed by averaging the hill at every call made the build take
55 s; a lookup table brought it to ~7 s.

**Speed: paint the sky once at output size.** The sky and the clouds at 2× supersampling cost half of every frame;
drawn at output size into their own target and blitted under the set, a full-size frame went from ~10 s to ~5 s.

**Endless loops in generators hang the render.** A cloud tower whose radius shrank geometrically never reached its top
and ran node out of memory; generators get a floor on every shrinking quantity.

**Read frames back without JSON.** The first check.mjs passed every frame (8 M numbers) through `page.evaluate`, used
5 GB and took 15+ minutes; luminance as base64 plus a hash of every RGBA value takes ~70 s for the whole check.

**One browser per render worker.** Four pages in one Chromium share its one GPU process, and SwiftShader then draws on
one core: the "4-worker" MP4 ran at load 1. Each worker now launches its own browser — 240 full-size frames in ~4 min.
