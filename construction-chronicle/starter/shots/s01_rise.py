"""The tower rises: a slow quarter-orbit at a high three-quarter view (one eased move a shot)."""
import math


def build(s):
    M = s.model()
    s.track(M)
    s.daylight()
    s.camera(lens=30)

    def path(u, f):
        a = math.radians(-70 + 35 * u)
        return (math.cos(a) * 36, math.sin(a) * 36, 18 - 3 * u), (0, 0, 4 + 3 * u)
    s.move(path, ease='linear')
