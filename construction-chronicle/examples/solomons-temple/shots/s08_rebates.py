"""964 BCE. The side chambers go up along the House (1 Kgs 6:5-10): three storeys, the cedar floors resting on the
rebates of the main wall, five, six and seven cubits wide. A rising crane move at the south-west corner, where the chambers turn round the rear of the House."""


def build(s):
    M = s.model()
    s.track(M)
    s.daylight(strength=0.3)
    s.camera(lens=24)
    s.move([(0, (-38, -30, 3.5), (-2, -10, 6)), (1, (-34, -27, 15), (0, -8, 7))])
