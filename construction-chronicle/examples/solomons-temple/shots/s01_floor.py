"""c. 975 BCE. Araunah's threshing floor on the bare crest; through one day David's altar of field stones rises on it,
the oxen go and the sledge is laid on it for wood (2 Sam 24:22-25). A slow half-orbit at shoulder height, dawn to
late afternoon, the City of David below to the south."""
import math
import sets


def build(s):
    M = s.model(what=('site', 'city'))
    s.track(M)
    x, y, z = sets.threshing_floor(s, M, at=(55.0, 0.0), T0=s.T0, T1=s.T1)
    s.daylight(strength=0.3)
    s.camera(lens=38, fstop=5.6, focus=lambda u, f: 29.0 - 3 * u)

    def path(u, f):
        a = math.radians(-120 + 70 * u)
        r = 30 - 3 * u
        return (x + math.cos(a) * r, y + math.sin(a) * r, z + 6.5 - 1.5 * u), (x, y, z + 0.9)
    s.move(path, ease='linear')
