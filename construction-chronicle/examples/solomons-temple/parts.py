"""The temple's furnishings and bronzes, each at the size the sources give (U = units from measurements.json).
Every function returns a geo.Mesh in a local frame (base at z = 0, centred on x, y) so model.py can place it and
audit.py can measure it."""
import math

import numpy as np

from cc import geo
from cc.util import rng


def pillar(U, seed=0):
    """Jachin / Boaz: a hollow cast shaft 18 cubits high and 12 round (1 Kgs 7:15; metal 4 fingers, Jer 52:21), a
    capital of 5 cubits (7:16): a bowl ('globe', 7:41) wrapped in a checker net with seven festoons of chain (7:17),
    two rows of 100 pomegranates round it (7:20, 7:42) and lily-work 4 cubits high on top (7:19). The low base is an
    estimate after the lion column bases of Tell Tayinat's portico."""
    m = geo.Mesh()
    R = rng('pillar', seed)
    r = U.m('pillar.diameter') / 2
    H = U.m('pillar.height')
    cap = U.m('capital.height')
    lily = U.m('capital.lily')
    base_h = U.c(0.8)
    m.add(geo.lathe([(r * 1.32, 0), (r * 1.32, base_h * 0.45), (r * 1.18, base_h * 0.6), (r * 1.12, base_h)], 48),
          tint=0.5, smooth=True)                                                   # base (estimate)
    flutes = []
    # the shaft: 12 cubits round at mid-height (the measured section), a slight swell at the foot and a collar at the top
    prof = [(r * 1.04, base_h), (r * 1.01, base_h + U.c(0.4)), (r, base_h + H * 0.5), (r * 0.99, base_h + H - U.c(0.5)),
            (r * 1.05, base_h + H - U.c(0.25)), (r * 1.05, base_h + H)]
    m.add(geo.lathe(prof, 64, True, False), tint=0.55)                             # shaft
    z0 = base_h + H
    bowl_h = cap - lily
    # the bowl (gulah): bulging, then narrowing to the lily-work
    bprof = [(r * 1.05, z0), (r * 1.25, z0 + bowl_h * 0.25), (r * 1.32, z0 + bowl_h * 0.55), (r * 1.22, z0 + bowl_h * 0.9),
             (r * 1.1, z0 + bowl_h)]
    m.add(geo.lathe(bprof, 64, False, False), tint=0.6)
    # checker net over the bowl: rings and meridians
    for k in range(5):
        zz = z0 + bowl_h * (0.12 + 0.19 * k)
        rr = np.interp(zz, [p[1] for p in bprof], [p[0] for p in bprof]) + 0.02
        m.add(geo.lathe([(rr, zz - 0.025), (rr + 0.02, zz), (rr, zz + 0.025)], 64, False, False), tint=0.45)
    for j in range(32):
        a = 2 * math.pi * j / 32
        pts = []
        for t in np.linspace(0.05, 0.95, 9):
            zz = z0 + bowl_h * t
            rr = np.interp(zz, [p[1] for p in bprof], [p[0] for p in bprof]) + 0.025
            pts.append((math.cos(a) * rr, math.sin(a) * rr, zz))
        m.add(geo.tube(pts, 0.018, 4), tint=0.45)
    # seven festoons of chain hanging from under the lily-work
    for j in range(7):
        a0, a1 = 2 * math.pi * j / 7, 2 * math.pi * (j + 1) / 7
        pts = []
        for t in np.linspace(0, 1, 14):
            a = a0 + (a1 - a0) * t
            zz = z0 + bowl_h * (0.92 - 0.38 * math.sin(math.pi * t))
            rr = np.interp(zz, [p[1] for p in bprof], [p[0] for p in bprof]) + 0.06
            pts.append((math.cos(a) * rr, math.sin(a) * rr, zz))
        for q in range(len(pts) - 1):                                                # links
            a_, b_ = np.array(pts[q]), np.array(pts[q + 1])
            for w in np.linspace(0, 1, 3, endpoint=False):
                c = a_ + (b_ - a_) * w
                V, F, _ = geo.lathe([(0.02, -0.035), (0.032, 0), (0.02, 0.035)], 6, False, False)
                m.add((V, F, True), at=c, rx=1.5708 * (q % 2), rz=a0, tint=0.4)
    # two rows of 100 pomegranates
    for row, t in enumerate((0.3, 0.62)):
        zz = z0 + bowl_h * t
        rr = np.interp(zz, [p[1] for p in bprof], [p[0] for p in bprof]) + 0.07
        for j in range(100):
            a = 2 * math.pi * (j + 0.5 * row) / 100
            pr = 0.075
            V, F, _ = geo.lathe([(0, -pr), (pr * 0.8, -pr * 0.7), (pr, 0), (pr * 0.8, pr * 0.6), (pr * 0.35, pr * 0.85),
                                 (pr * 0.45, pr * 1.25), (pr * 0.2, pr * 1.15)], 8, False, False)
            m.add((V, F, True), at=(math.cos(a) * rr, math.sin(a) * rr, zz - 0.04), tint=0.65 + R.uniform(-.05, .05))
    # lily-work (7:19, 7:22): a cast lotus crown, eight broad petals over eight, each in low relief and opening at
    # the top in a scalloped rim (the shape of Phoenician and Egyptian lotus capitals; the detail is a reading)
    zl = z0 + bowl_h
    nt, nz = 128, 18
    V = []
    for iz in range(nz + 1):
        v = iz / nz
        for it in range(nt):
            th = 2 * math.pi * it / nt
            p1 = abs(math.cos(8 * th / 2)) ** 0.6                     # outer ring of 8 petals
            p2 = abs(math.sin(8 * th / 2)) ** 0.6                     # inner ring between them
            flare = 0.95 + 0.32 * v ** 1.6                            # the crown opens upwards
            relief = 0.05 * max(p1 * math.sin(math.pi * min(1, v / 0.92)), 0.6 * p2 * math.sin(math.pi * v))
            rr = r * (flare + relief)
            top = 0.82 + 0.18 * max(p1, 0.7 * p2)                     # petal tips stand above the notches
            V.append((math.cos(th) * rr, math.sin(th) * rr, zl + lily * v * top))
    V = np.array(V)
    F = [[iz * nt + it, iz * nt + (it + 1) % nt, (iz + 1) * nt + (it + 1) % nt, (iz + 1) * nt + it]
         for iz in range(nz) for it in range(nt)]
    k0 = len(V)                                                    # the inside of the crown, a little smaller
    Vin = V[-nt:].copy()
    Vin[:, :2] *= 0.9
    Vin[:, 2] -= 0.04
    Vb = Vin.copy()
    Vb[:, :2] *= 0.2
    Vb[:, 2] = zl + lily * 0.7
    V = np.vstack([V, Vin, Vb])
    top = nz * nt
    F += [[top + it, k0 + it, k0 + (it + 1) % nt, top + (it + 1) % nt] for it in range(nt)]
    F += [[k0 + it, k0 + nt + it, k0 + nt + (it + 1) % nt, k0 + (it + 1) % nt] for it in range(nt)]
    m.add((V, F, True), tint=0.6)
    m.add(geo.cylinder(r * 0.95, 0.12, 48), at=(0, 0, zl - 0.06), tint=0.5)
    return m


