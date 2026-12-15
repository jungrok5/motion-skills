"""964 BCE. The side chambers go up along the House (1 Kgs 6:5-10): three storeys, the cedar floors resting on the
rebates of the main wall, five, six and seven cubits wide. A low aerial from the south-east, close over the ramp:
the whole works at once, the sledges and gangs on the ramp, carriers in the yard, the walls and chambers rising."""
import math


def build(s):
    M = s.model()
    s.track(M)
    s.daylight(strength=0.3)
    s.camera(lens=32)

    def path(u, f):
        a = math.radians(-58 + 22 * u)
        r = 72 - 10 * u
        return (30 + math.cos(a) * r, -8 + math.sin(a) * r, 36 - 6 * u), (26, -12, 6)
    s.move(path, ease='linear')
