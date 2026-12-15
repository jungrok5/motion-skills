"""The building as a function of story time.

Story time T is in days from the chronicle's day 0 (see film.py). Every part of the building is added to a `Batch`
with the day it is set in place (`birth`), optionally the day it is taken away (`death`: scaffolds, ramps, cords) and
how it arrives (`arrive`: an offset it travels from, over `arr` days, eased: a stone lowered onto its bed, a beam slid
along a wall). `Batch.update(T)` rewrites the Blender mesh with what exists at T. Nothing is stored between frames:
the picture at day T is the same whichever frame asks for it.

Generators that schedule parts in a building's real order:
    ashlar_wall   courses of dressed stones along a segment, laid course by course, stone by stone
    beams         a row of beams across a span (cedar roof beams, floor joists, ceiling)
    scaffold      poles and ledgers that rise with a wall and are struck when it is done
    ramp          an earth construction ramp that grows with the work and is cleared away
    cords         the plan pegged out on the ground before anything is built
"""
import math

import numpy as np

from . import geo
from .util import rng, ease_out, clamp

# Two clocks. Story time T (days) says what exists; screen time says how things move. A time-lapse runs days per
# frame, so a stone lowered over two days would land between two frames and simply appear: arrivals last at least
# ARRIVE_S seconds of film, sledges and walkers move in seconds of film. film.Shot.apply sets the clock each frame.
CLOCK = dict(rate=0.0, sec=0.0, fps=24)
ARRIVE_S = 0.5


def set_clock(rate, sec, fps=24):
    CLOCK.update(rate=float(rate), sec=float(sec), fps=fps)


def arrival_days(arr):
    """Story days an arrival lasts: its own `arr`, but never under ARRIVE_S seconds of film."""
    arr = np.asarray(arr, float)
    return np.where(arr > 0, np.maximum(arr, ARRIVE_S * CLOCK['fps'] * CLOCK['rate']), 0.0)


class Batch:
    def __init__(self, name, material=None, collection=None):
        self.name, self.material, self.collection = name, material, collection
        self.mesh = geo.Mesh()
        self.birth, self.death, self.arr, self.off, self.leave = [], [], [], [], []
        self.ob = None
        self._cache = None
        self.meta = []
        self.pop_ok = False         # True only for what is made in a moment (marks on the ground): check.py fails
                                    # parts that appear inside a shot without arriving

    def add(self, piece, at=(0, 0, 0), rz=0.0, rx=0.0, ry=0.0, s=1.0, tint=0.5, birth=0.0, death=math.inf,
            arrive=None, arr=None, smooth=None, tag=None, leave=None):
        """A part, set on day `birth`, taken away on `death`. Nothing pops by default: it arrives from `arrive`
        (default: lowered 0.6 m) over `arr` days, never under ARRIVE_S seconds of film (arr=None: just that), and
        leaves by `leave` (default: lifted 0.8 m) over ARRIVE_S before its death. arr=0 / leave=False make it
        appear / vanish at once: only for marks made in a moment, in a batch marked pop_ok (check.py)."""
        i = self.mesh.add(piece, at, rz, rx, ry, s, tint, smooth)
        if arrive is None:
            arrive = (0, 0, 0.6)
        if arr is None:
            arr = 1e-6
        if leave is None:
            leave = (0, 0, 0.8)
        elif leave is False:
            leave = (0, 0, 0)
        self.birth.append(birth)
        self.death.append(death)
        self.arr.append(arr)
        self.off.append(arrive)
        self.leave.append(leave)
        self.meta.append(tag)
        self._cache = None
        return i

    def __len__(self):
        return len(self.birth)

    def _arrays(self):
        if self._cache is None:
            V, loops, counts, smooth, tint = self.mesh.arrays()
            r = np.array(self.mesh.ranges, int).reshape(-1, 2)
            vpart = np.repeat(np.arange(len(r)), r[:, 1] - r[:, 0])
            fpart = vpart[loops[np.r_[0, np.cumsum(counts)[:-1]]]] if len(counts) else np.zeros(0, int)
            self._cache = dict(V=V, loops=loops, counts=counts, smooth=smooth, tint=tint, vpart=vpart, fpart=fpart,
                               birth=np.array(self.birth, float), death=np.array(self.death, float),
                               arr=np.array(self.arr, float), off=np.array(self.off, float).reshape(-1, 3),
                               leave=np.array(self.leave, float).reshape(-1, 3))
        return self._cache

    def visible(self, T):
        c = self._arrays()
        return (c['birth'] - arrival_days(c['arr']) <= T) & (T < c['death'])

    def count(self, T):
        return int(self.visible(T).sum())

    def object(self):
        if self.ob is None:
            self.ob = geo.Mesh().to_object(self.name, self.material, self.collection)
        return self.ob

    def update(self, T):
        """Write the mesh as it stands on day T."""
        c = self._arrays()
        ob = self.object()
        if not len(c['birth']):
            return ob
        vis = self.visible(T)
        arr = arrival_days(c['arr'])
        k0 = np.clip((c['birth'] - T) / np.maximum(arr, 1e-9), 0, 1)          # 1 at the start of the arrival, 0 set
        k = np.where(arr > 0, 1 - ease_out_arr(1 - k0), 0.0)
        off = c['off']
        hump = 0.25 * np.hypot(off[:, 0], off[:, 1]) * np.sin(np.pi * np.where(arr > 0, k0, 0.0))  # lifted over, not through
        d = off * k[:, None]
        d[:, 2] += hump
        lv = c['leave']
        if lv.any():
            dur = ARRIVE_S * CLOCK['fps'] * CLOCK['rate']
            kl = np.clip((T - (c['death'] - dur)) / max(dur, 1e-9), 0, 1) if dur > 0 else np.zeros(len(lv))
            kl = kl ** 2 * np.isfinite(c["death"])          # eased in: picked up, then carried off
            d += lv * kl[:, None]
        vm = vis[c['vpart']]
        fm = vis[c['fpart']]
        newidx = np.cumsum(vm) - 1
        V = c['V'][vm] + d[c['vpart']][vm]
        lm = np.repeat(fm, c['counts'])
        loops = newidx[c['loops'][lm]]
        geo.write(ob.data, V, loops, c['counts'][fm], c['smooth'][fm], c['tint'][vm])
        return ob