def ox(seed=0, L=2.3):
    """A cast ox for the sea's stand: stylised, standing, head out, about life size (estimate)."""
    R = rng('ox', seed)
    m = geo.Mesh()
    hb = L * 0.62
    m.add(geo.lathe([(0.0, -L * 0.42), (0.3, -L * 0.38), (0.42, -L * 0.15), (0.45, L * 0.1), (0.4, L * 0.3),
                     (0.3, L * 0.42), (0.0, L * 0.46)], 16, False, False), rx=-math.pi / 2, at=(0, 0, hb), tint=0.5)
    m.add(geo.lathe([(0, 0), (0.17, 0.05), (0.22, 0.25), (0.2, 0.45), (0.14, 0.6), (0, 0.62)], 12, False, False),
          rx=-1.1, at=(0, L * 0.4, hb + 0.25), tint=0.5)                                # neck and head
    for sx in (-1, 1):
        m.add(geo.tube([(sx * 0.12, L * 0.7, hb + 0.62), (sx * 0.28, L * 0.72, hb + 0.78), (sx * 0.36, L * 0.68, hb + 0.95)],
                       0.035, 6), tint=0.4)                                             # horns
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * 0.26, sy * L * 0.3
            m.add(geo.cylinder(0.1, hb - 0.15, 8, True, 0.07), at=(x, y, 0.08), tint=0.5)
            m.add(geo.chamfer_box(0.16, 0.2, 0.1, 0.03), at=(x, y + 0.03, 0.05), tint=0.45)
    return m


