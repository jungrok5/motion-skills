# QA — every fault found, and what catches it

The owner's rule: a fault found once never comes back. Each row: how it showed · the cause · what catches it now · the fix.

| # | how it showed | cause | caught by | fix |
|---|---|---|---|---|
| 1 | the charge aura and the fire jutsu blew the screen out to white; the floor went orange | fluid injection scaled by 60·DT per splat, three splats a tick, fire lights of 7–9, fire ramp ending in white | stills of `--sheet`; review row 3 | splat amounts per tick (charge .07 + .045·lvl, heat .32 + .1·lvl), dissipation up, ramps clamped (`min(dye, 1.4)`), the hottest fire stays fire-coloured, fire lights 2–3.4 |
| 2 | dropped puppets near the lens looked huge | drop height 7 m from a high camera | stills | drop from 3.4 m, scale in over .3 s |
| 3 | `createRadialGradient … non-finite` mid-game | the windup glow read `f.act.u`, unset on the first tick of a windup | check.mjs (the bot plays; a throw fails it) | glow from `t − act.t0`; `glow()` refuses non-finite input |
| 4 | the hero's feet slid when a dash turned him | the yaw snapped to the dash direction with the feet planted | check.mjs "planted feet never slide" | the turn is a pivot hop: feet released at the start of the prep, the yaw eased over the prep |
| 5 | a knocked-back puppet's foot stretched 21 cm from its spot | knockback moved the root with both feet planted | check.mjs "planted feet stay on their spot" | stagger releases the feet for .2 s, then plants them |
| 6 | legs overreached by 1–5 cm (idle after a wide stance, walking, turning while charging) | planted feet wider than the pose's leg could reach | check.mjs body limits | `seat()`: the pelvis sinks until both legs reach; the gait hurries the swinging foot when the planted one is left `maxOff` behind |
| 7 | the brute (scale 1.42) slid its feet while walking | the gait planted feet in pose units but the rig scales them | check.mjs slip (22 cm) | `feet({ scale })` works in metres |
| 8 | a planted foot jumped 2.4 cm on the tick a step landed | a rig asked for before `push(t)` cached the previous pose for time t | check.mjs slip | `fighterLive.push` forgets cached rigs at or past the last sample |
| 9 | hands and blades through the ground on landing | `foeHang` / `foeLand` poses: blade pointing down, hands out of reach | check.mjs body limits; the cast sheet's hang and land rows | poses retuned; the spear and the brute have their own |
| 10 | a clone teleported 15 m with its feet down | check.mjs kept the last ult's clone positions under the same names | — (a false alarm) | check.mjs forgets bodies that are gone |
| 11 | rain rings cut in half at cell edges, the same ring stamped everywhere, rings on a dry night | one ring per cell looked up in two cells only, always on | `--frames` at full size | rain is a per-topic option (`floor.rain`), looked up in 3 × 3 cells, each drop its own period and size |
| 12 | stone lanterns read as white boxes | a light stone colour, a large glow drawn over them | stills | darker stone, a smaller glow at the window |
| 13 | long empty stretches between waves | 1.2 s clear wait + 1.4 s before the first drop | `--sheet` over 60 s | 1.0 s + 1.1 s |
| 14 | the template's slash follow-through overreached 4 mm | a wider-shouldered build on the engine's pose | check.mjs on a fresh `new-game.mjs` project | the template gives its own `slashEnd` |
| 15 | the hero's foot overreached while knocked back (a different seed, a different game) | the knockback moved the root with the feet planted | check.mjs body limits on another seed | the hurt releases the feet for .25 s, then plants them; `seat()` iterates to 8 |
| 16 | the sound clipped (peak 2.0) when several puppets burned at once | many roars summed past the glue compressor | check.mjs sound on seed 11 | a hard limiter (−3 dB, ratio 20) and headroom after it; check more than one seed |