def ease_out_arr(u):
    return 1 - (1 - np.clip(u, 0, 1)) ** 3


def schedule(n, t0, t1, jitter=0.0, seed=None):
    """n birth days spread evenly over [t0, t1] in order, with optional seeded jitter (fraction of the step)."""
    if n <= 0:
        return np.zeros(0)
    t = np.linspace(t0, t1, n, endpoint=n == 1) if n > 1 else np.array([t0])
    if jitter and n > 1:
        step = (t1 - t0) / n
        t = t + rng('sched', seed, n).uniform(-jitter, jitter, n) * step
    return np.sort(t)


def ashlar_wall(batch, p0, p1, thick, z0, z1, t0, t1, course=0.55, length=(0.9, 1.8), seed='wall', bevel=0.015,
                boss=None, arr=2.0, lift=0.0, both_faces=True, gap=0.004, skip=None, tint=(0.25, 0.75), openings=None,
                slide=1.3):
    """Dressed stones in running bond along p0 -> p1 (plan points, metres), base z0 to top z1, laid course by course
    between days t0 and t1. `boss=(margin, depth)` gives the outer face a drafted margin and boss. The wall is two
    leaves of stones through its thickness when thicker than 1.2 m (headers every few stones), as real thick walls
    are. `openings=[(s0, s1, za, zb), ...]` are doors and windows: stones are cut at their jambs (s0, s1: distances
    along the wall) in the courses whose middle lies between za and zb, as a mason cuts them, so an opening has
    straight sides. `skip(s, z)` -> True drops a whole stone (rough gaps; prefer openings). Each stone is levered in
    from `slide` metres out from the outer face on a low arc, at its course (`lift` 0: a time-lapse sets dozens of
    stones a frame, and a lift leaves a cloud of stones in the air), eased, in screen time.
    Returns the number of stones."""
    R = rng(seed)
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
    d = p1 - p0
    L = float(np.hypot(*d))
    ang = math.atan2(d[1], d[0])
    nc = max(1, int(round((z1 - z0) / course)))
    ch = (z1 - z0) / nc
    leaves = 2 if (both_faces and thick > 1.2) else 1
    stones = []
    for ci in range(nc):
        z = z0 + ch * (ci + 0.5)
        for leaf in range(leaves):
            depth = thick / leaves
            off_y = (leaf - (leaves - 1) / 2) * depth
            s = -R.uniform(0, length[1]) if (ci + leaf) % 2 else -R.uniform(0, length[0])
            while s < L:
                ln = R.uniform(*length)
                a, b = max(s, 0.0), min(s + ln, L)
                pieces = [(a, b)]
                for (o0, o1, za, zb) in (openings or ()):
                    if za < z < zb:
                        nxt = []
                        for (pa, pb) in pieces:
                            if pb <= o0 or pa >= o1:
                                nxt.append((pa, pb))
                                continue
                            if pa < o0:
                                nxt.append((pa, o0))
                            if pb > o1:
                                nxt.append((o1, pb))
                        pieces = nxt
                for (pa, pb) in pieces:
                    if pb - pa > 0.12:
                        mid = (pa + pb) / 2
                        if not (skip and skip(mid, z)):
                            stones.append((ci, leaf, pa, pb, z, off_y, depth))
                s += ln
    order = sorted(range(len(stones)), key=lambda i: (stones[i][0], stones[i][2], stones[i][1]))
    times = schedule(len(stones), t0, t1)
    n = 0
    for k, i in enumerate(order):
        ci, leaf, a, b, z, off_y, depth = stones[i]
        sx = (b - a) - gap
        sy = depth - gap
        sz = ch - gap
        mid = (a + b) / 2
        local = np.array([mid, off_y])
        c, sn = math.cos(ang), math.sin(ang)
        at = (p0[0] + local[0] * c - local[1] * sn, p0[1] + local[0] * sn + local[1] * c, z)
        outer = leaf == leaves - 1
        if boss and outer:
            piece = geo.boss_stone(sx, sy, sz, boss[0], boss[1], bevel, face='+y')
        else:
            piece = geo.chamfer_box(sx, sy, sz, bevel)
        batch.add(piece, at, rz=ang, tint=R.uniform(*tint), birth=float(times[k]),
                  arrive=(-sn * slide, c * slide, lift), arr=arr,
                  tag=('stone', ci))
        n += 1
    return n


