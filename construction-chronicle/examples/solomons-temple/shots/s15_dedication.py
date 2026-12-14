"""959 BCE, the month Ethanim (1 Kgs 8:1-11): the court full of people at dusk, smoke from the altar, and the cloud
filling the House. A slow rise behind the crowd from the north-east (the altar's ramp is on the south)."""
import sets


def build(s):
    M = s.model(what=('site', 'house', 'court', 'bronzes', 'city'))
    s.track(M)
    sets.dedication(s, M, s.T0, s.T1)
    s.daylight(strength=0.3)
    c = M.U.c
    s.camera(lens=30)
    s.move([(0, (c(142), c(40), 5), (c(30), 0, c(13))), (1, (c(138), c(34), 13), (c(28), 0, c(16)))])
