"""The film's other places and moments, each from its verse: the threshing floor David bought (2 Sam 24), the stores he
laid aside (1 Chr 22), the quarries in the hills (1 Kgs 5:29), the cedar floats on the sea (5:23), the casting in
the Jordan plain (7:46) and the dedication (8:1-11). Each function builds into the shot `s` and returns what the
shot needs to aim its camera."""
import math

import numpy as np

from cc import build as B, geo, mat, site, crew
from cc.util import rng, clamp, smooth


# --------------------------------------------------------------------------------------------- 2 Sam 24:18-25
def threshing_floor(s, M, at=(55.0, 0.0), T0=-3301.0, T1=-3300.0):
    """A threshing floor on the bare crest: a flattened circle of rock and packed earth with a kerb of field stones,
    sheaves and a threshing sledge, a yoke of oxen. On it David's altar of unhewn field stones (Exod 20:25) rises
    through the day, and the sledge and yokes go on it for wood (2 Sam 24:22)."""
    x0, y0 = at
    z0 = float(M.dem.height(x0, y0)) if hasattr(M, 'dem') else 0.0
    m_floor = mat.earth('threshing', base='#c4a77e', dark='#9c8059', light='#dcc59f')
    m_field = mat.rock('fieldstone', base='#c9bb9c', dark='#8f8066', light='#e0d5bb', scale=0.3)
    m_straw = mat.cloth('straw', base='#d8bb78', dark='#a88a4a', light='#ecd9a2')
    m_wood = mat.wood('sledge', base='#7a6248', dark='#4d3d2c', light='#9a7d5c', rough=0.9)
    floor = geo.Mesh()
    floor.add(geo.cylinder(7.0, 2.5, 64), at=(x0, y0, z0 - 2.4), tint=0.5)          # top 0.1 m proud, sunk into the slope
    floor.to_object('floor', m_floor)
    kerb = B.Batch('kerb', m_field)
    R = rng('kerb')
    for k in range(70):
        a = 2 * math.pi * k / 70 + R.uniform(-0.02, 0.02)
        V, F, _ = geo.chamfer_box(*R.uniform([0.45, 0.35, 0.25], [0.8, 0.55, 0.45]), 0.1)
        V = V + R.normal(0, 0.03, V.shape)
        kerb.add((V, F, False), at=(x0 + math.cos(a) * 7.3, y0 + math.sin(a) * 7.3, z0 + 0.05), rz=a, tint=R.uniform())
    s.track(kerb)
    straw = B.Batch('sheaves', m_straw)
    for k in range(26):
        Rk = rng('sheaf', k)
        a, r = Rk.uniform(0, 6.28), Rk.uniform(7.8, 11)
        straw.add(geo.cylinder(0.32, 1.1, 10, True, 0.18), at=(x0 + math.cos(a) * r, y0 + math.sin(a) * r, z0),
                  rx=Rk.uniform(-0.2, 0.2), tint=Rk.uniform(), death=T0 + 0.25 + Rk.uniform(0, 0.4))
    for k in range(300):                                                # chaff on the floor
        Rk = rng('chaff', k)
        a, r = Rk.uniform(0, 6.28), 6.5 * math.sqrt(Rk.uniform())
        straw.add(geo.chamfer_box(Rk.uniform(0.3, 0.9), 0.02, 0.02, 0.005), at=(x0 + math.cos(a) * r, y0 + math.sin(a) * r, z0 + 0.11),
                  rz=Rk.uniform(0, 3.14), tint=Rk.uniform())
    s.track(straw)
    # the altar: unhewn field stones, course by course through the day; then the sledge and yokes laid on it
    alt = B.Batch('altar_david', m_field)
    R = rng('altar')
    n = 0
    for course in range(5):
        w = 2.4 - course * 0.12
        for side in range(4):
            for j in range(4):
                t = -w / 2 + w * (j + 0.5) / 4
                ang = side * math.pi / 2
                px, py = math.cos(ang) * w / 2 - math.sin(ang) * t, math.sin(ang) * w / 2 + math.cos(ang) * t
                V, F, _ = geo.chamfer_box(*R.uniform([0.5, 0.45, 0.24], [0.75, 0.6, 0.32]), 0.09)
                V = V + R.normal(0, 0.035, V.shape)
                alt.add((V, F, False), at=(x0 + px, y0 + py, z0 + 0.12 + course * 0.27), rz=ang + R.normal(0, 0.15),
                        tint=R.uniform(), birth=T0 + 0.2 + 0.5 * (n / 80), arrive=(0, 0, 0.5), arr=0.01)
                n += 1
        alt.add(geo.chamfer_box(w - 0.4, w - 0.4, 0.27, 0.08), at=(x0, y0, z0 + 0.12 + course * 0.27), tint=0.3,
                birth=T0 + 0.2 + 0.5 * ((course + 1) * 16 / 80))
    s.track(alt)
    wood = B.Batch('sledge', m_wood)
    sled = geo.Mesh()
    for k in range(5):
        sled.add(geo.chamfer_box(1.9, 0.22, 0.08, 0.02), at=(0, -0.5 + k * 0.25, 0.1), tint=rng('sl', k).uniform())
    for sy in (-1, 1):
        sled.add(geo.chamfer_box(2.1, 0.12, 0.14, 0.04), at=(0, sy * 0.55, 0.05), tint=0.3)
    wood.add(sled.piece(), at=(x0 - 4.0, y0 + 2.0, z0 + 0.1), rz=0.4, death=T0 + 0.72)
    wood.add(sled.piece(), at=(x0, y0, z0 + 1.6), rz=0.9, birth=T0 + 0.72, arrive=(0, 0, 0.6), arr=0.01)
    s.track(wood)
    oxen = B.Batch('oxen_floor', mat.cloth('oxhide', base='#7b5a3e', dark='#4a3222', light='#a07a55'))
    import parts
    for k, (dx, dy, rz) in enumerate(((-3.5, 3.5, 0.6), (-2.4, 4.3, 0.7))):
        oxen.add(parts.ox(20 + k, L=2.1).piece(), at=(x0 + dx, y0 + dy, z0 + 0.1), rz=rz, death=T0 + 0.6)
    s.track(oxen)
    fire = B.Batch('fire', mat.emit('flame', '#ff9a3a', 7.0))
    for k in range(16):                                  # tongues of flame, leaning with the wind
        Rk = rng('fl', k)
        hgt = 0.35 * Rk.uniform(0.5, 1.4)
        V, F, _ = geo.lathe([(0, 0), (0.12, 0.08), (0.08, hgt * 0.5), (0.0, hgt)], 7)
        fire.add((V, F, True), at=(x0 + Rk.normal(0, 0.3), y0 + Rk.normal(0, 0.3), z0 + 1.62), rx=Rk.normal(0.15, 0.1),
                 rz=Rk.uniform(0, 6.28), birth=T0 + 0.78 + k * 0.004)
    s.track(fire)
    # David, the elders and Araunah's people round the altar (2 Sam 24:20-25)
    spots = []
    Rp = rng('floor_people')
    for k in range(14):
        a = math.radians(150 + k * 16 + Rp.normal(0, 4))
        r = Rp.uniform(4.2, 6.2)
        spots.append(dict(at=(x0 + math.cos(a) * r, y0 + math.sin(a) * r, z0 + 0.1), rz=a + math.pi / 2, turn=0.3,
                          poses=('stand', 'bow', 'kneel', 'stand'), T=(T0 + 0.15, T1), p=0.9))
    s.track(crew.Crew('floor_people', spots, crew.crew_material('floor_people'), dwell_s=1.6, seed='fp'))
    return (x0, y0, z0)