def beam_row(batch, start, end, n, length, w, h, z, t0, t1, seed='beams', bevel=0.012, arr=1.5,
             arrive=(0, 0, 0.8), tint=(0.3, 0.8), cyl=False):
    """n beams with centres evenly from `start` to `end` (plan points), each lying across that line, `length` long,
    w × h in section, underside at z. Laid in order between days t0 and t1."""
    R = rng(seed)
    s, e = np.asarray(start, float), np.asarray(end, float)
    d = e - s
    ang = math.atan2(d[1], d[0]) + math.pi / 2
    times = schedule(n, t0, t1)
    for i in range(n):
        p = s + d * (i / max(1, n - 1))
        if cyl:
            piece = geo.cylinder(w / 2, length, 10)
            V = piece[0]
            V = V[:, [2, 0, 1]] - [length / 2, 0, -w / 2]
            piece = (V, piece[1], True)
            batch.add(piece, (p[0], p[1], z), rz=ang, tint=R.uniform(*tint), birth=float(times[i]), arrive=arrive,
                      arr=arr)
        else:
            batch.add(geo.chamfer_box(length, w, h, bevel), (p[0], p[1], z + h / 2), rz=ang, tint=R.uniform(*tint),
                      birth=float(times[i]), arrive=arrive, arr=arr)


def scaffold(batch, p0, p1, z0, height_at, t0, t1, strike, out=0.9, bay=2.2, lift=1.6, pole=0.07, seed='scaf',
             tint=(0.2, 0.6), strike_days=12.0):
    """Timber scaffold along a wall face (p0 -> p1, offset `out` metres to the wall's left): standards every `bay`
    (struck from the top down over `strike_days` from `strike`, each piece lifted off)
    metres and ledgers every `lift` metres. A lift appears when the wall reaches it (`height_at(T)` gives the wall's
    top on day T, searched between t0 and t1), and everything is struck on day `strike`. Poles are slightly
    irregular (hand-cut timber)."""
    R = rng(seed)
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
    d = p1 - p0
    L = float(np.hypot(*d))
    u = d / L
    nrm = np.array([-u[1], u[0]])
    ts = np.linspace(t0, t1, 200)
    hs = np.array([height_at(t) for t in ts])

    def when(h):
        k = np.searchsorted(hs, h)
        return float(ts[min(k, len(ts) - 1)])

    top = hs.max() + 1.0
    nb = max(1, int(L / bay))
    xs = np.linspace(0, L, nb + 1)
    for row, o in enumerate((out, out + 1.1)):
        for x in xs:
            base = p0 + u * x + nrm * o
            for k in range(int(top / lift) + 1):
                z = z0 + k * lift
                piece = geo.cylinder(pole * R.uniform(0.85, 1.15), lift + 0.3, 6, True)
                batch.add(piece, (base[0] + R.normal(0, .02), base[1] + R.normal(0, .02), z), rx=R.normal(0, .01),
                          ry=R.normal(0, .01), tint=R.uniform(*tint), birth=when(k * lift),
                          death=strike + strike_days * (1 - k * lift / top), arrive=(0, 0, 0.6), arr=1.0)
        for k in range(1, int(top / lift) + 1):
            z = z0 + k * lift
            a = p0 + nrm * o
            V, F, _ = geo.cylinder(pole * 0.8, L, 6, True)
            V = V[:, [2, 0, 1]]
            batch.add((V, F, True), (a[0], a[1], z), rz=math.atan2(u[1], u[0]), tint=R.uniform(*tint),
                      birth=when(k * lift), death=strike + strike_days * (1 - k * lift / top), arrive=(0, 0, 0.5),
                      arr=1.0)
    for k in range(1, int(top / lift) + 1):             # planks across the two rows
        for x in xs[:-1]:
            m = p0 + u * (x + bay / 2) + nrm * (out + 0.55)
            batch.add(geo.chamfer_box(bay * 0.95, 1.3, 0.05, 0.01), (m[0], m[1], z0 + k * lift + 0.08),
                      rz=math.atan2(u[1], u[0]), tint=R.uniform(*tint), birth=when(k * lift) + 0.5,
                      death=strike + strike_days * (1 - k * lift / top) - 0.3, arrive=(0, 0, 0.4), arr=1.0)


