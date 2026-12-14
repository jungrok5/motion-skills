"""966 BCE, the month Ziv. The summit is cleared and the House pegged out with cords on the rock (1 Kgs 6:1, 1 Chr
28:11-19: the plan David gave). A camera looking straight down descends towards the cords."""


def build(s):
    M = s.model()
    s.track(M)
    s.daylight(strength=0.3)
    s.camera(lens=30)
    s.move([(0, (12, -26, 230), (12, -2, 0)), (1, (12, -14, 95), (12, -2, 0))])
