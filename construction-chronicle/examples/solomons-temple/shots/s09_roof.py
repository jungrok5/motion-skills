"""963 BCE. The roof: cedar beams across the House and planks over them (1 Kgs 6:9), the porch roofed, the scaffolds
struck. A high oblique from the north-east, slowly closing in."""


def build(s):
    M = s.model()
    s.track(M)
    s.daylight(strength=0.3)
    s.camera(lens=35)
    s.move([(0, (80, 70, 60), (10, 0, 12)), (1, (64, 56, 46), (10, 0, 13))])