def ramp_mesh(p0, p1, width, h, spread=1.4):
    """An earth construction ramp from the ground at p0 up to height h at p1 (plan points), `width` wide on top, its
    sides falling at about the angle of repose (`spread` metres out per metre of height)."""
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
    d = p1 - p0
    u = d / (np.hypot(*d) + 1e-9)
    n = np.array([-u[1], u[0]])
    w, s = width / 2, width / 2 + spread * h
    P = [(p0 - n * w, 0), (p0 + n * w, 0), (p1 + n * w, h), (p1 - n * w, h), (p1 - n * s, 0), (p1 + n * s, 0)]
    V = np.array([[p[0], p[1], z] for p, z in P], float)
    F = [[0, 1, 2, 3], [0, 3, 4], [1, 5, 2], [4, 3, 2, 5]]
    return V, F, False


class Dynamic:
    """An object whose whole mesh is a function of story time: `fn(T) -> geo.Mesh` (a ramp that grows, a crane
    that turns, a casting pit's glow, a crowd). Use for what is not a set of parts with birth days."""

    def __init__(self, name, fn, material=None, collection=None, alpha=False):
        self.name, self.fn, self.material, self.collection = name, fn, material, collection
        self.alpha = alpha          # write an `alpha` of 1 (the crew material reads it)
        self.ob = None

    def update(self, T):
        m = self.fn(T)
        if self.ob is None:
            self.ob = geo.Mesh().to_object(self.name, self.material, self.collection)
        arr = m.arrays()
        geo.write(self.ob.data, *arr, **({'extra': {'alpha': np.ones(len(arr[0]), np.float32)}} if self.alpha else {}))
        return self.ob


def cords(batch, segments, z, birth, death, r=0.006, peg=0.05, tint=0.5):
    """The plan pegged out with cords: each segment ((x0, y0), (x1, y1)) gets pegs at its ends and a taut cord."""
    for k, (a, b) in enumerate(segments):
        t = birth + k * 0.3
        batch.add(geo.tube([(a[0], a[1], z + 0.25), (b[0], b[1], z + 0.25)], r, 4), tint=tint, birth=t + 0.05,
                  death=death, arrive=(0, 0, 0.5))
        for p in (a, b):
            batch.add(geo.cylinder(peg / 2, 0.45, 6), (p[0], p[1], z - 0.15), tint=tint + 0.2, birth=t, death=death,
                      arrive=(0, 0, 0.35), leave=(0, 0, 0.45))


def stockpile(batch, center, size, n, stone=(1.4, 0.7, 0.6), birth=0.0, death=math.inf, seed='pile', rz=0.0,
              until=None, tint=(0.25, 0.75), boss=None):
    """Dressed stones stacked in a yard, waiting (they arrive from the quarry dressed: 1 Kings 6:7 for the temple).
    With `until=(t_start, t_end)` the pile is used up: the top stones go first, the last at t_end."""
    R = rng(seed)
    cx, cy = center
    nx = max(1, int(size[0] / (stone[0] + 0.1)))
    ny = max(1, int(size[1] / (stone[1] + 0.1)))
    placed = 0
    layer = 0
    items = []
    while placed < n:
        for j in range(ny):
            for i in range(nx):
                if placed >= n:
                    break
                x = cx + (i - (nx - 1) / 2) * (stone[0] + 0.1) + R.normal(0, 0.03)
                y = cy + (j - (ny - 1) / 2) * (stone[1] + 0.1) + R.normal(0, 0.03)
                items.append((x, y, layer))
                placed += 1
        layer += 1
    gone = schedule(len(items), *until) if until else None
    order = sorted(range(len(items)), key=lambda k: -items[k][2]) if until else range(len(items))
    for rank, k in enumerate(order):
        x, y, lay = items[k]
        piece = geo.boss_stone(*stone, boss[0], boss[1]) if boss else geo.chamfer_box(*stone, 0.02)
        dd = float(gone[rank]) if until else death
        batch.add(piece, (x, y, stone[2] * (lay + 0.5) + 0.01), rz=rz + R.normal(0, 0.02), tint=R.uniform(*tint),
                  birth=birth + lay * 1.5 + R.uniform(0, 1.0), death=dd, leave=(0, 0, 1.2), arrive=(0, 0, 0.8))
