# Source

Made from Akella's Codevember 2026, day 24, "Nest":

- repository: https://github.com/akella/codevember-2026/tree/main/24-nest
- live: https://akella.github.io/codevember-2026/24/
- shared at: https://x.com/akella/status/2128476776074768684?a=iR4WrHcFZSmXi4Iz25I&s=19 — "Codevember 2026 / 24 / Nest.
  Procedural forest, 362Kb download size, 5 million triangles on screen. Also autumn and winter versions. #threejs",
  with an 18 s 1024×1024 clip: looking up through a beech canopy into a hazy sun, god rays in teal-green air, dust
  motes, a dark bird of prey with golden translucent flight feathers gliding and beating slowly across the light.

How it was read: the post through `api.fxtwitter.com/2/thread/<id>`, the clip from `video.twimg.com` as a contact sheet,
the folder's README (its "Under the beeches" section describes the page in detail) and its source file list, all in a
scratch folder. Nothing from it is in this repository or on the site.

## What this skill takes (methods and the shot)
- The shot: walking a lane through a wood, looking up into a low sun; a bird flying slowly ahead through the light;
  portrait first; an exact loop because the wood is one stretch repeated along the lane and the eye walks one stretch a loop.
- Trees grown in code at load, not shipped: a trunk to a fork, limbs rising in a spiral and arching out, alternate side
  shoots lying flatter at each order, bare inner limbs with leaves clustered at their ends, leaf cards with a painted
  spray, bark painted to tile both ways; crowns shy of their nearest tall neighbours so channels of light run between
  them; tiers (tall, middle, saplings); far copies dissolving in leaf by leaf.
- Light through a deep opacity map of the wood seen from the sun, folded into one stretch; the haze ray-marched at half
  size reading that map at each step (a leaf counted darker for the air than for what it lights), forward scattering,
  a clear first few metres so the near bird stays crisp, patchy mist on a periodic noise, the map's look-up shifted by the
  crowns' sway so the beams sway; motes seen only where the sun reaches them; leaves turned edge-on flashing.
- The bird: a wing designed as one smooth outline from below, flight feathers fitted so their tips land on it, coverts
  reaching to the leading edge (no dent at the elbow), angles held at four knots along the arm and blended so the wing
  bends as one surface, a slow stroke mostly below the body line in stretches eased in and out of long glides, a slow
  second clock in the glide, a bank from the turn's sideways part that does not flip, the sun showing through the vanes.
- Seasons as a value that recolours and drops the leaf cards (autumn turning by tree and by place in the crown, winter
  bare twigs and dried leaves kept low), the sun map redrawn as they fall.

## What it does not take
- No code. The source folder has no licence file; everything here is written from the description of the methods, in
  WebGL 2 (three.js r170, `ShaderMaterial`), not WebGPU / TSL. No shaders, numbers or files were copied.
- Not its wood or its bird: no beeches, no eagle, no Botaniq-measured proportions. The starter is a spring birch wood
  with a grey heron, the example an old pine wood at dusk with an eagle-owl; every film grows its own species and
  builds its own bird from the brief.
- Not its other pages (the Cycles nest, the inside-out nest, the fireflies, the pocket of space): this skill is the
  canopy walk only.
- No generated or captured motion: the bird is keyed in code (code-only skill).
