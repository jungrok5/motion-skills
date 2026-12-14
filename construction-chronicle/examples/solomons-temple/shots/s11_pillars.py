"""960 BCE. Jachin on the right and Boaz on the left of the porch (1 Kgs 7:15-22): eighteen cubits, capitals of five
with lily work, nets and two rows of pomegranates. They are lowered into place; the camera looks up from the court."""


def build(s):
    M = s.model(what=('site', 'house', 'court', 'bronzes', 'works', 'city'))     # no crew this close: they read as dolls
    s.track(M)
    s.daylight(strength=0.3)
    x, y, z = M.P['Jachin']
    s.camera(lens=26)
    s.move([(0, (x + 22, -12, 1.7), (x - 2, -1, 7.5)), (1, (x + 15, -6, 1.6), (x - 2, 0, 8.0))])
