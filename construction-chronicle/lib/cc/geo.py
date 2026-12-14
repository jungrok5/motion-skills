"""Meshes from numbers, in numpy. A `Mesh` accumulates pieces (each a block of vertices and polygons with a tint and
a smooth flag); `to_object` / `write` move it into Blender with foreach_set, fast enough to rebuild every frame.

Pieces return (V, F, smooth) in local coordinates; place them with `place(V, at, rz, rx, ry, s)`.
    chamfer_box(sx, sy, sz, b)   a dressed stone: every edge chamfered by b (the look of a sawn ashlar)
    boss_stone(sx, sy, sz, margin, boss)  a stone with a drafted margin and a raised boss on its +y face
    box, cylinder, lathe, prism, tube (a swept circle along a path: ropes, chains), uv_sphere, grid
"""
import math

import numpy as np

_CB = {}


def _chamfer_template():
    """24 vertices of a chamfered unit box as (sign, full-axis) and its 26 faces (6 faces, 12 chamfers, 8 corner
    triangles), found combinatorially and wound outward. Pure numpy (no bmesh), so it also runs outside Blender."""
    if 'f' in _CB:
        return _CB['s'], _CB['a'], _CB['f']
    signs, axes = [], []
    for ax in range(3):
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    signs.append((sx, sy, sz))
                    axes.append(ax)
    S, A = np.array(signs, float), np.array(axes)
    P = S * np.where(np.arange(3)[None, :] == A[:, None], 0.5, 0.35)
    groups = []
    for k in range(3):
        for sk in (-1, 1):
            groups.append(np.where((A == k) & (S[:, k] == sk))[0])
    for i in range(3):
        for j in range(i + 1, 3):
            for si in (-1, 1):
                for sj in (-1, 1):
                    groups.append(np.where(((A == i) | (A == j)) & (S[:, i] == si) & (S[:, j] == sj))[0])
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                groups.append(np.where((S == (sx, sy, sz)).all(1))[0])
    faces = []
    for g in groups:
        pts = P[g]
        c = pts.mean(0)
        n = c / np.linalg.norm(c)
        u = pts[0] - c
        u -= n * (u @ n)
        u /= np.linalg.norm(u)
        v = np.cross(n, u)
        ang = np.arctan2((pts - c) @ v, (pts - c) @ u)
        faces.append([int(x) for x in g[np.argsort(ang)]])
    _CB.update(s=S, a=A, f=faces)
    return S, A, faces


def chamfer_box(sx, sy, sz, b=0.02):
    s, a, f = _chamfer_template()
    half = np.array([sx, sy, sz]) / 2
    b = min(b, sx / 3, sy / 3, sz / 3)
    inset = np.where(np.arange(3)[None, :] == a[:, None], 0.0, b)
    V = s * (half[None, :] - inset)
    return V, f, False


def box(sx, sy, sz):
    V = np.array([[x, y, z] for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)]) * [sx, sy, sz]
    F = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]
    return V, F, False


def boss_stone(sx, sy, sz, margin=0.06, boss=0.04, b=0.012, face='+y'):
    """A drafted-margin ashlar: the dressed stone plus a raised, rougher boss inside a flat margin on one face."""
    V1, F1, _ = chamfer_box(sx, sy, sz, b)
    bw = max(sx - 2 * margin, sx * 0.4)
    bh = max(sz - 2 * margin, sz * 0.4)
    V2, F2, _ = chamfer_box(bw, boss * 2, bh, min(boss * 0.6, 0.03))
    V2 = V2 + [0, sy / 2, 0]
    if face == '-y':
        V2[:, 1] *= -1
        F2 = [f[::-1] for f in F2]
    return np.vstack([V1, V2]), F1 + [[i + len(V1) for i in f] for f in F2], False