# --------------------------------------------------------------------------------------------- 1 Chr 22:2-5
def stores(s, M, center=(40.0, -10.0), T0=-2950, T1=-1650):
    """What David laid aside: dressed stone, cedar logs 'without number', copper in quantity (as oxhide ingots, the
    form copper travelled in), stacked on the crest over the last years of his reign."""
    cx, cy = center
    z0 = float(M.dem.height(cx, cy))
    m_stone = mat.stone('stored', base='#dccaa6', dark='#b19670', light='#eee2c8')
    m_cedar = mat.wood('stored_cedar')
    m_copper = mat.metal('ingot', base='#b06a3e', rough=0.5, var=0.35, patina='#4f6b52')
    piles = B.Batch('david_stone', m_stone)
    for k, (dx, dy) in enumerate(((-14, -6), (-14, 6), (0, -12), (12, 8), (16, -6), (2, 14))):
        B.stockpile(piles, (cx + dx, cy + dy), (9, 5), 90, stone=(1.55, 0.75, 0.55), birth=T0 + (T1 - T0) * k / 7,
                    seed=f'dav{k}')
    # births of the piles' own stones are the pile's birth; spread them so a pile grows layer by layer
    nb = len(piles.birth)
    for i in range(nb):
        piles.birth[i] = piles.birth[i] + (i % 90) / 90 * (T1 - T0) / 7
        piles.arr[i] = (T1 - T0) / 400
        piles.off[i] = (0, 0, 0.8)
    piles._cache = None
    s.track(piles)
    logs = B.Batch('david_cedar', m_cedar)
    for k in range(90):
        Rl = rng('dlog', k)
        row, lay = k % 10, k // 10
        logs.add(geo.cylinder(Rl.uniform(0.26, 0.36), Rl.uniform(9, 14), 10), at=(cx - 6, cy - 26 + row * 0.72 + lay * 0.36, 0.33 + z0 + lay * 0.6),
                 ry=math.pi / 2, rz=Rl.normal(0, 0.03), tint=Rl.uniform(), birth=T0 + (T1 - T0) * (k / 95), arrive=(0, 0, 1), arr=(T1 - T0) / 300)
    s.track(logs)
    cu = B.Batch('david_copper', m_copper)
    ingot = geo.Mesh()
    pts = [(-0.3, -0.2), (0, -0.16), (0.3, -0.2), (0.27, 0), (0.3, 0.2), (0, 0.16), (-0.3, 0.2), (-0.27, 0)]
    ingot.add(geo.prism(pts, 0, 0.045))
    for k in range(220):
        lay, i = k // 20, k % 20
        cu.add(ingot.piece(), at=(cx + 6 + (i % 4) * 0.7, cy - 22 + (i // 4) * 0.5, z0 + 0.02 + lay * 0.05), rz=0.0 + (lay % 2) * 0.05,
               tint=rng('ing', k).uniform(), birth=T0 + (T1 - T0) * k / 230)
    s.track(cu)
    spots = [dict(at=(cx + Rw.uniform(-16, 16), cy + Rw.uniform(-20, 14), z0), poses=('carry_shoulder', 'carry_head', 'dress', 'stand', 'walk'), p=0.7)
             for Rw in [rng('stw', k) for k in range(18)]]
    s.track(crew.Crew('store_crew', spots, crew.crew_material('store_crew'), dwell_s=1.0, seed='stc'))
    # porters bringing the stores in from the road and going back for more (screen time: they walk, feet planted)
    def on_ground(pts, step=1.5):                       # the path laid on the hill, a point every `step` metres
        out = []
        for (xa, ya), (xb, yb) in zip(pts[:-1], pts[1:]):
            n = max(1, int(math.hypot(xb - xa, yb - ya) / step))
            out += [(xa + (xb - xa) * i / n, ya + (yb - ya) * i / n) for i in range(n)]
        out.append(pts[-1])
        return [(x, y, float(M.dem.height(x, y))) for x, y in out]
    road = (cx - 40, cy - 30)
    routes = [dict(path=on_ground([road, (cx - 22, cy - 16), (cx + dx * 0.8, cy + dy * 0.8)]), n=3, gait='carry',
                   gait_back='walk', speed=1.3, T=(T0, T1), loop='pingpong', side=1.4)
              for dx, dy in ((-14, -6), (0, -12), (16, -6), (12, 8))]
    routes.append(dict(path=on_ground([road, (cx - 20, cy - 24), (cx + 7, cy - 21)]), n=4, gait='carry', gait_back='walk',
                       speed=1.2, T=(T0, T1), loop='pingpong', side=1.0))
    s.track(crew.Walkers('store_porters', routes, crew.crew_material('store_porters'), seed='stp'))
    return (cx, cy, z0)


# --------------------------------------------------------------------------------------------- 1 Kgs 5:29, 6:7
def quarry(s, T0, T1):
    """A limestone quarry on a hillside: the bed is cut in layers, each block freed by channels cut round it and split
    at its base, then dragged out to the yard already dressed (6:7). Every layer takes one row less at the front, so
    the pit steps down towards the face. Blocks leave the bed in order, top layer first (each has a 'death' day) and
    appear in the yard as they leave (born that day)."""
    m_face = mat.stone('quarry_face', base='#ddd0b3', dark='#b5a07c', light='#eee5d0', pit=0.5)
    m_block = mat.stone('quarry_block', base='#e3d4b4', dark='#bba684', light='#f2e9d4')
    bw, bd, bh = 1.6, 0.8, 0.6                          # block: about 3 x 1.5 x 1.1 cubits
    nx, ny, nz = 12, 10, 7
    W, D, base_z = nx * bw, ny * bd, -nz * bh
    pit = (-W / 2, -D / 2, W / 2, D / 2)
    dem = site.Dem.procedural(1200, 6, 21, 25)

    def shape(X, Y, Z):
        Z = Z + np.clip((Y + 10) / 60, 0, 1) * 14       # the hill rises behind the face
        dx = np.maximum(np.maximum(pit[0] - X, X - pit[2]), 0)
        dy = np.maximum(np.maximum(pit[1] - Y, Y - pit[3]), 0)
        w = np.clip(1 - np.hypot(dx, dy) / 40.0, 0, 1)
        w = w * w * (3 - 2 * w)
        return Z * (1 - w)
    dem.sculpt(shape)
    st = 1.5
    V, F = dem._mesh(-90, -90, 90, 90, st, hole=pit)
    g = geo.Mesh()
    g.add((V, F, True))
    g.to_object('quarry_near', mat.terrain('quarry_ground', scale=0.5))
    dem.object('quarry_far', mat.terrain('quarry_far', scale=4.0), extent=1200, step=8, hole=(-88, -88, 88, 88))
    # the rock round and under the pit (its outer faces are under the ground)
    walls = geo.Mesh()
    for (cx, cy, sx, sy) in ((0, D / 2 + 3.2, W + 10, 4), (-W / 2 - 3.6, 0, 4, D + 10), (W / 2 + 3.6, 0, 4, D + 10), (0, -D / 2 - 2.6, W + 10, 4)):
        walls.add(geo.chamfer_box(sx, sy, -base_z + 1.5, 0.05), at=(cx, cy, (base_z - 1.5) / 2), tint=0.5)
    walls.add(geo.box(W + 8, D + 8, 2.0), at=(0, 0, base_z - 1.0), tint=0.4)
    walls.to_object('quarry_rock', m_face)
    face = B.Batch('quarry_bed', m_face)
    yard = B.Batch('quarry_yard', m_block)
    cut = []
    R = rng('quarry')
    for k in range(nz):                                 # top layer first; front rows of deeper layers stay as steps
        z = -(k + 0.5) * bh
        for j in range(ny):
            for i in range(nx):
                x = (i - (nx - 1) / 2) * bw
                y = -D / 2 + (j + 0.5) * bd
                if j < k:
                    face.add(geo.chamfer_box(bw - 0.02, bd - 0.02, bh - 0.01, 0.01), at=(x, y, z), tint=R.uniform())
                else:
                    cut.append((x, y, z))
        for i in range(-1, nx + 1):                     # the faces round the pit: the bed's own joints and cuts
            for j in (-1, ny) if 0 <= i < nx else range(-1, ny + 1):
                if j == -1 and 0 <= i < nx:
                    continue
                x = (i - (nx - 1) / 2) * bw
                y = -D / 2 + (j + 0.5) * bd
                face.add(geo.chamfer_box(bw - 0.02, bd - 0.02, bh - 0.01, 0.015), at=(x, y, z), tint=R.uniform())
    times = B.schedule(len(cut), T0 + (T1 - T0) * 0.03, T1 - (T1 - T0) * 0.02, jitter=0.6, seed='q')
    for n, ((x, y, z), t) in enumerate(zip(cut, times)):
        face.add(geo.chamfer_box(bw - 0.05, bd - 0.05, bh - 0.02, 0.012), at=(x, y, z), tint=R.uniform(), death=float(t))
    for n, t in enumerate(times):
        lay, i = n // 30, n % 30
        stack = lay % 4
        row = lay // 4
        yard.add(geo.chamfer_box(bw - 0.05, bd - 0.05, bh - 0.05, 0.02),
                 at=(-W / 2 + 1 + (i % 10) * 1.75, -D / 2 - 6 - (i // 10) * 0.95 - row * 3.4, 0.3 + stack * 0.62),
                 tint=R.uniform(), birth=float(t) + (T1 - T0) * 0.01, arrive=(0, 0, 0.6), arr=(T1 - T0) * 0.01,
                 death=float(t) + (T1 - T0) * 0.3)       # hauled away to the city
    s.track(face, yard)
    per_layer = [float(times[min(len(times) - 1, sum((ny - kk) * nx for kk in range(k + 1)) - 1)]) for k in range(nz)]

    def bed(T):
        done = sum(1 for t in per_layer if T >= t)
        return -done * bh
    spots = []
    Rc = rng('qcrew')
    for k in range(30):                                 # on the bed, going down with it
        x, y = Rc.uniform(-W / 2 + 1, W / 2 - 1), Rc.uniform(D / 2 - 3 * bd, D / 2 - 0.4)
        spots.append(dict(at=(lambda T, x=x, y=y: (x, y, bed(T))), poses=('dress', 'kneel', 'lever', 'lift'), p=0.85, spread=0.3))
    for k in range(14):                                 # in the yard
        spots.append(dict(at=(Rc.uniform(-W / 2, W / 2 - 2), Rc.uniform(-D / 2 - 14, -D / 2 - 4), 0.0),
                          poses=('carry_shoulder', 'push', 'stand', 'haul', 'dress'), p=0.7))
    s.track(crew.Crew('quarry_crew', spots, crew.crew_material('qcrew'), dwell_s=1.1, seed='qc'))
    # porters between the pit's lip and the yard, and a gang dragging blocks off towards the city road
    routes = [dict(path=[(x, D / 2 - 1.0, 0.0), (x * 0.6, -D / 2 - 4, 0.0), (x * 0.5 - 4, -D / 2 - 16, 0.0)], n=3,
                   gait='carry', gait_back='walk', speed=1.2, T=(T0, T1), loop='pingpong', side=1.2)
              for x in (-W / 3, 0.0, W / 3)]
    routes.append(dict(path=[(-W / 2 + 1, -D / 2 - 18, 0.0), (-W / 2 - 30, -D / 2 - 30, 0.0)], n=6, gait='haul',
                       gait_back='walk', speed=0.8, T=(T0, T1), loop='pingpong', spacing=1.1))
    s.track(crew.Walkers('quarry_porters', routes, crew.crew_material('qporters'), seed='qp'))
    return (0.0, 0.0, base_z), face


# --------------------------------------------------------------------------------------------- 1 Kgs 5:23
def cedar_sea(s, T0, T1):
    """Cedar logs lashed into floats and brought down the coast to Joppa (1 Kgs 5:23, 2 Chr 2:15): the sea, a
    headland, rafts of logs towed by oared boats, late afternoon light from the west over the water."""
    sea_m = mat.water('sea', '#3b5a63')
    m_cedar = mat.wood('raft_cedar', base='#94694a', dark='#5e412c', light='#b88d66')
    m_hull = mat.wood('hull', base='#5e4a36', dark='#3a2c1f', light='#7a6248', rough=0.8)
    m_land = mat.terrain('coast', soil='#b39a74', rock_c='#d1c4a6', grass='#a99a6a', green='#7a7a4e')
    g = geo.Mesh()
    g.add(geo.grid(80, 80, 40000, 40000))
    g.to_object('sea', sea_m)
    dem = site.Dem.procedural(16000, 40, 31, 120)
    dem.sculpt(lambda X, Y, Z: np.where(X > 600, Z + 40 + (X - 600) * 0.05, -30 + (X - 600) * 0.02))
    dem.object('coast', m_land, extent=16000, step=40)
    rafts = []
    R = rng('rafts')
    for k in range(4):
        rafts.append(dict(y0=-900 - k * 160 + R.uniform(-30, 30), x=-300 + k * 90 + R.uniform(-20, 20), speed=R.uniform(700, 900),
                          n=int(R.integers(9, 14))))

    def raft_mesh(T, part):
        m = geo.Mesh()
        for k, r in enumerate(rafts):
            y = r['y0'] + (T - T0) * r['speed']
            x = r['x']
            if part == 'logs':
                for j in range(r['n']):
                    Rr = rng('rl', k, j)
                    m.add(geo.cylinder(0.35 * Rr.uniform(0.85, 1.1), 14 * Rr.uniform(0.9, 1.05), 10), at=(x + (j - r['n'] / 2) * 0.7, y - 7, 0.05),
                          rx=-math.pi / 2, tint=Rr.uniform())
                for j in range(r['n']):                       # a second raft behind the first
                    Rr = rng('rl2', k, j)
                    m.add(geo.cylinder(0.35 * Rr.uniform(0.85, 1.1), 14, 10), at=(x + (j - r['n'] / 2) * 0.7, y - 24, 0.05),
                          rx=-math.pi / 2, tint=Rr.uniform())
            else:
                bx, by = x + 2, y + 30
                hull = geo.lathe([(0.0, -0.5), (1.1, -0.3), (1.4, 0.3), (1.3, 0.6)], 12, False, False)
                V = hull[0] * [1.0, 5.0, 1.0]
                m.add((V, hull[1], True), at=(bx, by, 0.2), tint=0.5)
                for side in (-1, 1):
                    for o in range(5):
                        m.add(geo.cylinder(0.05, 4.5, 6), at=(bx + side * 1.2, by - 3 + o * 1.5, 0.6),
                              ry=side * 1.2, rx=0.25 * math.sin((T - T0) * 2000 + o + k), tint=0.4)
                for t in range(2):                            # tow lines
                    m.add(geo.tube([(bx + (t - 0.5) * 1.5, by - 6, 0.7), (x + (t - 0.5) * 3, y + 0.2, 0.5)], 0.03, 4), tint=0.6)
        return m
    s.track(B.Dynamic('raft_logs', lambda T: raft_mesh(T, 'logs'), m_cedar))
    s.track(B.Dynamic('boats', lambda T: raft_mesh(T, 'boats'), m_hull))
    return rafts


# --------------------------------------------------------------------------------------------- 1 Kgs 7:13-14, 7:46
def casting(s, T0, T1):
    """Night in the Jordan plain: clay ground, the mould of a pillar laid in a pit 'in the thick of the earth', a row
    of furnaces with bellows-men, crucibles carried to the pour; the bronze runs, glows and darkens."""
    m_clay = mat.earth('clay', base='#8d6b4c', dark='#5c4330', light='#a8876a')
    m_mould = mat.earth('mould', base='#a77d58', dark='#6e5038', light='#c09878')
    dem = site.Dem.procedural(8000, 20, 41, 18)
    dem.object('plain', mat.terrain('plain', soil='#8f7458', grass='#87744f', green='#5d6440', rock_c='#9d8a70'), extent=8000, step=20)
    g = geo.Mesh()
    g.add(geo.box(40, 26, 0.5), at=(0, 0, -0.2))
    g.to_object('yard', m_clay)
    mould = geo.Mesh()
    L = 18 * 0.525
    mould.add(geo.chamfer_box(L + 2.0, 3.4, 1.0, 0.25), at=(0, 0, 0.3), tint=0.5)     # the mould, half sunk, long axis x
    for k in range(9):
        mould.add(geo.chamfer_box(0.4, 3.6, 1.1, 0.1), at=(-L / 2 + k * L / 8, 0, 0.35), tint=0.3)  # bands
    mould.to_object('mould', m_mould)
    furn = geo.Mesh()
    for k in range(5):
        furn.add(geo.lathe([(1.0, 0), (1.05, 0.8), (0.8, 1.6), (0.45, 1.9), (0.4, 1.8), (0.7, 1.5), (0.85, 0.5)], 20, False, False),
                 at=(-8 + k * 4, 6.5, 0), tint=0.4)
    furn.to_object('furnaces', m_clay)
    glow = mat.glow_metal('bronze_glow', strength=26.0)
    xs = [-8 + k * 4 for k in range(5)]

    def molten(T):
        m = geo.Mesh()
        u = clamp((T - T0) / (T1 - T0))
        for k, x in enumerate(xs):                       # the furnace mouths, pulsing with the bellows
            pulse = 0.75 + 0.25 * math.sin((T - T0) * 900 + k * 1.7)
            m.add(geo.cylinder(0.42, 0.05, 16), at=(x, 6.5, 1.75), tint=pulse)
        fill = smooth(clamp((u - 0.25) / 0.45))           # the pour runs along the mould
        if fill > 0:
            m.add(geo.chamfer_box(L * fill, 0.9, 0.12, 0.05), at=(-L / 2 + L * fill / 2, 0, 0.82),
                  tint=float(max(0.0, 1.0 - clamp((u - 0.7) / 0.3) * 0.6)))
        if 0.2 < u < 0.75:                                # the stream from the crucible
            m.add(geo.cylinder(0.12, 1.4, 10), at=(-L / 2 - 0.6, 0, 0.8), tint=1.0)
        return m
    s.track(B.Dynamic('molten', molten, glow))
    import bpy
    for k, x in enumerate(xs):
        ld = bpy.data.lights.new(f'furn{k}', 'POINT')
        ld.energy = 1600
        ld.color = (1.0, 0.55, 0.22)
        ld.shadow_soft_size = 0.6
        o = bpy.data.objects.new(f'furn{k}', ld)
        o.location = (x, 6.5, 2.6)
        s.scene.collection.objects.link(o)
    pl = bpy.data.lights.new('pour', 'POINT')
    pl.energy = 2600
    pl.color = (1.0, 0.6, 0.25)
    po = bpy.data.objects.new('pour', pl)
    po.location = (0, 0, 2.5)
    s.scene.collection.objects.link(po)

    def light_pour(s_, f, T):
        u = clamp((T - T0) / (T1 - T0))
        pl.energy = 400 + 3200 * smooth(clamp((u - 0.2) / 0.2)) * (1 - 0.5 * clamp((u - 0.75) / 0.25))
    s.every_frame(light_pour)
    spots = []
    for k, x in enumerate(xs):
        spots.append(dict(at=(x + 1.6, 6.8, 0.0), rz=math.pi / 2, poses=('lever', 'push'), p=0.95, turn=0.2))
    for k in range(10):
        spots.append(dict(at=(-6 + k * 1.4, -2.4, 0.0), rz=0.0, poses=('stand', 'point', 'lift', 'kneel'), p=0.8))
    s.track(crew.Crew('casters', spots, crew.crew_material('ccrew'), dwell_s=1.2, seed='cast'))
    return L


# --------------------------------------------------------------------------------------------- 1 Kgs 8:1-11
def dedication(s, M, T0, T1):
    """The court full: elders and priests, the people standing, smoke from the altar going up, and the cloud filling
    the House (8:10). The crowd breathes (Crew live); the cloud is a volume that thickens through the shot."""
    c = M.U.c
    x0, y0, x1, y1 = M.P['court']
    spots = []
    R = rng('crowd')
    for k in range(int(420)):
        x = R.uniform(c(72), x1 - c(4))
        y = R.uniform(y0 + c(4), y1 - c(4))
        ax, ay = M.P['altar'][0], 0
        if abs(x - ax) < c(14) and abs(y - ay) < c(14):
            continue
        if math.hypot(x - M.P['sea'][0], y - M.P['sea'][1]) < c(9):
            continue
        rz = math.atan2(-(0 - y), -(c(30) - x)) * 0 + math.pi / 2 + R.normal(0, 0.15)   # facing west, to the House
        spots.append(dict(at=(x, y, 0.0), rz=rz, poses=(('stand', 'stand', 'bow')[int(R.integers(3))],)))
    s.track(crew.Crew('crowd', spots, crew.crew_material('people'), live=True, seed='crowd'))
    # smoke from the altar and the cloud that fills the House (8:10): soft puffs (mat.mist_blob), not volumes
    smoke_m = mat.mist_blob('altar_smoke', '#c9c1b4', amount=0.45, glow=1.0)
    sm = geo.Mesh()
    ax, ah = M.P['altar'][0], M.U.m('altar.height')
    for k in range(9):
        Rk = rng('smoke', k)
        r = 1.6 + k * 0.9
        V, F, _ = geo.uv_sphere(r, 20, 12)
        sm.add((V, F, True), at=(ax + Rk.normal(0, 0.6) - k * 0.8, Rk.normal(0, 0.6), ah + 1.5 + k * 2.6 + r * 0.3))
    sm.to_object('smoke', smoke_m)
    cloud_m = mat.mist_blob('cloud', '#f4efe4', amount=0.0, glow=2.5, power=3.0)
    cm = geo.Mesh()
    zf = M.P['zf']
    for k in range(26):
        Rk = rng('cloud', k)
        r = Rk.uniform(3.5, 8.0)
        x = Rk.uniform(c(-14), c(70))
        y = Rk.normal(0, c(7))
        z = zf + Rk.uniform(c(8), c(38))
        V, F, _ = geo.uv_sphere(r, 20, 12)
        cm.add((V, F, True), at=(x, y, z))
    co = cm.to_object('cloud', cloud_m)
    dens = cloud_m.node_tree.nodes['amount'].outputs[0]

    def thicken(s_, f, T):
        u = clamp((T - T0) / (T1 - T0))
        dens.default_value = 0.85 * smooth(clamp((u - 0.12) / 0.7))
    s.every_frame(thicken)
    import bpy
    for k in range(10):                                 # lamps and fires in the court at dusk
        ld = bpy.data.lights.new(f'lamp{k}', 'POINT')
        ld.energy = 220
        ld.color = (1.0, 0.62, 0.3)
        o = bpy.data.objects.new(f'lamp{k}', ld)
        o.location = (c(60 + 9 * (k % 5)), (-1 if k < 5 else 1) * c(26), 2.2)
        s.scene.collection.objects.link(o)
    fl = bpy.data.lights.new('altar_fire', 'POINT')
    fl.energy = 9000
    fl.color = (1.0, 0.55, 0.2)
    fl.shadow_soft_size = 3
    fo = bpy.data.objects.new('altar_fire', fl)
    fo.location = (M.P['altar'][0], 0, M.U.m('altar.height') + 1.5)
    s.scene.collection.objects.link(fo)
    return co
