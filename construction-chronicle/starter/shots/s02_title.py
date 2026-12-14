"""The end card over the finished building: a slow pull back; the title comes up on it."""


def build(s):
    M = s.model()
    s.track(M)
    s.daylight()
    s.camera(lens=35)
    s.move([(0, (30, -34, 12), (0, 0, 5)), (1, (34, -39, 13), (0, 0, 5))])
