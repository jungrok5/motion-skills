"""Small pure helpers: easing, seeded randomness, colour, json."""
import hashlib
import json
import math
import os

import numpy as np


def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


def lerp(a, b, t):
    return a + (b - a) * t


def smooth(t):
    t = clamp(t)
    return t * t * (3 - 2 * t)


def ease_io(t, p=2.2):
    """Ease in-out with power p (2 = quad, 3 = cubic)."""
    t = clamp(t)
    return 0.5 * (2 * t) ** p if t < 0.5 else 1 - 0.5 * (2 * (1 - t)) ** p


def ease_out(t, p=2.5):
    return 1 - (1 - clamp(t)) ** p


def ease_in(t, p=2.5):
    return clamp(t) ** p


def remap(x, a, b, c=0.0, d=1.0):
    return c + (d - c) * clamp((x - a) / (b - a) if b != a else 1.0)


def seed_of(*parts):
    """A stable 32-bit seed from any tags (never Python's hash(), which changes per process)."""
    h = hashlib.sha1('|'.join(str(p) for p in parts).encode()).digest()
    return int.from_bytes(h[:4], 'little')


def rng(*parts):
    return np.random.default_rng(seed_of(*parts))


def hex_lin(h):
    """'#rrggbb' sRGB -> linear (r, g, b)."""
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)


def col(c):
    if isinstance(c, str):
        return hex_lin(c)
    return tuple(c[:3])


def load_json(path, default=None):
    if not os.path.exists(path):
        return default
    with open(path) as fh:
        return json.load(fh)


def rot_z(v, a):
    c, s = math.cos(a), math.sin(a)
    v = np.asarray(v, float)
    out = v.copy()
    out[..., 0] = v[..., 0] * c - v[..., 1] * s
    out[..., 1] = v[..., 0] * s + v[..., 1] * c
    return out


def keys(t, pts, ease=smooth):
    """Piecewise value through key points [(t0, v0), (t1, v1), ...]; values may be tuples. Eased per segment."""
    if t <= pts[0][0]:
        return pts[0][1]
    for (a, va), (b, vb) in zip(pts, pts[1:]):
        if t <= b:
            u = ease((t - a) / (b - a)) if b > a else 1.0
            if isinstance(va, (tuple, list)):
                return tuple(x + (y - x) * u for x, y in zip(va, vb))
            return va + (vb - va) * u
    return pts[-1][1]
