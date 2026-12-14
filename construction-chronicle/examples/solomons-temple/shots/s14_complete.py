"""959 BCE, the month Bul (1 Kgs 6:37-38): the House finished, the court walled, the bronzes in place, low morning
sun on the east front. A wide aerial half-orbit from the Mount of Olives side, the sun behind the camera."""
import math


def build(s):
    M = s.model()
    s.track(M)
    s.daylight(strength=0.3)
    s.camera(lens=35)

    def path(u, f):
        a = math.radians(-30 + 60 * u)
        r = 120 - 15 * u
        return (15 + math.cos(a) * r, math.sin(a) * r, 50 - 8 * u), (16, 0, 7)
    s.move(path, ease='linear')
