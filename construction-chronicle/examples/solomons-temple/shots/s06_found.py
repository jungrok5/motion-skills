"""966 BCE. The great stones of the foundation (1 Kgs 5:31, 7:10): eight and ten cubits, set course by course in the
trenches and the socle, the court's retaining walls rising round the summit. A slow descent towards the south-east corner of the socle."""


def build(s):
    M = s.model()
    s.track(M)
    s.daylight(strength=0.3)
    s.camera(lens=28, fstop=8, focus=lambda u, f: 30.0)
    s.move([(0, (22, -36, 9.0), (2, -15, 0.8)), (1, (15, -31, 6.0), (-4, -14, 1.0))])
