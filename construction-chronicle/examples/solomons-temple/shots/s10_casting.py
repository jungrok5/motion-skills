"""962 BCE, night in the plain of the Jordan between Succoth and Zarethan (1 Kgs 7:46): the furnaces roar, the bronze
is poured into the clay mould of a pillar and glows along its length. A slow push at eye height."""
import sets


def build(s):
    L = sets.casting(s, s.T0, s.T1)
    s.daylight(strength=0.12, fixed=(-5.0, 285.0))
    s.camera(lens=32, fstop=4, focus=lambda u, f: 11.0 - 2 * u)
    s.move([(0, (6, -13, 3.2), (-1, 1, 0.8)), (1, (3, -9.5, 2.6), (-1.5, 1, 0.8))])
