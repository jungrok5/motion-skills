"""c. 967 BCE. A quarry in the hills (1 Kgs 5:29-32): the bed steps down layer by layer as blocks are freed and
dragged to the yard, already dressed (6:7). A high three-quarter view that drifts down over forty days."""
import sets


def build(s):
    (x, y, z), face = sets.quarry(s, s.T0, s.T1)
    s.daylight(strength=0.3)
    s.camera(lens=28)
    s.move([(0, (17, -25, 12), (0, 1, -1.5)), (1, (12, -20, 8), (0, 2, -2.5))])
