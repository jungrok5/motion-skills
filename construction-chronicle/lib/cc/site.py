"""The ground and what grows and stands on it.

    dem = Dem.load(root, datum=744.0)        # cache/site/dem.npy from fetch_site.py; z = elevation - datum
    dem.sculpt(fn)                           # fn(X, Y, Z) -> Z: put back the ground of the period (remove platforms,
                                             # fills, quarries; restore a ridge), see references/RESEARCH.md
    dem.object('terrain', mat, extent=4000, step=8, hole=(x0, y0, x1, y1))
    dem.patch('summit', mat, (x0, y0, x1, y1), step=1.0, detail=fn)   # a fine patch where the camera goes close

Without a DEM (offline starter) `Dem.procedural(size, seed)` makes hills from noise.
Scene axes: x east, y north, metres from the site's centre.
"""
import json
import math
import os

import numpy as np

from . import geo
from .util import rng


def fbm(X, Y, seed=0, octaves=5, scale=1.0, gain=0.5):
    """Value-noise fBm in numpy, deterministic. Returns about -1..1."""
    R = rng('fbm', seed)
    out = np.zeros_like(X, float)
    amp, f = 1.0, 1.0 / scale
    for o in range(octaves):
        g = R.uniform(-1, 1, (67, 67))
        ox, oy = R.uniform(0, 64, 2)
        u = (X * f + ox) % 64
        v = (Y * f + oy) % 64
        i, j = np.floor(u).astype(int), np.floor(v).astype(int)
        fu, fv = u - i, v - j
        fu, fv = fu * fu * (3 - 2 * fu), fv * fv * (3 - 2 * fv)
        a = g[j, i] * (1 - fu) + g[j, i + 1] * fu
        b = g[j + 1, i] * (1 - fu) + g[j + 1, i + 1] * fu
        out += amp * (a * (1 - fv) + b * fv)
        amp *= gain
        f *= 2.0
    return out


