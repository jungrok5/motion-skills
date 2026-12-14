"""965-963 BCE. The walls rise course by course (1 Kgs 6:7). The camera rides up with the work at the head of the
earth ramp on the south side: loaded sledges come up on their ropes, the stones are levered over from the scaffold
and settle into the course, the gangs walk back down beside the empty sledges. It keeps its height above the wall
top, so the wall keeps rising under it."""


def build(s):
    M = s.model()
    s.track(M)
    s.daylight(strength=0.3)
    s.camera(lens=30)
    wt = M.P['wall_top']

    def path(u, f):
        h = wt(s.T(f))
        return ((44 - 8 * u, -50 + 3 * u, h + 15 - 2 * u), (12 - 2 * u, -8, h - 1.0))
    s.move(path, ease='linear')