def sea(U, seed=0):
    """The sea of cast metal (1 Kgs 7:23-26): 10 cubits brim to brim, 5 high, a handbreadth thick, its brim like a
    lily cup, two rows of gourds under the brim, ten to a cubit, cast with it; on twelve oxen, three facing each way,
    haunches inward."""
    m = geo.Mesh()
    R = rng('sea', seed)
    D, H = U.m('sea.diameter'), U.m('sea.height')
    t = U.m('sea.thickness')
    ox_h = 2.3 * 0.62 + 0.45
    z0 = ox_h
    r = D / 2
    outer = [(r * 0.62, z0), (r * 0.8, z0 + H * 0.12), (r * 0.9, z0 + H * 0.4), (r * 0.93, z0 + H * 0.78),
             (r * 0.95, z0 + H * 0.92), (r * 0.985, z0 + H - 0.03)]
    inner = [(x - t, z + t) for x, z in outer[::-1]]
    inner[0] = (r - t * 0.8, z0 + H - 0.02)
    # the brim turned out like a cup, like a lily (7:26): 10 cubits across at the lip
    prof = outer + [(r, z0 + H), (r - t * 0.4, z0 + H + 0.005)] + inner + [(0, z0 + t)]
    m.add(geo.lathe(prof, 96, True, False), tint=0.55)
    m.add(geo.lathe([(0, z0 + t), (r * 0.6, z0 + t * 0.9)], 48, False, False), tint=0.2)    # floor seen inside
    # water surface (filled): kept as a separate part, tint 0
    per = int(U.meas['sea.gourds_per_cubit']['value'])
    n = int(round(math.pi * D / U.cubit * per))                     # ten to a cubit round the brim (~314)
    for row, zt in enumerate((0.82, 0.7)):
        zz = z0 + H * zt
        rr = np.interp(zz, [p[1] for p in outer], [p[0] for p in outer]) + 0.03
        for j in range(n):
            a = 2 * math.pi * (j + 0.5 * row) / n
            V, F, _ = geo.uv_sphere(0.035, 6, 4)
            m.add((V * [1, 1, 1.25], F, True), at=(math.cos(a) * rr, math.sin(a) * rr, zz), tint=0.6)
    # lily petals on the brim
    for j in range(48):
        a = 2 * math.pi * j / 48
        m.add(geo.chamfer_box(0.36, 0.05, 0.22, 0.02), at=(math.cos(a) * (r * 0.965), math.sin(a) * (r * 0.965), z0 + H - 0.12),
              rz=a + math.pi / 2, rx=0.0, tint=0.5)
    oxen = []
    for k, ang in enumerate((90, 0, 270, 180)):                    # north, east, south, west: faces outwards
        a = math.radians(ang)
        for j in (-1, 0, 1):
            b = a + j * 0.42
            x, y = math.cos(b) * r * 0.48, math.sin(b) * r * 0.48
            m.add(ox(k * 3 + j + 1).piece(), at=(x, y, 0), rz=b - math.pi / 2)
            oxen.append((x, y))
    return m, z0 + H


