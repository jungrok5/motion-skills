# 坂の上のバス停 (The bus stop at the top of the hill) · BRIEF — the worked example

ONE LINE      a country road climbing a grass hill to a bus stop standing alone on the crest, poles and wires going over the top
THE PLACE     a two-lane road on a coastal hill, midsummer, late morning; the wind comes up from the sea side
THINGS        the road (5.6 m, worn asphalt, white edge lines, centre dashes) in a slow S; the stop on the crest — a wooden
              shelter (2.6 × 1.4 × 2.2 m, red tin roof), the round blue sign on a 2.4 m white post, a vending machine, a
              concrete pad; wooden telegraph poles (9 m, three wires, sagging 70 cm) on the left; a white guardrail on the
              right where the land falls away; a band of tall summer weeds along the right shoulder; two bushes on the left
NEW PROPS     road, guardrail, pole, busStopSign, shelter, vendingMachine (added to the kit for this piece)
LAND          a ridge crossed by the road: foot at z 22, crest at z −34, 11 m high, the slope steepening toward the crest
              (concave) so the crest stands on the skyline; on the right the hill sinks away and drops beyond the rail;
              a level lay-by cut beside the road for the stop's pad
GROUND        summerGrass leaf strokes (90 px, cover 4); a reed band of blades on the right shoulder (64 px, steep lean);
              none on the road or the pad
LIGHT         sun from the right and behind the eye ([.58, .7, .42]): the near flank and the rail lit, poles' left faces in
              shade, the rail's shadow on the weeds
SKY           #24446c → #4c93b0; the hero cumulus tower on the right standing off the crest, a low bank left behind the
              poles, a third low mass far right
WIND          from the right ([-1, -.2]), stronger than the starter (gusts every ~9 m)
SHOT          eye 1.35 m up on the left lane, 8 m up the road from the foot, looking up the road at the crest
              (look [6, 11.5, -40]), 40° lens, a 40 cm push over 10 s; road in the centre, poles and wires left,
              rail and weeds right, the stop small on the skyline right of the road, the cumulus filling the right half
REVIEW LOG    1 the crest hid the stop (convex hill) → concave ridge profile
              2 road invisible (ribbon culled) → solids double-sided
              3 no grass by the road (road AABB blocked it) → block: false
              4 wires dotted at distance → minimum on-screen radius
              5 shadows smeared (a sea box stretched the bounds) → bounds from casting solids < 150 m; the sea dropped
                (it never showed below the lens)
              6 the stop's pad hung over the drop → a level lay-by cut into the height function
              7 build took 55 s → road level tabulated (~10 s)
