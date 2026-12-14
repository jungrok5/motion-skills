"""961-960 BCE. Inside the Great Hall: the stone walls are lined with cedar to the ceiling, then overlaid with gold;
the cypress floor goes down; the partition closes the Shrine where the two cherubim stand (1 Kgs 6:15-28). Lamps of
the work, then the ten lampstands (7:49). A slow walk west down the hall."""
import bpy


def build(s):
    M = s.model(what=('site', 'house', 'court', 'works'))
    s.track(M)
    s.daylight(strength=0.3)
    c, zf = M.U.c, M.P['zf']
    for k in range(8):                                    # work lamps along the hall
        ld = bpy.data.lights.new(f'work{k}', 'POINT')
        ld.energy = 180
        ld.color = (1.0, 0.86, 0.68)
        ld.shadow_soft_size = 0.3
        o = bpy.data.objects.new(f'work{k}', ld)
        o.location = (c(14 + 9 * (k // 2)), (-1 if k % 2 else 1) * c(2.5), zf + 2.6)
        s.scene.collection.objects.link(o)
    sh = bpy.data.lights.new('shrine', 'POINT')
    sh.energy = 500
    sh.color = (1.0, 0.86, 0.68)
    so = bpy.data.objects.new('shrine', sh)
    so.location = (c(0), 0, zf + c(12))
    s.scene.collection.objects.link(so)
    s.camera(lens=22)
    s.move([(0, (c(47), c(-3), zf + 2.0), (c(5), 0, zf + c(9))), (1, (c(30), c(-2), zf + 2.2), (c(3), 0, zf + c(9)))])