def stand(U, seed=0):
    """A laver stand (1 Kgs 7:27-38): 4 x 4 x 3 cubits, panels in frames, four chariot wheels of 1.5 cubits on
    axles, a round mouth, and on it a laver 4 cubits across."""
    m = geo.Mesh()
    L, W, H = U.m('stand.length'), U.m('stand.width'), U.m('stand.height')
    wh = U.m('stand.wheel')
    lift = wh * 0.45
    for sx in (-1, 1):
        for sy in (-1, 1):
            m.add(geo.chamfer_box(0.12, 0.12, H, 0.02), at=(sx * (L / 2 - 0.06), sy * (W / 2 - 0.06), lift + H / 2), tint=0.5)
    for z in (lift + 0.06, lift + H - 0.06, lift + H * 0.5):
        for sy in (-1, 1):
            m.add(geo.chamfer_box(L, 0.1, 0.1, 0.02), at=(0, sy * (W / 2 - 0.05), z), tint=0.5)
            m.add(geo.chamfer_box(0.1, W, 0.1, 0.02), at=(sy * (L / 2 - 0.05), 0, z), tint=0.5)
    for sy in (-1, 1):                                              # insets with relief (lions, oxen, cherubim)
        for k in (-1, 1):
            m.add(geo.chamfer_box(L / 2 - 0.15, 0.04, H / 2 - 0.15, 0.015), at=(k * L / 4, sy * (W / 2 - 0.03), lift + H * 0.27), tint=0.65)
            m.add(geo.chamfer_box(L / 2 - 0.15, 0.04, H / 2 - 0.15, 0.015), at=(k * L / 4, sy * (W / 2 - 0.03), lift + H * 0.73), tint=0.65)
            m.add(geo.chamfer_box(0.04, W / 2 - 0.15, H / 2 - 0.15, 0.015), at=(sy * (L / 2 - 0.03), k * W / 4, lift + H * 0.27), tint=0.65)
            m.add(geo.chamfer_box(0.04, W / 2 - 0.15, H / 2 - 0.15, 0.015), at=(sy * (L / 2 - 0.03), k * W / 4, lift + H * 0.73), tint=0.65)
    m.add(geo.chamfer_box(L, W, 0.08, 0.02), at=(0, 0, lift + H), tint=0.5)
    m.add(geo.cylinder(U.c(0.75), U.c(1.0), 24), at=(0, 0, lift + H), tint=0.5)          # the mouth, 1.5 across, a cubit up
    for sx in (-1, 1):
        for sy in (-1, 1):                                                                  # chariot wheels with spokes
            c = (sx * (L / 2 + 0.08), sy * (W / 2 - 0.4), wh / 2)
            rim = geo.lathe([(wh / 2 - 0.06, -0.04), (wh / 2, -0.04), (wh / 2, 0.04), (wh / 2 - 0.06, 0.04)], 24, False, False)
            m.add((rim[0][:, [2, 0, 1]], rim[1], True), at=c, tint=0.45)
            for k in range(6):
                a = math.pi * k / 6
                m.add(geo.chamfer_box(0.03, wh - 0.1, 0.03, 0.005), at=c, rx=a, tint=0.45)
            m.add(geo.cylinder(0.05, 0.16, 10), at=(c[0] - 0.08, c[1], c[2]), ry=math.pi / 2, tint=0.45)
        m.add(geo.cylinder(0.035, L + 0.2, 8), at=(-(L + 0.2) / 2, sx * (W / 2 - 0.4), wh / 2), ry=math.pi / 2, tint=0.4)
    r = U.m('laver.diameter') / 2
    zb = lift + H + U.c(1.0)
    m.add(geo.lathe([(r * 0.3, zb), (r * 0.7, zb + 0.15), (r * 0.95, zb + 0.45), (r, zb + 0.6), (r - 0.03, zb + 0.6),
                     (r * 0.9, zb + 0.45), (r * 0.3, zb + 0.05)], 48, False, False), tint=0.55)
    return m