class Dem:
    def __init__(self, H, spacing, datum=0.0, meta=None):
        self.H = np.asarray(H, np.float64) - datum          # row 0 = north
        self.spacing = spacing
        self.n = self.H.shape[0]
        self.half = (self.n - 1) * spacing / 2
        self.datum = datum
        self.meta = meta or {}

    @classmethod
    def load(cls, root, datum=None):
        p = os.path.join(root, 'cache', 'site', 'dem.npy')
        if not os.path.exists(p):
            raise FileNotFoundError(f'{p}: run scripts/fetch_site.py first (see SKILL.md workflow step 2)')
        meta = json.load(open(os.path.join(root, 'cache', 'site', 'dem.json')))
        H = np.load(p)
        d = cls(H, meta['spacing'], meta['centre'] if datum is None else datum, meta)
        fp = os.path.join(root, 'cache', 'site', 'dem_far.npy')
        d.far = cls(np.load(fp), meta['far_spacing'], d.datum, meta) if os.path.exists(fp) else None
        return d

    @classmethod
    def procedural(cls, size=3000, spacing=10, seed=0, relief=60):
        n = int(size / spacing) + 1
        xs = np.linspace(-size / 2, size / 2, n)
        X, Y = np.meshgrid(xs, xs[::-1])
        H = relief * fbm(X, Y, seed, 6, 900) + 0.3 * relief * fbm(X, Y, seed + 1, 4, 180)
        H -= H[n // 2, n // 2]
        return cls(H, spacing, 0.0, dict(procedural=True))

    def grid_xy(self):
        xs = np.linspace(-self.half, self.half, self.n)
        return np.meshgrid(xs, xs[::-1])

    def sculpt(self, fn):
        X, Y = self.grid_xy()
        self.H = np.asarray(fn(X, Y, self.H.copy()), np.float64)
        return self

    def height(self, x, y):
        """Bilinear height at scene points (arrays or scalars)."""
        x, y = np.asarray(x, float), np.asarray(y, float)
        c = (x + self.half) / self.spacing
        r = (self.half - y) / self.spacing
        c = np.clip(c, 0, self.n - 1.001)
        r = np.clip(r, 0, self.n - 1.001)
        c0, r0 = np.floor(c).astype(int), np.floor(r).astype(int)
        fc, fr = c - c0, r - r0
        H = self.H
        a = H[r0, c0] * (1 - fc) + H[r0, c0 + 1] * fc
        b = H[r0 + 1, c0] * (1 - fc) + H[r0 + 1, c0 + 1] * fc
        return a * (1 - fr) + b * fr

    def slope(self, x, y, d=4.0):
        gx = (self.height(x + d, y) - self.height(x - d, y)) / (2 * d)
        gy = (self.height(x, y + d) - self.height(x, y - d)) / (2 * d)
        return np.hypot(gx, gy)

    def _mesh(self, x0, y0, x1, y1, step, detail=None, hole=None, skirt=0.0):
        nx = max(2, int(round((x1 - x0) / step)))
        ny = max(2, int(round((y1 - y0) / step)))
        xs = np.linspace(x0, x1, nx + 1)
        ys = np.linspace(y0, y1, ny + 1)
        X, Y = np.meshgrid(xs, ys)
        Z = self.height(X, Y)
        if detail is not None:
            Z = Z + detail(X, Y, Z)
        V = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)
        i = np.arange(ny * (nx + 1)).reshape(ny, nx + 1)[:, :nx].ravel()
        F = np.stack([i, i + 1, i + nx + 2, i + nx + 1], 1)
        if hole is not None:
            cx = (V[F[:, 0], 0] + V[F[:, 2], 0]) / 2
            cy = (V[F[:, 0], 1] + V[F[:, 2], 1]) / 2
            hx0, hy0, hx1, hy1 = hole
            keep = ~((cx > hx0) & (cx < hx1) & (cy > hy0) & (cy < hy1))
            F = F[keep]
        if skirt:
            V[:, 2] -= 0.0
        return V, F

    def object(self, name, material, extent=None, step=None, hole=None, detail=None, collection=None):
        """The terrain as one smooth-shaded mesh. extent: square side (m) centred on 0; step: grid spacing.
        `hole` is shrunk by 1.5 steps so the mesh laid in it (a patch, the near ground) overlaps instead of leaving
        a crack of sky along the seam."""
        e = (extent or self.half * 2) / 2
        st = step or self.spacing
        if hole is not None:
            hole = (hole[0] + 1.5 * st, hole[1] + 1.5 * st, hole[2] - 1.5 * st, hole[3] - 1.5 * st)
        V, F = self._mesh(-e, -e, e, e, st, detail, hole)
        m = geo.Mesh()
        m.add((V, F, True))
        return m.to_object(name, material, collection)

    def far_object(self, name, material, inner, drop=0.0, collection=None):
        """The far field (dem_far.npy) out to the horizon, with a hole for the inner terrain (square side `inner`).
        Sunk by `drop` metres under the inner terrain's edge, which it meets under the haze."""
        f = getattr(self, 'far', None)
        if f is None:
            return None
        e = f.half
        h = inner / 2 - 3 * f.spacing
        V, F = f._mesh(-e, -e, e, e, f.spacing, None, (-h, -h, h, h))
        V[:, 2] -= drop
        m = geo.Mesh()
        m.add((V, F, True))
        return m.to_object(name, material, collection)

    def patch(self, name, material, rect, step=1.0, detail=None, collection=None):
        """A fine patch over rect=(x0, y0, x1, y1) (leave the same rect as `hole` in the big terrain)."""
        V, F = self._mesh(*rect, step, detail)
        m = geo.Mesh()
        m.add((V, F, True))
        return m.to_object(name, material, collection)


def scatter(dem, n, rect, seed, ok=None, min_gap=0.0, tries=20):
    """n points in rect (x0, y0, x1, y1) on the ground, kept where ok(x, y, z, slope) is True, at least min_gap apart."""
    R = rng('scatter', seed)
    pts = []
    x0, y0, x1, y1 = rect
    cand = n * tries
    X = R.uniform(x0, x1, cand)
    Y = R.uniform(y0, y1, cand)
    Z = dem.height(X, Y)
    S = dem.slope(X, Y)
    for x, y, z, s in zip(X, Y, Z, S):
        if ok is not None and not ok(x, y, z, s):
            continue
        if min_gap and pts:
            P = np.asarray(pts)
            if (np.hypot(P[:, 0] - x, P[:, 1] - y) < min_gap).any():
                continue
        pts.append((x, y, z))
        if len(pts) >= n:
            break
    return np.asarray(pts).reshape(-1, 3)


