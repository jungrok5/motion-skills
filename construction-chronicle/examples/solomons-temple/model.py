"""The First Temple on Mount Moriah, as a function of story time T (days from 2 Ziv, Solomon's 4th year).

Every size comes from research/measurements.json through U (cubits -> metres) and every date from
research/timeline.json; the comments name the verse. Axes: x east, y north, z up, metres; z = 0 is the court
level at the bedrock summit (744 m). The House faces east; its Shrine stands over the summit rock (interpretation:
Ritmeyer, W-FS).

    build(s, what=...)  -> Model with .update(T), .P (named points for cameras), .audit() (measured sizes)
"""
import math
import os

import numpy as np

from cc import build as B, geo, mat, site, crew
from cc.units import Units
from cc.util import load_json, rng, clamp, smooth

import parts

ROOT = os.path.dirname(os.path.abspath(__file__))


def phases():
    tl = load_json(os.path.join(ROOT, 'research', 'timeline.json'))
    return {p['name']: tuple(p['T']) for p in tl['phases']}


class Model:
    def __init__(self):
        self.things = []
        self.P = {}
        self.extra = []

    def add(self, *t):
        self.things.extend(t)
        return t[0]

    def update(self, T):
        for t in self.things:
            t.update(T)
        for fn in self.extra:
            fn(T)


def sculpt_ground(dem, U, court):
    """The ground of the period from today's DEM (references/RESEARCH.md "The ground of the period"):
    1. the Herodian platform (about 300 x 480 m, levelled with fills and vaults centuries later) is cut out and the
       ground under it filled in from the slopes around it (iterative averaging);
    2. the summit rock is put back as a low crest at the datum (the Foundation Stone, W-FS);
    3. Solomon's court is levelled: cut into the crest, built up with fill behind retaining walls where the ground
       falls to the east and south."""
    def fn(X, Y, Z):
        mask = (X > -175) & (X < 155) & (Y > -315) & (Y < 195)
        Zi = Z.copy()
        Zi[mask] = np.nan
        known = ~mask
        Zf = np.where(mask, np.nanmean(Z[known]), Z)
        for _ in range(400):
            avg = (np.roll(Zf, 1, 0) + np.roll(Zf, -1, 0) + np.roll(Zf, 1, 1) + np.roll(Zf, -1, 1)) / 4
            Zf = np.where(mask, avg, Z)
        r2 = X ** 2 + (Y * 0.7) ** 2
        lift = -Zf[np.argmin(np.abs(Y[:, 0]))][np.argmin(np.abs(X[0]))]
        Zf = Zf + max(lift, 0) * np.exp(-r2 / (2 * 110 ** 2))
        Zf = Zf + 1.5 * site.fbm(X, Y, 3, 4, 60) * mask
        x0, y0, x1, y1 = court
        dx = np.maximum(np.maximum(x0 - X, X - x1), 0)
        dy = np.maximum(np.maximum(y0 - Y, Y - y1), 0)
        d = np.hypot(dx, dy)
        w = np.clip(1 - d / 14.0, 0, 1)
        w = w * w * (3 - 2 * w)
        Zf = Zf * (1 - w) + (-0.05) * w
        return Zf
    dem.sculpt(fn)


