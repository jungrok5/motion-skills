"""c. 974-971 BCE. On the crest David stacks what he has prepared (1 Chr 22:2-5, 22:14): dressed stone, cedar, copper
ingots, growing over three years. A high slow push from the south-east; the old altar stays where it was built."""
import sets


def build(s):
    M = s.model(what=('site', 'city'))
    s.track(M)
    sets.threshing_floor(s, M, at=(55.0, 0.0), T0=-3301, T1=-3300)
    cx, cy, cz = sets.stores(s, M, center=(30.0, -8.0), T0=s.T0, T1=s.T1)
    s.daylight(strength=0.3)
    s.camera(lens=30)
    s.move([(0, (cx + 44, cy - 46, cz + 20), (cx + 2, cy - 6, cz)),
            (1, (cx + 34, cy - 36, cz + 13), (cx, cy - 6, cz + 1))])