def olive_tree(seed, height=5.0):
    """-> (trunk piece, canopy piece): a gnarled split trunk and a clumped, wind-shaped canopy (olive grey-green)."""
    R = rng('olive', seed)
    tm = geo.Mesh()
    k = R.integers(2, 4)
    tops = []
    for i in range(k):
        a = 2 * math.pi * i / k + R.uniform(-.4, .4)
        lean = R.uniform(0.15, 0.4)
        h = height * R.uniform(0.35, 0.5)
        path = []
        for t in np.linspace(0, 1, 6):
            path.append((math.cos(a) * lean * h * t + R.normal(0, 0.05), math.sin(a) * lean * h * t + R.normal(0, .05),
                         h * t))
        tm.add(geo.tube(path, 0.18 * R.uniform(0.7, 1.1), 7), tint=R.uniform())
        tops.append(path[-1])
    cm = geo.Mesh()
    for tx, ty, tz in tops:
        for j in range(R.integers(3, 6)):
            r = height * R.uniform(0.13, 0.22)
            V, F, _ = geo.uv_sphere(r, 9, 6)
            V = V * [1, 1, 0.65] + R.normal(0, r * 0.08, V.shape)
            cm.add((V, F, True), at=(tx + R.normal(0, height * 0.12), ty + R.normal(0, height * 0.12),
                                     tz + R.uniform(0, height * 0.25)), tint=R.uniform())
    return tm, cm


def house(seed, w=None, d=None, h=None):
    """An Iron Age house of the hill country: rubble walls with mud plaster, flat roof of beams, brush and rolled
    earth with a low parapet, a courtyard notch and a door. -> geo.Mesh (local frame, ground at z=0)."""
    R = rng('house', seed)
    w = w or R.uniform(7, 12)
    d = d or R.uniform(8, 13)
    h = h or R.uniform(2.6, 3.4)
    m = geo.Mesh()
    t = 0.7
    cw = w * R.uniform(0.35, 0.5)                # courtyard (open, front half of one side)
    cd = d * R.uniform(0.35, 0.5)
    m.add(geo.chamfer_box(w, d - cd, h, 0.05), at=(0, cd / 2, h / 2), tint=R.uniform())
    m.add(geo.chamfer_box(w - cw, cd, h, 0.05), at=(cw / 2, -d / 2 + cd / 2, h / 2), tint=R.uniform())
    m.add(geo.chamfer_box(cw, t * 0.8, 1.6, 0.1), at=(-w / 2 + cw / 2, -d / 2 + 0.3, 0.8), tint=R.uniform())   # yard wall
    # parapet on the roof
    for (cx, cy, sx, sy) in ((0, d / 2 - 0.15, w, 0.3), (0, -d / 2 + cd + 0.15, w * 0.4, 0.3), (-w / 2 + 0.15, cd / 2, 0.3, d - cd),
                             (w / 2 - 0.15, 0, 0.3, d)):
        m.add(geo.chamfer_box(sx, sy, 0.45, 0.06), at=(cx, cy, h + 0.22), tint=R.uniform())
    return m


def instances(name, source, points, rz=None, scale=None, collection=None):
    """Linked copies of `source` (an object) at points [(x, y, z), ...] sharing its mesh: Cycles instances them."""
    import bpy
    obs = []
    coll = collection or bpy.context.scene.collection
    for i, p in enumerate(points):
        o = bpy.data.objects.new(f'{name}.{i:04d}', source.data)
        o.location = tuple(p)
        if rz is not None:
            o.rotation_euler = (0, 0, float(rz[i]))
        if scale is not None:
            o.scale = (float(scale[i]),) * 3
        coll.objects.link(o)
        obs.append(o)
    return obs
