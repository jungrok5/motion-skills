"""965-963 BCE. The House's walls rise course by course, stepping in at each storey; the earth ramp climbs with
them, sledges of stone go up, scaffolds rise (1 Kgs 6:7). A slow aerial quarter-orbit."""
import math


def build(s):
    M = s.model()
    s.track(M)
    s.daylight(strength=0.3)
    s.camera(lens=30)

    def path(u, f):
        a = math.radians(-60 + 40 * u)
        r = 150 - 20 * u
        return (12 + math.cos(a) * r, math.sin(a) * r, 70 - 12 * u), (14, -4, 6 + 4 * u)
    s.move(path, ease='linear')
