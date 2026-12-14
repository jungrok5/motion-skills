"""The end card over the finished House: a very slow pull back over the court in the early morning; the title comes up on it."""


def build(s):
    M = s.model(what=('site', 'house', 'court', 'bronzes', 'city'))
    s.track(M)
    s.daylight(strength=0.3)
    s.camera(lens=40)
    s.move([(0, (120, -95, 44), (16, 0, 6)), (1, (132, -105, 49), (16, 0, 6))])
