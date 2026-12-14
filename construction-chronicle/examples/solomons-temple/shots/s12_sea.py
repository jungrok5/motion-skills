"""960 BCE. The molten Sea set on its twelve oxen, three facing each way (1 Kgs 7:23-26), the ten stands on their
wheels lined up beside the House, the altar's core rising beyond. A low orbit round the Sea."""
import math


def build(s):
    M = s.model(what=('site', 'house', 'court', 'bronzes', 'works', 'city'))     # no crew this close
    s.track(M)
    s.daylight(strength=0.3)
    x, y, z = M.P['sea']
    s.camera(lens=28)

    def path(u, f):
        a = math.radians(-60 + 50 * u)
        r = 19 - 2 * u
        return (x + math.cos(a) * r, y + math.sin(a) * r, 3.2 + 1.5 * u), (x - 2, y + 2, 2.2)
    s.move(path, ease='linear')
