"""The work that moves: loads hauled up a ramp or a road by gangs on ropes, in screen time.

A time-lapse runs days per frame, so the building grows in story time T while the work you can see (sledges coming
up, gangs leaning on ropes, the empty sledge going back) moves in seconds of film (`build.CLOCK['sec']`). A
`HaulLine` gives the Dynamics for one such line; add them to the model like any part.

    line = works.HaulLine('ramp', path=lambda T: [foot, head_at(T)], T=(t_walls0, t_strike),
                          mats=dict(sled=m_timber, load=m_stone, rope=m_rope, crew=crew.crew_material('haulers')))
    M.add(*line.things())

`on_ground(dem, [(x, y), ...])` lays a plan path on the land. The path is a polyline (bottom to top) that may change with T (a ramp that rises with the wall). Loaded sledges
go up one lane with their gang ahead in two files (gait 'haul'), and come back down the other lane empty with the
gang walking beside them (gait 'walk'): feet plant, since the legs turn over at speed / stride.
"""
import math

import numpy as np

from . import geo, crew
from .build import Dynamic, CLOCK
from .util import rng


def on_ground(dem, pts, step=1.5, z=0.0):
    """A plan polyline [(x, y), ...] laid on the ground: a point every `step` metres, z from the DEM (+ z). Paths
    for HaulLine and crew.Walkers follow the land this way instead of cutting through a slope."""
    out = []
    for (xa, ya), (xb, yb) in zip(pts[:-1], pts[1:]):
        n = max(1, int(math.hypot(xb - xa, yb - ya) / step))
        out += [(xa + (xb - xa) * i / n, ya + (yb - ya) * i / n) for i in range(n)]
    out.append(tuple(pts[-1]))
    return [(x, y, float(dem.height(x, y)) + z) for x, y in out]


class HaulLine:
    def __init__(self, name, path, T, mats, n=4, speed=2.6, gang=8, sled=(1.7, 0.85), load=(1.5, 0.7, 0.55),
                 lane=0.95, seed=None):
        self.name, self.path, self.T, self.mats = name, path, T, mats
        self.n, self.speed, self.gang, self.lane = n, speed, gang, lane
        self.seed = seed or name
        sm = geo.Mesh()
        sm.add(geo.chamfer_box(sled[0], sled[1], 0.18, 0.03), at=(0, 0, 0.12), tint=0.3)
        for sx in (-1, 1):
            sm.add(geo.chamfer_box(sled[0] * 1.06, 0.14, 0.22, 0.05), at=(0, sx * sled[1] * 0.44, 0.05), tint=0.2)
        self.sled_piece = sm.piece()
        self.load_piece = geo.chamfer_box(*load, 0.02)
        self.load_h = load[2]

    def _poly(self, T):
        P = np.asarray(self.path(T), float)
        return P

    def states(self, T):
        """[(k, up, distance along the path, lateral offset)] for each sledge on day T at the clock's second."""
        if not self.T[0] <= T < self.T[1]:
            return []
        P = self._poly(T)
        L = crew._along(P, 0)[2]
        t = CLOCK['sec']
        out = []
        for k in range(self.n):
            d = (t * self.speed + k * 2 * L / self.n) % (2 * L)
            up = d < L
            out.append((k, up, d if up else 2 * L - d, -self.lane if up else self.lane))
        return out, P, L

    def _at(self, P, d, lane):
        pos, head, L = crew._along(P, d)
        side = np.array([-math.sin(head), math.cos(head), 0.0]) * lane
        seg = crew._along(P, min(L, d + 0.5))[0] - crew._along(P, max(0.0, d - 0.5))[0]
        slope = math.atan2(seg[2], max(1e-6, math.hypot(seg[0], seg[1])))
        return pos + side, head, slope

    def _sleds(self, T, part):
        m = geo.Mesh()
        st = self.states(T)
        if not st:
            return m
        for k, up, d, lane in st[0]:
            at, head, slope = self._at(st[1], d, lane)
            if part == 'sled':
                m.add(self.sled_piece, at=at + [0, 0, 0.05], rz=head, ry=-slope)
            elif up:
                m.add(self.load_piece, at=at + [0, 0, 0.3 + self.load_h / 2], rz=head, ry=-slope, tint=0.3 + 0.4 * k / self.n)
        return m

    def _gangs(self, T):
        m = geo.Mesh()
        st = self.states(T)
        if not st:
            return m
        (sts, P, L) = st
        t = CLOCK['sec']
        for k, up, d, lane in sts:
            for g in range(self.gang):
                R = rng(self.seed, 'gang', k, g)
                row, side = divmod(g, 2)
                dd = d + 1.8 + row * 1.1 if up else d - 0.6 - row * 1.2
                if not 0 <= dd <= L:
                    continue
                at, head, _ = self._at(P, dd, lane + (side - 0.5) * 1.1)
                kind = 'haul' if up else 'walk'
                if not up:
                    head += math.pi
                V, F, tint = crew.gait_figure(kind, t * self.speed / crew.GAITS[kind][5] + R.uniform(0, 1),
                                              float(R.uniform(0.3, 1.0)), int(R.integers(1e6)))
                m.add((V, F, True), at=at, rz=head - math.pi / 2)
                m.T[-1] = tint
        return m

    def _ropes(self, T):
        m = geo.Mesh()
        st = self.states(T)
        if not st:
            return m
        (sts, P, L) = st
        for k, up, d, lane in sts:
            if not up:
                continue
            for side in (-0.55, 0.55):
                a0 = self._at(P, d + 0.9, lane + side * 0.6)[0] + [0, 0, 0.35]
                a1 = self._at(P, min(L, d + 1.8 + (self.gang // 2) * 1.1), lane + side * 1.1)[0] + [0, 0, 0.95]
                v = a1 - a0
                ln = float(np.linalg.norm(v))
                if ln < 0.2:
                    continue
                m.add(geo.cylinder(0.025, ln, 5), at=a0, rz=math.atan2(v[1], v[0]),
                      ry=math.pi / 2 - math.atan2(v[2], math.hypot(v[0], v[1])))
        return m

    def things(self):
        mt = self.mats
        return [Dynamic(f'{self.name}_sleds', lambda T: self._sleds(T, 'sled'), mt['sled']),
                Dynamic(f'{self.name}_loads', lambda T: self._sleds(T, 'load'), mt['load']),
                Dynamic(f'{self.name}_gangs', self._gangs, mt['crew'], alpha=True),
                Dynamic(f'{self.name}_ropes', self._ropes, mt['rope'])]