def cylinder(r, h, n=24, caps=True, r2=None):
    r2 = r if r2 is None else r2
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    bot = np.stack([np.cos(a) * r, np.sin(a) * r, np.zeros(n)], 1)
    top = np.stack([np.cos(a) * r2, np.sin(a) * r2, np.full(n, h)], 1)
    V = np.vstack([bot, top])
    F = [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
    if caps:
        F.append(list(range(n))[::-1])
        F.append(list(range(n, 2 * n)))
    return V, F, True


def lathe(profile, n=32, cap_bottom=True, cap_top=True, a0=0.0, a1=2 * math.pi):
    """Revolve [(r, z), ...] (bottom to top) about z. Points with r == 0 are allowed at the ends."""
    full = abs(a1 - a0 - 2 * math.pi) < 1e-6
    m = n if full else n + 1
    a = np.linspace(a0, a1, m, endpoint=not full)
    P = np.asarray(profile, float)
    k = len(P)
    V = np.zeros((k * m, 3))
    for i, (r, z) in enumerate(P):
        V[i * m:(i + 1) * m] = np.stack([np.cos(a) * r, np.sin(a) * r, np.full(m, z)], 1)
    F = []
    for i in range(k - 1):
        for j in range(n):
            j2 = (j + 1) % m
            F.append([i * m + j, i * m + j2, (i + 1) * m + j2, (i + 1) * m + j])
    if full and cap_bottom and P[0][0] > 0:
        F.append(list(range(m))[::-1])
    if full and cap_top and P[-1][0] > 0:
        F.append(list(range((k - 1) * m, k * m)))
    return V, F, True


def prism(poly, z0, z1):
    """Extrude a counter-clockwise polygon [(x, y), ...] from z0 to z1."""
    P = np.asarray(poly, float)
    n = len(P)
    V = np.vstack([np.c_[P, np.full(n, z0)], np.c_[P, np.full(n, z1)]])
    F = [list(range(n))[::-1], list(range(n, 2 * n))]
    F += [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
    return V, F, False


def uv_sphere(r, nu=10, nv=6):
    prof = [(r * math.sin(math.pi * i / nv), -r * math.cos(math.pi * i / nv)) for i in range(nv + 1)]
    prof[0] = (0, -r)
    prof[-1] = (0, r)
    V, F, _ = lathe(prof, nu, False, False)
    return V, F, True


def tube(path, r, n=6):
    """A round section swept along a polyline [(x, y, z), ...]: ropes, chains, cords."""
    P = np.asarray(path, float)
    k = len(P)
    T = np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9
    up = np.array([0, 0, 1.0])
    V = []
    for i in range(k):
        t = T[i]
        a = np.cross(t, up if abs(t[2]) < 0.9 else np.array([1.0, 0, 0]))
        a /= np.linalg.norm(a)
        b = np.cross(t, a)
        for j in range(n):
            ang = 2 * math.pi * j / n
            V.append(P[i] + r * (math.cos(ang) * a + math.sin(ang) * b))
    F = [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j]
         for i in range(k - 1) for j in range(n)]
    return np.array(V), F, True


def grid(nx, ny, sx, sy, height=None):
    """A (nx+1)×(ny+1) grid centred on 0 with an optional height array of that shape (row = y, col = x)."""
    xs = np.linspace(-sx / 2, sx / 2, nx + 1)
    ys = np.linspace(-sy / 2, sy / 2, ny + 1)
    X, Y = np.meshgrid(xs, ys)
    Z = np.zeros_like(X) if height is None else np.asarray(height, float)
    V = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)
    i = np.arange((ny) * (nx + 1)).reshape(ny, nx + 1)[:, :nx].ravel()
    F = np.stack([i, i + 1, i + nx + 2, i + nx + 1], 1)
    return V, F, True


def place(V, at=(0, 0, 0), rz=0.0, rx=0.0, ry=0.0, s=1.0):
    """Scale, rotate (x, then y, then z, radians) and move local vertices."""
    V = np.asarray(V, float) * s
    if rx:
        c, sn = math.cos(rx), math.sin(rx)
        V = V @ np.array([[1, 0, 0], [0, c, sn], [0, -sn, c]])
    if ry:
        c, sn = math.cos(ry), math.sin(ry)
        V = V @ np.array([[c, 0, -sn], [0, 1, 0], [sn, 0, c]])
    if rz:
        c, sn = math.cos(rz), math.sin(rz)
        V = V @ np.array([[c, sn, 0], [-sn, c, 0], [0, 0, 1]])
    return V + np.asarray(at, float)


