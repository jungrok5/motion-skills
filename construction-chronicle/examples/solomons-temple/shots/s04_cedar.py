"""c. 967 BCE. Cedar logs lashed into floats come down the coast towed by oared boats, low sun from the west over
the sea (1 Kgs 5:23). A high camera on the sea side tracks with the rafts, the coast beyond them."""
import sets


def build(s):
    rafts = sets.cedar_sea(s, s.T0, s.T1)
    s.daylight(strength=0.3, dust=3.0)
    s.camera(lens=40)
    r = rafts[1]
    T0, T1 = s.T0, s.T1

    def path(u, f):
        T = T0 + (T1 - T0) * u
        y = r['y0'] + (T - T0) * r['speed']
        return (r['x'] - 42 + 8 * u, y - 34 + 10 * u, 15 - 3 * u), (r['x'] + 4, y + 4, 0)
    s.move(path, ease='linear')