def altar(U, seed=0):
    """The bronze altar, 20 x 20 x 10 cubits (2 Chr 4:1): a stepped body of earth and stone cased in bronze, with
    ledges (after Ezek 43:13-17, interpretation), horns at the corners and a ramp, not steps (Exod 20:26), on the
    south."""
    m = geo.Mesh()
    L, H = U.m('altar.length'), U.m('altar.height')
    levels = [(L, 0, H * 0.2), (L * 0.9, H * 0.2, H * 0.6), (L * 0.8, H * 0.6, H)]
    for w, z0, z1 in levels:
        m.add(geo.chamfer_box(w, w, z1 - z0, 0.05), at=(0, 0, (z0 + z1) / 2), tint=0.55)
        for k in range(1, 4):                                                               # cast panels / seams
            m.add(geo.chamfer_box(w + 0.03, w + 0.03, 0.05, 0.01), at=(0, 0, z0 + (z1 - z0) * k / 4), tint=0.4)
    w = L * 0.8
    for sx in (-1, 1):
        for sy in (-1, 1):
            m.add(geo.lathe([(0.35, 0), (0.33, 0.45), (0.18, 0.85), (0.0, 1.0)], 12, True, False),
                  at=(sx * (w / 2 - 0.4), sy * (w / 2 - 0.4), H), tint=0.6)
    hearth = geo.chamfer_box(w - 1.6, w - 1.6, 0.2, 0.05)
    m.add(hearth, at=(0, 0, H - 0.05), tint=0.2)
    return m, H


def ramp_altar(U):
    """The altar ramp on the south, rising to the top ledge: (V, F) earth and stone."""
    L, H = U.m('altar.length'), U.m('altar.height')
    from cc.build import ramp_mesh
    return ramp_mesh((0, -L / 2 - H * 3.0), (0, -L / 2 + 0.2), U.c(6), H * 0.98, spread=0.15)


def cherub(U, seed=0):
    """A cherub of the Shrine (1 Kgs 6:23-28): 10 cubits high, two wings of 5 cubits spread level, olive wood under
    gold. Stylised: a standing robed body, a face, the wings straight out at shoulder height, feathers in layers."""
    m = geo.Mesh()
    H = U.m('cherub.height')
    span = U.m('cherub.span')
    m.add(geo.lathe([(0.0, 0), (0.9, 0), (0.95, 0.2), (0.75, H * 0.35), (0.62, H * 0.55), (0.7, H * 0.66),
                     (0.55, H * 0.72), (0.2, H * 0.78), (0.0, H * 0.79)], 32, False, False), tint=0.6)
    m.add(geo.uv_sphere(0.62, 16, 10), at=(0, 0.05, H * 0.86), tint=0.6)
    m.add(geo.chamfer_box(0.3, 0.6, 0.5, 0.1), at=(0, 0.55, H * 0.85), tint=0.6)
    zw = H * 0.7
    for side in (-1, 1):
        for layer in range(4):
            ln = (span / 2 - 0.5) * 9 / 9.125 * (1 - layer * 0.12)   # body half-width 0.5 m + wing = 5 cubits each side
            h = 1.2 - layer * 0.18
            for k in range(9):
                x = side * (0.5 + ln * (k + 0.5) / 9)
                fl = h * (1 - 0.35 * (k / 9))
                m.add(geo.chamfer_box(ln / 9 * 1.25, 0.08, fl, 0.03),
                      at=(x, -0.05 - layer * 0.04, zw - fl / 2 + h * 0.3 + 0.12 * math.sin(k / 9 * 2.5)),
                      ry=side * 0.06 * layer, tint=0.55 + 0.05 * layer)
    return m


def lampstand(seed=0):
    """A gold lampstand of the Great Hall (1 Kgs 7:49: ten, five each side): a stem and a lamp bowl (estimate)."""
    m = geo.Mesh()
    m.add(geo.lathe([(0.25, 0), (0.22, 0.08), (0.05, 0.2), (0.04, 1.4), (0.08, 1.45), (0.04, 1.5), (0.04, 1.6),
                     (0.18, 1.7), (0.2, 1.75), (0.0, 1.72)], 16, True, False), tint=0.6)
    return m