class Mesh:
    """Accumulates pieces. Each `add` is one part: returns its index. Attributes per vertex: tint (0..1, the shader's
    per-part variation), part (index)."""

    def __init__(self):
        self.V, self.F, self.S, self.T, self.ranges = [], [], [], [], []
        self.nv = 0

    def add(self, piece, at=(0, 0, 0), rz=0.0, rx=0.0, ry=0.0, s=1.0, tint=0.5, smooth=None):
        """piece: (V, F, smooth) or (V, F, smooth, tint per vertex) as returned by the builders or Mesh.piece()."""
        V, F, sm = piece[:3]
        if len(piece) > 3 and piece[3] is not None:
            tint = piece[3]
        V = place(V, at, rz, rx, ry, s)
        F = F.tolist() if isinstance(F, np.ndarray) else F
        self.V.append(V)
        self.F.append([[i + self.nv for i in f] for f in F])
        if smooth is None and not np.isscalar(sm):
            self.S.append(np.asarray(sm, bool))
        else:
            self.S.append(np.full(len(F), sm if smooth is None else smooth, bool))
        self.T.append(np.broadcast_to(np.asarray(tint, np.float32), (len(V),)).copy())
        self.ranges.append((self.nv, self.nv + len(V)))
        self.nv += len(V)
        return len(self.ranges) - 1

    def arrays(self):
        if not self.V:
            return np.zeros((0, 3)), np.zeros(0, int), np.zeros(0, int), np.zeros(0, bool), np.zeros(0, np.float32)
        V = np.vstack(self.V)
        faces = [f for blk in self.F for f in blk]
        counts = np.array([len(f) for f in faces], int)
        loops = np.fromiter((i for f in faces for i in f), int, counts.sum())
        return V, loops, counts, np.concatenate(self.S), np.concatenate(self.T)

    def piece(self):
        """Everything added so far as one piece (V, F, smooth per face, tint per vertex), to place again."""
        V, loops, counts, smooth, tint = self.arrays()
        F, p = [], 0
        for c in counts:
            F.append(loops[p:p + c].tolist())
            p += c
        return V, F, smooth, tint

    def to_object(self, name, material=None, collection=None):
        import bpy
        me = bpy.data.meshes.new(name)
        ob = bpy.data.objects.new(name, me)
        (collection or bpy.context.scene.collection).objects.link(ob)
        if material is not None:
            me.materials.append(material)
        write(me, *self.arrays())
        return ob


def write(me, V, loops, counts, smooth, tint, extra=None):
    """Replace a Blender mesh's geometry with numpy arrays (vertices, flat loop list, polygon sizes, smooth flags,
    per-vertex tint). Fast: no Python loop over faces."""
    me.clear_geometry()
    nv, nl, npoly = len(V), len(loops), len(counts)
    if nv:
        me.vertices.add(nv)
        me.vertices.foreach_set('co', np.asarray(V, np.float32).ravel())
        me.loops.add(nl)
        me.loops.foreach_set('vertex_index', np.asarray(loops, np.int32))
        me.polygons.add(npoly)
        starts = np.zeros(npoly, np.int32)
        if npoly > 1:
            starts[1:] = np.cumsum(counts)[:-1]
        me.polygons.foreach_set('loop_start', starts)
        me.update(calc_edges=True)
        me.polygons.foreach_set('use_smooth', np.asarray(smooth, bool))
    attrs = {'tint': tint}
    if extra:
        attrs.update(extra)
    for k, arr in attrs.items():
        if k in me.attributes:
            me.attributes.remove(me.attributes[k])
        a = me.attributes.new(k, 'FLOAT', 'POINT')
        if nv:
            a.data.foreach_set('value', np.asarray(arr, np.float32))
    me.update()
    return me