def build(s, what=('site', 'house', 'court', 'bronzes', 'works', 'city', 'crew'), lod=1.0):
    U = Units.from_measurements(ROOT)
    c = U.c
    ph = phases()
    M = Model()
    R = rng('temple')

    # ---------------------------------------------------------------- materials
    m_stone = mat.stone('meleke', base='#dccaa6', dark='#b19670', light='#eee2c8')
    m_great = mat.stone('great', base='#d2bd96', dark='#a3875f', light='#e6d8ba', pit=0.6)
    m_rock = mat.rock('bedrock')
    m_ground = mat.terrain('ground')
    m_cedar = mat.wood('cedar')
    m_timber = mat.wood('timber', base='#a8946f', dark='#7d6d52', light='#c2b08c', rough=0.85)
    m_cypress = mat.wood('cypress', base='#b08a5a', dark='#7d5f3c', light='#c9a774')
    m_bronze = mat.metal('bronze', base='#c48d52', rough=0.34)
    m_gold = mat.metal('gold', base='#e9c77a', rough=0.28, var=0.08, patina='#a07a3a')
    m_plaster = mat.plaster('roof', base='#d9ccb2')
    m_earth = mat.earth('fill')
    m_house = mat.plaster('mudplaster', base='#c8b089')
    m_olive_t = mat.wood('olivewood', base='#6d5b45', dark='#463a2c', light='#8d7a5f', rough=0.9, grain=6)
    m_leaf = mat.cloth('olive', base='#7d8462', dark='#4e5640', light='#a3a888')
    m_rope = mat.rope()
    m_crew = crew.crew_material()

    # ---------------------------------------------------------------- the plan, in cubits (x east, y north)
    zf = U.m('podium.height')                       # House floor on its socle
    X0, X1 = -10, 50                                # inner faces: rear (west) wall and front wall of the House
    XD = 10                                         # the cedar partition between Shrine and Great Hall (6:16)
    HW = 10                                         # half the inner width (20)
    t1, t2, t3 = U.meas['wall.main']['value'], U.meas['wall.main']['value'] - 1, U.meas['wall.main']['value'] - 2
    S1, S2, S3 = (U.meas[k]['value'] for k in ('side.width1', 'side.width2', 'side.width3'))
    ST = U.meas['side.storey']['value']
    WS = U.meas['wall.side']['value']
    OUT = HW + t1 + S1                              # inner face of the side chambers' outer wall (21)
    HH = U.meas['house.height']['value']
    PD = U.meas['ulam.depth']['value']
    PH = U.meas['ulam.height']['value']
    XF = X1 + t1                                    # outer face of the front wall (56)
    XP = XF + PD                                    # front of the porch (66)
    court = (c(-40), c(-62), c(150), c(62))
    M.P.update(dict(zf=zf, front=(c(XP), 0, zf), rock=(0, 0, 0), altar=(c(108), 0, 0), sea=(c(64), c(-40), 0),
                    court=court, roof=c(HH) + zf, U=U))

    def T_of_height(z, t0, t1_, zmax):
        return t0 + (t1_ - t0) * clamp((z - zf) / zmax)

    wall_t0, wall_t1 = ph['walls']

    def wall_top(T):
        if T <= wall_t0:
            return zf
        return zf + c(HH) * clamp((T - wall_t0) / (wall_t1 - wall_t0))
    M.P['wall_top'] = wall_top

    # ---------------------------------------------------------------- the ground
    if 'site' in what:
        try:
            dem = site.Dem.load(ROOT, datum=U.m('site.rock'))
            M.dem_source = 'dem'
        except FileNotFoundError:
            dem = site.Dem.procedural(6000, 10, 3, 50)
            M.dem_source = 'procedural (run scripts/fetch_site.py)'
        sculpt_ground(dem, U, court)
        M.dem = dem
        near = (-260, -300, 340, 260)
        dem.object('terrain', m_ground, extent=5800, step=12 / lod, hole=near)
        dem.far_object('terrain_far', mat.terrain('ground_far', scale=8.0), inner=5800, drop=1.0)
        def detail(X, Y, Z):
            return 0.25 * site.fbm(X, Y, 11, 4, 9) + 0.08 * site.fbm(X, Y, 12, 3, 1.6)
        dem.patch('terrain_near', m_ground, near, step=1.6 / lod, detail=detail)
        # bedrock outcrops on the crest and slopes (the summit is bare limestone)
        rocks = B.Batch('outcrops', m_rock)
        pts = site.scatter(dem, int(260 * lod), (-250, -280, 330, 250), 'rocks',
                           ok=lambda x, y, z, sl: not (court[0] - 6 < x < court[2] + 6 and court[1] - 6 < y < court[3] + 6) and sl > 0.08,
                           min_gap=5)
        for i, (x, y, z) in enumerate(pts):
            Rr = rng('rock', i)
            sx, sy = Rr.uniform(1.5, 5, 2)
            V, F, _ = geo.chamfer_box(sx, sy, Rr.uniform(0.5, 1.4), 0.25)
            V = V + Rr.normal(0, 0.12, V.shape)
            rocks.add((V, F, False), at=(x, y, z - 0.2), rz=Rr.uniform(0, 3.14), tint=Rr.uniform())
        M.add(rocks)
        # olive trees on the slopes (Mount of Olives to the east, terraces round the valleys)
        trunk_var, leaf_var = [], []
        for v in range(6):
            tm, cm = site.olive_tree(v, height=rng('oh', v).uniform(4.5, 6.5))
            trunk_var.append(tm.to_object(f'olive_trunk_{v}', m_olive_t))
            leaf_var.append(cm.to_object(f'olive_leaf_{v}', m_leaf))
        tp = site.scatter(dem, int(2600 * lod), (-2800, -2800, 2800, 2800), 'olives',
                          ok=lambda x, y, z, sl: sl < 0.45 and math.hypot(x - 40, y + 50) > 260 and
                          (x > 250 or y < -750 or x < -500 or y > 650), min_gap=9)
        for v in range(6):
            sel = tp[v::6]
            rz = rng('orz', v).uniform(0, 6.28, len(sel))
            sc = rng('osc', v).uniform(0.8, 1.2, len(sel))
            site.instances(f'olive_t{v}', trunk_var[v], sel, rz, sc)
            site.instances(f'olive_l{v}', leaf_var[v], sel, rz, sc)
            trunk_var[v].hide_render = leaf_var[v].hide_render = True

    # ---------------------------------------------------------------- the City of David to the south
    if 'city' in what and 'site' in what:
        town = B.Batch('city', m_house)
        hp = site.scatter(dem, int(420 * lod), (-200, -760, 160, -235), 'houses',
                          ok=lambda x, y, z, sl: sl < 0.42, min_gap=11)
        for i, (x, y, z) in enumerate(hp):
            h = site.house(i)
            town.add(h.piece(), at=(x, y, z - 0.6), rz=rng('hz', i).uniform(-0.3, 0.3) + (math.pi / 2 if i % 3 == 0 else 0))
        M.add(town)
        M.P['city'] = (0, -480, float(dem.height(0, -480)))

    # ---------------------------------------------------------------- the court platform and its retaining walls
    if 'court' in what:
        ret = B.Batch('retaining', m_great)
        fx0, fy0, fx1, fy1 = court[0] - c(4), court[1] - c(4), court[2] + c(4), court[3] + c(4)
        t_ret = ph['foundations']
        for (a, b) in (((fx0, fy0), (fx1, fy0)), ((fx1, fy0), (fx1, fy1)), ((fx1, fy1), (fx0, fy1)), ((fx0, fy1), (fx0, fy0))):
            B.ashlar_wall(ret, a, b, c(4), -8.0, -0.1, t_ret[0] - 300, t_ret[0] - 20, course=c(2.0),
                          length=(c(5), c(10)), seed=f'ret{a}', boss=(0.16, 0.12), bevel=0.04, arr=3, both_faces=False)
        M.add(ret)
        fill = B.Batch('court_floor', m_earth)
        fill.add(geo.box(fx1 - fx0, fy1 - fy0, 8.0), at=((fx0 + fx1) / 2, (fy0 + fy1) / 2, -4.05), birth=t_ret[0] - 60)
        M.add(fill)
        # inner court wall: three courses of hewn stone and a course of cedar beams (6:36)
        cw = B.Batch('court_wall', m_stone)
        cb = B.Batch('court_cedar', m_cedar)
        t0, t1_ = ph['court']
        x0, y0, x1, y1 = court
        segs = [((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))]
        crs = c(1.0)
        for k, (a, b) in enumerate(segs):
            L = math.hypot(b[0] - a[0], b[1] - a[1])
            gate = [(L / 2 - c(5), L / 2 + c(5), -1.0, 99.0)] if k == 1 else None      # the east gate
            B.ashlar_wall(cw, a, b, c(2), 0, crs * 3, t0, t1_ - 120, course=crs, length=(c(2.5), c(4.5)), seed=f'cw{k}',
                          openings=gate, both_faces=False)
            n = max(2, int(L / c(9)))
            for j in range(n):
                p0 = np.array(a) + (np.array(b) - np.array(a)) * (j / n)
                p1 = np.array(a) + (np.array(b) - np.array(a)) * ((j + 1) / n)
                mid = (p0 + p1) / 2
                sm = math.hypot(*(mid - np.array(a)))
                if k == 1 and abs(sm - L / 2) < c(5):
                    continue
                ang = math.atan2(b[1] - a[1], b[0] - a[0])
                cb.add(geo.chamfer_box(math.hypot(*(p1 - p0)) - 0.02, c(1.6), c(0.6), 0.02),
                       at=(mid[0], mid[1], crs * 3 + c(0.3)), rz=ang, tint=R.uniform(),
                       birth=t1_ - 120 + 110 * j / n, arrive=(0, 0, 1.0), arr=2)
        M.add(cw, cb)

    # ---------------------------------------------------------------- the House
    if 'house' in what:
        found = B.Batch('foundations', m_great)
        walls = B.Batch('walls', m_stone)
        tf0, tf1 = ph['foundations']
        ext = (c(-26), c(-26), c(XP), c(26))              # footprint with side chambers and porch
        # trenches into the bedrock are under ground; the visible socle: 3 cubits of great stones (8 and 10 cubits)
        sx0, sy0, sx1, sy1 = ext[0] - c(1), ext[1] - c(1), ext[2], ext[3] + c(1)
        for k, (a, b) in enumerate((((sx0, sy0), (sx1, sy0)), ((sx1, sy0), (sx1, sy1)), ((sx1, sy1), (sx0, sy1)),
                                    ((sx0, sy1), (sx0, sy0)))):
            B.ashlar_wall(found, a, b, c(4), -c(3), zf, tf0, tf1 - 100, course=c(1.5),
                          length=(U.m('foundation.stone_short'), U.m('foundation.stone_long')), seed=f'fd{k}',
                          bevel=0.03, arr=4, lift=2.0, both_faces=False)
        found.add(geo.chamfer_box(sx1 - sx0 - c(6), sy1 - sy0 - c(6), zf + c(3), 0.02),
                  at=((sx0 + sx1) / 2, (sy0 + sy1) / 2, (zf - c(3)) / 2), birth=tf1 - 90, tint=0.4)
        # steps up to the porch (Ezek 40:49; Ain Dara's basalt steps)
        nst = 6
        for k in range(nst):
            found.add(geo.chamfer_box(c(1.0), c(14), zf / nst, 0.02),
                      at=(c(XP) + c(1.0) * (nst - k) - c(0.5), 0, zf / nst * (k + 0.5)), birth=tf1 - 40 + k * 5,
                      tint=R.uniform(), arrive=(0, 0, 1), arr=3)
        M.add(found)

        wt0, wt1 = ph['walls']
        windows = []                                      # clerestory: recessed, latticed (6:4), above the side roofs
        for xw in np.arange(X0 + 4, X1 - 2, 6.0):
            if XD - 2 < xw < XD + 2:
                continue
            windows.append(xw)
        zw0, zw1 = zf + c(ST * 3 + 2.5), zf + c(ST * 3 + 7.5)

        def win_open(x_start):
            """clerestory windows as openings along a long wall that starts at x_start"""
            return [(c(xw - 1.0) - x_start, c(xw + 1.0) - x_start, zw0, zw1) for xw in windows]

        bands = [(t1, zf, zf + c(ST)), (t2, zf + c(ST), zf + c(2 * ST)), (t3, zf + c(2 * ST), zf + c(HH))]
        for bi, (t, za, zb) in enumerate(bands):
            ta, tb = T_of_height(za, wt0, wt1, c(HH)), T_of_height(zb, wt0, wt1, c(HH))
            yo = c(HW + t / 2)
            xo0 = c(X0 - t / 2)
            # long walls (north and south), from the rear wall's outer face to the front wall's outer face
            for sy in (-1, 1):
                a, b = (c(X0 - t), sy * yo), (c(XF), sy * yo)
                B.ashlar_wall(walls, a, b, c(t), za, zb, ta, tb, course=c(1.05), length=(c(2.2), c(4.0)),
                              seed=f'w{bi}{sy}', openings=win_open(a[0]), lift=1.0)
            # rear (west) wall
            B.ashlar_wall(walls, (xo0, c(-HW)), (xo0, c(HW)), c(t), za, zb, ta, tb, course=c(1.05),
                          length=(c(2.2), c(4.0)), seed=f'r{bi}', lift=1.0)
            # front wall with the door to the Great Hall, 10 cubits wide (Ezek 41:2), to 2/3 of the height
            dw = U.meas['door.hekhal']['value']
            B.ashlar_wall(walls, (c(X1 + t1 / 2), c(-HW)), (c(X1 + t1 / 2), c(HW)), c(t1 if bi == 0 else t1), za, zb, ta, tb,
                          course=c(1.05), length=(c(2.2), c(4.0)), seed=f'f{bi}', lift=1.0,
                          openings=[(c(HW - dw / 2), c(HW + dw / 2), -1.0, zf + c(20))])
        # porch: side walls (antae) 10 cubits deep, to its height (20, interpretation)
        pt0, pt1 = ph['porch']
        for sy in (-1, 1):
            B.ashlar_wall(walls, (c(XF), sy * c(HW + t1 / 2)), (c(XP), sy * c(HW + t1 / 2)), c(t1), zf, zf + c(PH),
                          pt0, pt1, course=c(1.05), length=(c(2.2), c(4.0)), seed=f'p{sy}', lift=1.0)
        # side chambers: outer wall 5 cubits (Ezek 41:9) round the north, west and south, three storeys of 5
        st0, st1 = ph['side']
        so = c(OUT + WS / 2)
        for k, (a, b) in enumerate((((c(-OUT - WS), -so), (c(XF), -so)), ((c(-OUT - WS / 2), -c(OUT + WS)), (c(-OUT - WS / 2), c(OUT + WS))),
                                    ((c(-OUT - WS), so), (c(XF), so)))):
            ent = [(c(28), c(32), -1.0, zf + c(4))] if k == 0 else None          # the entrance on the south (6:8)
            B.ashlar_wall(walls, a, b, c(WS), zf, zf + c(ST * 3 + 1), st0, st1 - 150, course=c(1.05),
                          length=(c(2.0), c(3.6)), seed=f's{k}', openings=ent, lift=1.0)
        # front closing walls of the side-chamber ring, flush with the front wall
        for sy in (-1, 1):
            B.ashlar_wall(walls, (c(XF - 2.5), sy * c(HW + t1)), (c(XF - 2.5), sy * c(OUT + WS)), c(5), zf,
                          zf + c(ST * 3 + 1), st0, st1 - 150, course=c(1.05), length=(c(2.0), c(3.6)), seed=f'sf{sy}')
        M.add(walls)

        # cedar: side-chamber floors resting on the rebates (6:6, 6:10), roof beams and planks (6:9)
        cedar = B.Batch('cedar', m_cedar)
        for lvl in (1, 2, 3):
            z = zf + c(ST * lvl) - c(0.45)
            inner = HW + t1 - (lvl - 1) if lvl > 1 else HW + t1
            inner = HW + t1 - lvl + 1
            for sy in (-1, 1):
                B.beam_row(cedar, (c(-OUT), sy * c((inner + OUT) / 2)), (c(XF - 5.2), sy * c((inner + OUT) / 2)),
                           int((XF + OUT) / 1.6), c(OUT - inner + 0.9), c(0.55), c(0.45), z,
                           st0 + (st1 - st0) * lvl / 3.4, st0 + (st1 - st0) * (lvl + 0.6) / 3.4, seed=f'sb{lvl}{sy}')
            B.beam_row(cedar, (c(-(OUT + inner) / 2), c(-OUT + 1)), (c(-(OUT + inner) / 2), c(OUT - 1)),
                       int(2 * OUT / 1.6), c(OUT - inner + 0.9), c(0.55), c(0.45), z,
                       st0 + (st1 - st0) * lvl / 3.4, st0 + (st1 - st0) * (lvl + 0.6) / 3.4, seed=f'sbw{lvl}')
        rt0, rt1 = ph['roof']
        zr = zf + c(HH)
        B.beam_row(cedar, (c(X0 - 3), 0), (c(XF), 0), int((XF - X0 + 3) / 1.3), c(2 * (HW + t3)), c(0.7), c(0.6),
                   zr, rt0, rt0 + (rt1 - rt0) * 0.55, seed='roof', arrive=(c(-30), 0, 1.5), arr=3)
        B.beam_row(cedar, (c(XF), 0), (c(XP), 0), int(PD / 1.3) + 1, c(2 * (HW + t1)), c(0.6), c(0.5),
                   zf + c(PH), rt0, rt0 + 60, seed='porchroof')
        M.add(cedar)
        roof = B.Batch('roofs', m_plaster)
        roof.add(geo.chamfer_box(c(XF - X0 + 3), c(2 * (HW + t3)), c(0.8), 0.05), at=(c((XF + X0 - 3) / 2), 0, zr + c(0.6) + c(0.4)),
                 birth=rt0 + (rt1 - rt0) * 0.8, tint=0.5)
        for sy in (-1, 1):                                                       # parapet
            roof.add(geo.chamfer_box(c(XF - X0 + 3), c(0.8), c(1.6), 0.03),
                     at=(c((XF + X0 - 3) / 2), sy * c(HW + t3 - 0.4), zr + c(1.4) + c(0.8)), birth=rt1 - 20, tint=0.6)
        roof.add(geo.chamfer_box(c(XP - XF), c(2 * (HW + t1)), c(0.8), 0.05), at=(c((XP + XF) / 2), 0, zf + c(PH) + c(0.5) + c(0.4)),
                 birth=rt0 + 70, tint=0.5)
        zs = zf + c(ST * 3 + 1)
        for sy in (-1, 1):                                                       # side-chamber roofs
            roof.add(geo.chamfer_box(c(XF + OUT + WS), c(OUT + WS - HW - t3), c(0.6), 0.04),
                     at=(c((XF - OUT - WS) / 2), sy * c((OUT + WS + HW + t3) / 2), zs + c(0.3)), birth=st1 - 60, tint=0.45)
        roof.add(geo.chamfer_box(c(OUT + WS - HW - t3 + 0.01), c(2 * (OUT + WS)), c(0.6), 0.04),
                 at=(c(-(OUT + WS + HW + t3) / 2 - 0.0), 0, zs + c(0.3)), birth=st1 - 60, tint=0.45)
        M.add(roof)
        # lattices in the windows (6:4): cedar bars
        lat = B.Batch('lattice', m_cedar)
        for xw in windows:
            for sy in (-1, 1):
                for k in range(5):
                    lat.add(geo.chamfer_box(c(0.25), c(0.3), zw1 - zw0, 0.01),
                            at=(c(xw - 0.8 + 0.4 * k), sy * c(HW + t3 / 2), (zw0 + zw1) / 2), birth=rt1, tint=R.uniform())
        M.add(lat)
        # interior: cypress floor (6:15), cedar panelling to the ceiling, the cedar partition, then gold (6:21-22)
        it0, it1 = ph['interior']
        inner = B.Batch('panelling', m_cedar)
        floor = B.Batch('floor', m_cypress)
        gold = B.Batch('gold', m_gold)
        nfl = 40
        for k in range(nfl):
            floor.add(geo.chamfer_box(c(X1 - X0), c(2 * HW) / nfl - 0.01, 0.06, 0.005),
                      at=(c((X0 + X1) / 2), c(-HW) + c(2 * HW) * (k + 0.5) / nfl, zf + 0.03), birth=it0 + k * 2, tint=R.uniform())
        for sy in (-1, 1):
            for k in range(int(X1 - X0)):
                x = c(X0 + k + 0.5)
                inner.add(geo.chamfer_box(c(1.0) - 0.01, 0.05, c(HH) - 0.1, 0.005), at=(x, sy * (c(HW) - 0.03), zf + c(HH) / 2),
                          birth=it0 + 60 + k * 4, tint=R.uniform())
                gold.add(geo.chamfer_box(c(1.0) - 0.004, 0.012, c(HH) - 0.12, 0.003), at=(x, sy * (c(HW) - 0.065), zf + c(HH) / 2),
                         birth=it0 + 520 + k * 5, tint=0.45 + 0.1 * R.uniform())
        for k in range(2 * HW):                                                  # partition with the Shrine's doors
            y = c(-HW + k + 0.5)
            if abs(y) < c(3):
                continue
            inner.add(geo.chamfer_box(0.06, c(1.0) - 0.01, c(20), 0.005), at=(c(XD), y, zf + c(10)), birth=it0 + 200 + k * 3, tint=R.uniform())
            gold.add(geo.chamfer_box(0.012, c(1.0) - 0.004, c(20), 0.003), at=(c(XD) + 0.04, y, zf + c(10)), birth=it0 + 620 + k * 3, tint=0.45 + 0.1 * R.uniform())
        inner.add(geo.chamfer_box(0.08, c(2 * HW), c(1), 0.01), at=(c(XD), 0, zf + c(20.5)), birth=it0 + 260)
        gold.add(geo.chamfer_box(c(XD - X0), c(2 * HW), 0.05, 0.005), at=(c((XD + X0) / 2), 0, zf + 0.09), birth=it0 + 560)  # gold floor (6:30)
        M.add(floor, inner, gold)
        # the Shrine's cherubim, olive wood (6:23) then gold (6:28)
        ch = B.Batch('cherubim', m_gold)
        for sy in (-1, 1):
            p = parts.cherub(U, 1 if sy > 0 else 2)
            ch.add(p.piece(), at=(c(0), sy * c(5), zf), rz=math.pi / 2, birth=it0 + 700)
        M.add(ch)
        M.P['shrine'] = (0.0, 0.0, zf)
        M.P['hall'] = (c(30), 0, zf)
        # lampstands of the Great Hall (7:49): five right, five left
        lamps = B.Batch('lampstands', m_gold)
        for sy in (-1, 1):
            for k in range(5):
                lamps.add(parts.lampstand(k).piece(), at=(c(XD + 6 + 6 * k), sy * c(7), zf), birth=it1 - 30)
        M.add(lamps)
        # doors: cypress, two leaves each folding (6:34); open after completion
        doors = B.Batch('doors', m_gold)
        dw = U.meas['door.hekhal']['value']
        for sy in (-1, 1):
            doors.add(geo.chamfer_box(c(0.4), c(dw / 2), c(20) - 0.1, 0.02),
                      at=(c(X1 + 0.6) + c(dw / 4) * 0.0, sy * c(dw / 4 + dw / 2) * 0.98, zf + c(10)), rz=0.0, birth=it1)
        M.add(doors)

    # ---------------------------------------------------------------- bronzes
    if 'bronzes' in what:
        bt0, bt1 = ph['bronzes']
        br = B.Batch('bronze', m_bronze)
        piece_p = parts.pillar(U).piece()
        for name, sy in (('Jachin', -1), ('Boaz', 1)):                          # right (south) and left (north) (7:21)
            br.add(piece_p, at=(c(XP + 3.2), sy * c(6.2), zf), birth=bt0 + (0 if sy < 0 else 25), arrive=(0, 0, 4.0), arr=18)
            M.P[name] = (c(XP + 3.2), sy * c(6.2), zf)
        sea_m, sea_top = parts.sea(U)
        br.add(sea_m.piece(), at=M.P['sea'], birth=bt0 + 90, arrive=(0, 0, 2.5), arr=15)
        M.P['sea_top'] = sea_top
        for k in range(10):                                                     # five on the right, five on the left (7:39)
            sy = -1 if k < 5 else 1
            x = c(8 + 9 * (k % 5))
            br.add(parts.stand(U, k).piece(), at=(x, sy * c(33), 0), birth=bt0 + 130 + 6 * k, arrive=(0, 0, 1.5), arr=6)
        a_t0, a_t1 = ph['altar']
        alt, ah = parts.altar(U)
        br.add(alt.piece(), at=M.P['altar'], birth=a_t0 + 120, arrive=(0, 0, 0.0), arr=0)
        M.add(br)
        core = B.Batch('altar_core', m_great)                                   # the earth-and-stone core rises first
        for k in range(6):
            core.add(geo.chamfer_box(c(19.5), c(19.5), ah / 6, 0.05), at=(M.P['altar'][0], 0, ah / 6 * (k + 0.5)),
                     birth=a_t0 + 15 * k, tint=R.uniform(), arrive=(0, 0, 1), arr=4)
        V, F, sm = parts.ramp_altar(U)
        core.add((V, F, sm), at=(M.P['altar'][0], 0, 0), birth=a_t0 + 100)
        M.add(core)
        water = B.Batch('sea_water', mat.water())
        water.add(geo.cylinder(U.m('sea.diameter') / 2 - 0.15, 0.02, 64), at=(M.P['sea'][0], M.P['sea'][1], sea_top - 0.35),
                  birth=bt0 + 120)
        M.add(water)

    # ---------------------------------------------------------------- the works: ramps, scaffolds, stockpiles, cords
    if 'works' in what:
        t_strike = ph['scaffold_strike'][0]
        sc_b = B.Batch('scaffold', m_timber)
        for k, (a, b, out) in enumerate((((c(-OUT - WS), c(-OUT - WS)), (c(XP), c(-OUT - WS)), -1),
                                         ((c(XP), c(OUT + WS)), (c(-OUT - WS), c(OUT + WS)), -1),
                                         ((c(-OUT - WS), c(OUT + WS)), (c(-OUT - WS), c(-OUT - WS)), -1))):
            B.scaffold(sc_b, a, b, zf, wall_top, wall_t0, wall_t1, t_strike + k * 20, out=-1.0 if out < 0 else 1.0,
                       bay=3.4, lift=2.6, seed=f'sc{k}')
        M.add(sc_b)

        # the earth construction ramp: from the court's south-east up to the south side, rising with the walls
        ramp_m = mat.earth('ramp', base='#b0906a', dark='#86694a', light='#c9ad86')
        p0 = (c(130), c(-52))
        p1 = (c(20), c(-OUT - WS - 1))

        def ramp_fn(T):
            m = geo.Mesh()
            if T < wall_t0 - 20 or T > t_strike + 40:
                return m
            h = max(0.3, wall_top(min(T, wall_t1)) - 1.0)
            if T > t_strike:
                h *= 1 - (T - t_strike) / 40
            V, F, sm = B.ramp_mesh(p0, p1, c(9), max(0.2, h), spread=1.3)
            m.add((V, F, False))
            return m
        M.add(B.Dynamic('ramp', ramp_fn, ramp_m))

        # stone yards: dressed blocks waiting (they came dressed from the quarry: 6:7), used up as the walls rise
        piles = B.Batch('stockpiles', m_stone)
        for k, (cx, cy) in enumerate(((c(122), c(-38)), (c(122), c(38)), (c(95), c(48)), (c(-34), c(48)))):
            B.stockpile(piles, (cx, cy), (c(14), c(9)), 90, stone=(c(3), c(1.4), c(1.05)), birth=wall_t0 - 200,
                        seed=f'pile{k}', until=(wall_t0 + k * 30, wall_t1 + 60))
        M.add(piles)
        logs = B.Batch('cedar_logs', m_cedar)
        for k in range(40):
            Rl = rng('log', k)
            logs.add(geo.cylinder(Rl.uniform(0.22, 0.32), c(26), 10), at=(c(100), c(-56) + Rl.uniform(-2, 2) + (k % 8) * 0.6,
                                                                         0.3 + (k // 8) * 0.5), ry=math.pi / 2,
                     rz=Rl.normal(0, 0.02), birth=-400 + k * 8, death=rt0 + k * 6 if 'house' in what else 1e9,
                     tint=Rl.uniform())
        M.add(logs)
        # sledges hauled up the ramp by gangs on ropes, a stone on each, and back down empty beside the up-lane.
        # They move in screen time (seconds of film), so they read as work at any number of days per frame.
        sled_m = geo.Mesh()
        sled_m.add(geo.chamfer_box(c(3.2), c(1.6), 0.18, 0.03), at=(0, 0, 0.12), tint=0.3)
        for sx in (-1, 1):
            sled_m.add(geo.chamfer_box(c(3.4), 0.14, 0.22, 0.05), at=(0, sx * c(0.7), 0.05), tint=0.2)
        stone_m = geo.chamfer_box(c(3), c(1.4), c(1.05), 0.02)
        N_SLED, SLED_V, GANG = 5, 2.6, 8            # sledges, metres per second of film (a time-lapse pace), haulers each
        dv = np.array(p1, float) - np.array(p0, float)
        LR = float(np.hypot(*dv))
        ang_r = math.atan2(dv[1], dv[0])
        nrm = np.array([-math.sin(ang_r), math.cos(ang_r)])

        def ramp_h(T):
            return max(0.3, wall_top(min(T, wall_t1)) - 1.0)

        def on_ramp(T, d, lane):
            """point d metres up the ramp (0..LR) in a lane (metres across), on its surface"""
            u = min(max(d / LR, 0.0), 1.0)
            xy = np.array(p0) + dv * u + nrm * lane
            return np.array([xy[0], xy[1], ramp_h(T) * u])

        def sled_states(T):
            if not wall_t0 < T < t_strike:
                return []
            t = B.CLOCK['sec']
            out = []
            for k in range(N_SLED):
                d = (t * SLED_V + k * 2 * LR / N_SLED) % (2 * LR)
                up = d < LR
                dd = d if up else 2 * LR - d
                lane = -c(1.8) if up else c(1.8)
                out.append((k, up, dd, lane))
            return out

        def sledges(T, part='sled'):
            m = geo.Mesh()
            h = ramp_h(T)
            slope = math.atan2(h, LR)
            for k, up, dd, lane in sled_states(T):
                at = on_ramp(T, dd, lane)
                if part == 'sled':
                    m.add(sled_m.piece(), at=at + [0, 0, 0.05], rz=ang_r, ry=-slope)
                elif up:
                    m.add(stone_m, at=at + [0, 0, 0.3 + c(0.53)], rz=ang_r, ry=-slope, tint=0.3 + 0.4 * k / N_SLED)
            return m
        M.add(B.Dynamic('sledges', sledges, m_timber))
        M.add(B.Dynamic('sledge_stones', lambda T: sledges(T, 'stone'), m_stone))

        def gangs(T):
            """the haulers: two files ahead of each loaded sledge leaning on the ropes; down the ramp they walk beside it"""
            m = geo.Mesh()
            t = B.CLOCK['sec']
            for k, up, dd, lane in sled_states(T):
                for g in range(GANG):
                    R = rng('gang', k, g)
                    row, side = divmod(g, 2)
                    if up:
                        d = dd + c(3.5) + row * 1.1
                        kind, head = 'haul', ang_r
                    else:
                        d = dd - c(1) - row * 1.2
                        kind, head = 'walk', ang_r + math.pi
                    if not 0 <= d <= LR:
                        continue
                    at = on_ramp(T, d, lane + (side - 0.5) * 1.1)
                    V, F, tint = crew.gait_figure(kind, t * SLED_V / crew.GAITS[kind][5] + R.uniform(0, 1),
                                                  float(R.uniform(0.3, 1.0)), int(R.integers(1e6)))
                    m.add((V, F, True), at=at, rz=head - math.pi / 2)
                    m.T[-1] = tint
            return m

        def ropes(T):
            m = geo.Mesh()
            h = ramp_h(T)
            for k, up, dd, lane in sled_states(T):
                if not up:
                    continue
                for side in (-0.55, 0.55):
                    a0 = on_ramp(T, dd + c(1.7), lane + side * 0.6) + [0, 0, 0.35]
                    a1 = on_ramp(T, min(LR, dd + c(3.5) + (GANG // 2) * 1.1), lane + side * 1.1) + [0, 0, 0.95]
                    L = float(np.linalg.norm(a1 - a0))
                    if L < 0.2:
                        continue
                    dz = a1 - a0
                    m.add(geo.cylinder(0.025, L, 5), at=a0, rz=math.atan2(dz[1], dz[0]),
                          ry=math.pi / 2 - math.atan2(dz[2], math.hypot(dz[0], dz[1])))
            return m
        if 'crew' in what:
            M.add(B.Dynamic('haulers', gangs, crew.crew_material('haulers'), alpha=True))
            M.add(B.Dynamic('ropes', ropes, m_rope))

        cords = B.Batch('cords', m_rope)
        segs = [((c(-26), c(-26)), (c(XP), c(-26))), ((c(XP), c(-26)), (c(XP), c(26))), ((c(XP), c(26)), (c(-26), c(26))),
                ((c(-26), c(26)), (c(-26), c(-26))), ((c(-16), c(-16)), (c(XF), c(-16))), ((c(XF), c(-16)), (c(XF), c(16))),
                ((c(XF), c(16)), (c(-16), c(16))), ((c(-16), c(16)), (c(-16), c(-16))), ((c(XD), c(-16)), (c(XD), c(16)))]
        B.cords(cords, segs, 0.02, ph['site'][0] + 4, ph['foundations'][0] + 60)
        M.add(cords)
        lime = B.Batch('lime', mat.plaster('lime', base='#f1ece0'))           # the lines marked on the rock under the cords
        for k, (a, b) in enumerate(segs):
            L = math.hypot(b[0] - a[0], b[1] - a[1])
            lime.add(geo.box(L + 0.3, 0.3, 0.02), at=((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.0),
                     rz=math.atan2(b[1] - a[1], b[0] - a[0]), birth=ph['site'][0] + 2 + k * 0.3, death=ph['foundations'][0] + 60)
        M.add(lime)

    # ---------------------------------------------------------------- people, as a time-lapse sees them
    if 'crew' in what:
        spots = []
        Rc = rng('crew')
        wt0, wt1 = ph['walls']
        for k in range(26):                                   # on the wall tops, rising with them
            side = k % 3
            if side == 0:
                xs, ys = Rc.uniform(c(-14), c(54)), -c(HW + 3)
            elif side == 1:
                xs, ys = Rc.uniform(c(-14), c(54)), c(HW + 3)
            else:
                xs, ys = c(-13), Rc.uniform(c(-12), c(12))
            spots.append(dict(at=(lambda T, xs=xs, ys=ys: (xs, ys, wall_top(T))), poses=('lever', 'push', 'kneel', 'stand', 'lift'),
                              T=(wt0, wt1), p=0.8, spread=1.2))
        for k in range(18):                                   # hauling on the ramp
            u = Rc.uniform(0.1, 0.9)
            spots.append(dict(at=(lambda T, u=u: (*(np.array((c(130), c(-52))) + (np.array((c(20), c(-OUT - WS - 1))) - np.array((c(130), c(-52)))) * u),
                                                  max(0.3, wall_top(min(T, wall_t1)) - 1.0) * u)),
                              rz=math.atan2(c(-OUT - WS - 1) + c(52), c(20) - c(130)) - math.pi / 2, poses=('haul', 'push', 'walk'),
                              T=(wt0, ph['scaffold_strike'][0]), p=0.85, turn=0.2))
        for k in range(30):                                   # in the yards and on the court
            spots.append(dict(at=(Rc.uniform(c(70), c(140)), Rc.uniform(c(-56), c(56)), 0.0),
                              poses=('carry_head', 'carry_shoulder', 'walk', 'stand', 'point', 'lift', 'dress'),
                              T=(ph['site'][0], ph['altar'][1]), p=0.6, spread=3.0))
        for k in range(12):                                   # laying the foundations
            spots.append(dict(at=(Rc.uniform(c(-28), c(XP)), Rc.choice([c(-28), c(28)]) + Rc.uniform(-2, 2), 0.0),
                              poses=('lever', 'lift', 'kneel', 'point', 'haul'), T=ph['foundations'], p=0.8))
        cr = crew.Crew('crew', spots, m_crew, dwell=0.5, seed='crew', dwell_s=1.1)
        M.crew = cr
        M.add(cr)
        if 'works' in what:
            # people who walk, in screen time: basket carriers bringing earth up the ramp as it rises (and back down
            # empty), and yard hands between the stone yards and the ramp foot
            routes = [dict(path=lambda T: [on_ramp(T, 0, 0.0), on_ramp(T, LR, 0.0)], n=14, gait='carry',
                           gait_back='walk', speed=1.7, T=(wt0, ph['scaffold_strike'][0])),
                      dict(path=lambda T: [on_ramp(T, 0, -c(1.8)), on_ramp(T, 0, -c(1.8)) + [0, -6, 0],
                                           (c(122), c(-30), 0.0)], n=6, gait='walk', speed=1.5, T=(wt0, wall_t1))]
            for k, (px, py) in enumerate(((c(122), c(38)), (c(95), c(48)), (c(-34), c(48)))):
                routes.append(dict(path=[(px, py - c(6), 0.0), (c(110), c(-20), 0.0), (c(126), c(-48), 0.0)], n=4,
                                   gait='walk', speed=1.4, T=(wt0, wall_t1)))
            M.add(crew.Walkers('walkers', routes, m_crew, seed='walk'))

    M.U = U
    return M


def audit(M):
    """Measured from the built geometry at completion, against measurements.json: [(key, measured m, expected m)]."""
    U = M.U
    out = []
    T = 1e6
    bat = {getattr(t, 'name', ''): t for t in M.things}
    w = bat.get('walls')
    if w is not None:
        c = w._arrays()
        vis = w.visible(T)
        V = c['V'][vis[c['vpart']]]
        zf = U.m('podium.height')
        band = V[(V[:, 2] > zf + 0.2) & (V[:, 2] < zf + U.c(4))]
        inside = band[(np.abs(band[:, 1]) < U.c(12)) & (band[:, 0] > U.c(-12)) & (band[:, 0] < U.c(52))]
        # inner faces: nearest stone faces to the axis
        ys = band[(band[:, 0] > U.c(0)) & (band[:, 0] < U.c(40))][:, 1]
        north = ys[ys > 0].min()
        south = ys[ys < 0].max()
        out.append(('house.width', north - south, U.m('house.width')))
        xs = band[(np.abs(band[:, 1]) < U.c(6))][:, 0]
        rear = xs[xs < U.c(0)].max()
        front = xs[(xs > U.c(20)) & (xs < U.c(53))].min()
        out.append(('house.length', front - rear, U.m('house.length')))
        top = V[(np.abs(V[:, 1]) < U.c(17)) & (np.abs(V[:, 1]) > U.c(10))][:, 2].max()
        out.append(('house.height', top - zf, U.m('house.height')))
    # the bronzes, measured on the very pieces model.py places
    P = parts.pillar(U).piece()[0]
    out.append(('pillar: base + shaft + capital', P[:, 2].max() - P[:, 2].min(),
                U.c(0.8) + U.m('pillar.height') + U.m('capital.height')))
    mid = P[(P[:, 2] > U.c(0.8) + U.m('pillar.height') * 0.45) & (P[:, 2] < U.c(0.8) + U.m('pillar.height') * 0.55)]
    out.append(('pillar.diameter (mid-shaft)', mid[:, 0].max() - mid[:, 0].min(), U.m('pillar.diameter')))
    sm, top = parts.sea(U)
    Vs = sm.piece()[0]
    lip = Vs[(Vs[:, 2] > top - 0.2) & (Vs[:, 2] < top + 0.1)]
    out.append(('sea.diameter (brim to brim)', 2 * np.hypot(lip[:, 0], lip[:, 1]).max(), U.m('sea.diameter')))
    a, b = sm.ranges[0]                                   # the first part of the sea is the cast cup itself
    cup = Vs[a:b]
    out.append(('sea.height (cup)', cup[:, 2].max() - cup[:, 2].min(), U.m('sea.height')))
    St = parts.stand(U).piece()[0]
    zm = U.m('stand.wheel') * 0.45 + U.m('stand.height') * 0.5
    body = St[(St[:, 2] > zm - 0.04) & (St[:, 2] < zm + 0.04)]
    out.append(('stand.length (frame)', body[:, 0].max() - body[:, 0].min(), U.m('stand.length')))
    Al = parts.altar(U)[0].piece()[0]
    out.append(('altar.length', Al[:, 0].max() - Al[:, 0].min(), U.m('altar.length')))
    Ch = parts.cherub(U).piece()[0]
    out.append(('cherub.span (wingtip to wingtip)', Ch[:, 0].max() - Ch[:, 0].min(), U.m('cherub.span')))
    return out
