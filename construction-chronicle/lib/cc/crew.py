"""People at work, as a time-lapse camera sees them.

A figure is a small rig (pelvis, spine, head, arms, legs) posed by joint angles in degrees and built from tapered
capsules, a tunic and a head cloth. Every angle has a limit (`LIMITS`, from the repository's body rules: knees bend
back only, elbows forward only, neck within 90° sideways / 45° forward and back); `check_pose` reports any angle
outside, and `figure()` refuses to build one. After the pose is applied the figure is dropped so its lowest point
(foot, or knee when kneeling) touches the ground: feet are planted, never floating or sunk.

A time-lapse does not show people walking: it shows them at a place for a while and then gone. `Crew` places
figures at work spots in short "exposures" (`dwell` days), each spot on its own phase so only a few change on any
frame, and nobody slides. Exposures cut in and out like a real time-lapse (a half-transparent figure renders as
speckle in a path tracer: LESSONS.md). Crowds that stand for one moment (a dedication) use
`Crew(live=True)`: everyone breathes and shifts weight a little.

Directions: a figure faces +y in its own frame; `rz` turns it (radians, counter-clockwise from +y).
"""
import math

import numpy as np

from . import geo
from .util import rng, seed_of

# metres, an adult of the Iron Age Levant (about 1.65 m)
BODY = dict(hip=0.86, spine=0.46, neck=0.09, head=0.21, shoulder=0.19, hipw=0.10, upper=0.29, fore=0.26, hand=0.08,
            thigh=0.42, shin=0.41, foot=0.22)

# degrees: (min, max)
LIMITS = dict(lean=(-20, 90), twist=(-45, 45), head=(-45, 45), head_yaw=(-80, 80),
              hip=(-30, 120), knee=(0, 150), sh_pitch=(-60, 180), sh_out=(-20, 170), elbow=(0, 150))

POSES = {
    #             lean twist head   L: hip knee shp sho elb    R: hip knee shp sho elb
    'stand':     dict(lean=3, head=-5, L=(0, 3, 5, 8, 10), R=(0, 3, 5, 8, 12)),
    'walk':      dict(lean=6, head=-5, L=(22, 8, -20, 8, 15), R=(-12, 18, 25, 8, 25)),
    'carry_head': dict(lean=0, head=0, L=(0, 3, 150, 25, 70), R=(6, 6, 150, 25, 70), load='head'),
    'carry_shoulder': dict(lean=8, head=10, L=(18, 10, 165, 10, 115), R=(-8, 14, -10, 10, 20), load='shoulder'),
    'haul':      dict(lean=38, head=-25, L=(55, 45, 70, 5, 10), R=(-15, 25, 60, 5, 15), rope=True),
    'push':      dict(lean=45, head=-30, L=(50, 35, 85, 10, 25), R=(-20, 15, 85, 10, 25)),
    'lever':     dict(lean=55, head=-20, L=(35, 25, 45, 10, 5), R=(10, 15, 50, 10, 5)),
    'lift':      dict(lean=35, head=-15, L=(80, 95, 30, 15, 5), R=(80, 95, 30, 15, 5)),
    'kneel':     dict(lean=25, head=-20, L=(90, 90, 40, 10, 40), R=(-5, 110, 35, 10, 45), kneel=True),
    'dress':     dict(lean=30, head=-30, L=(95, 100, 55, 12, 60), R=(5, 105, 65, 8, 75), kneel=True),
    'point':     dict(lean=2, head=0, L=(0, 3, 5, 10, 10), R=(5, 6, 95, 15, 5)),
    'praise':    dict(lean=-8, head=25, L=(0, 3, 160, 30, 15), R=(0, 3, 160, 30, 15)),
    'bow':       dict(lean=60, head=10, L=(70, 85, 20, 10, 30), R=(70, 85, 20, 10, 30)),
}

SIDES = ('hip', 'knee', 'sh_pitch', 'sh_out', 'elbow')


def check_pose(p):
    """-> list of 'joint=value outside (lo, hi)' for every angle outside LIMITS."""
    bad = []
    for k in ('lean', 'twist', 'head', 'head_yaw'):
        if k in p:
            lo, hi = LIMITS[k]
            if not lo <= p[k] <= hi:
                bad.append(f'{k}={p[k]} outside ({lo}, {hi})')
    for side in ('L', 'R'):
        for name, v in zip(SIDES, p.get(side, (0, 0, 0, 0, 0))):
            lo, hi = LIMITS[name]
            if not lo <= v <= hi:
                bad.append(f'{side}.{name}={v} outside ({lo}, {hi})')
    return bad


def _rx(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def _ry(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def _rz(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def joints(p, B=BODY):
    """Forward kinematics in the figure's frame (facing +y, z up, pelvis at hip height). -> dict of points."""
    r = math.radians
    J = {'pelvis': np.array([0, 0, B['hip']])}
    # leaning forward tips the chest towards +y: Rx(-a)·(0, 0, 1) = (0, sin a, cos a)
    torso = _rz(r(p.get('twist', 0))) @ _rx(-r(p.get('lean', 0)))
    up = torso @ np.array([0, 0, 1.0])
    J['chest'] = J['pelvis'] + up * B['spine']
    J['neck'] = J['chest'] + up * B['neck']
    head = torso @ _rz(r(p.get('head_yaw', 0))) @ _rx(-r(p.get('head', 0)))
    J['head'] = J['neck'] + head @ np.array([0, 0, B['head'] * 0.5])
    J['_head_R'] = head
    J['_torso'] = torso
    for side, sx in (('L', -1), ('R', 1)):
        hip, knee, shp, sho, elb = (r(v) for v in p.get(side, (0, 0, 0, 0, 0)))
        sh = J['chest'] + torso @ np.array([sx * B['shoulder'], 0, -0.03])
        # arm: hangs along -z; pitch raises it forward (towards +y), out raises it sideways (towards sx·x)
        arm = torso @ _ry(-sx * sho) @ _rx(shp)
        el = sh + arm @ np.array([0, 0, -B['upper']])
        fore = arm @ _rx(elb)
        wr = el + fore @ np.array([0, 0, -B['fore']])
        hd = wr + fore @ np.array([0, 0, -B['hand']])
        hp = J['pelvis'] + np.array([sx * B['hipw'], 0, 0])
        leg = _rx(hip)                       # hip flexion swings the thigh forward (+y)
        kn = hp + leg @ np.array([0, 0, -B['thigh']])
        shin = leg @ _rx(-knee)              # knee flexion folds the shin backwards (-y)
        an = kn + shin @ np.array([0, 0, -B['shin']])
        toe = an + np.array([0, B['foot'] * 0.75, -0.06])
        heel = an + np.array([0, -B['foot'] * 0.25, -0.06])
        J.update({side + '_sh': sh, side + '_el': el, side + '_wr': wr, side + '_hand': hd, side + '_hip': hp,
                  side + '_knee': kn, side + '_ankle': an, side + '_toe': toe, side + '_heel': heel})
    return J


def ground_drop(J, kneel=False):
    pts = [J['L_toe'], J['L_heel'], J['R_toe'], J['R_heel']]
    if kneel:
        pts += [J['L_knee'] - [0, 0, 0.05], J['R_knee'] - [0, 0, 0.05]]
    return min(p[2] for p in pts)


def _limb(m, a, b, r0, r1, tint, n=7):
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = b - a
    L = float(np.linalg.norm(d))
    if L < 1e-6:
        return
    V, F, _ = geo.cylinder(r0, L, n, True, r1)
    z = d / L
    x = np.cross([0, 0, 1.0], z) if abs(z[2]) < 0.99 else np.array([1.0, 0, 0])
    x /= np.linalg.norm(x)
    y = np.cross(z, x)
    R = np.stack([x, y, z], 1)
    m.add((V @ R.T, F, True), at=a, tint=tint)


def figure(pose='stand', cloth=0.6, skin=0.1, seed=0, override=None, load_tint=0.5, body=None):
    """-> (geo.Mesh piece V, F, smooth) of one posed figure, feet (or knees) on z = 0. tint: skin parts 0..0.25,
    cloth parts 0.3..1 (the crew material maps them)."""
    p = dict(POSES[pose] if isinstance(pose, str) else pose)
    if override:
        p.update(override)
    bad = check_pose(p)
    if bad:
        raise ValueError(f'pose {pose}: ' + '; '.join(bad))
    R = rng('fig', seed)
    B = dict(BODY if body is None else body)
    k = R.uniform(0.94, 1.05)
    B = {kk: v * k for kk, v in B.items()}
    J = joints(p, B)
    J['_B'] = B
    m = geo.Mesh()
    sk = skin + R.uniform(-0.08, 0.08)
    cl = cloth
    T = J['_torso']
    # tunic: a tapered tube from the chest to the knees, following the torso
    knee_mid = (J['L_knee'] + J['R_knee']) / 2
    hem = J['pelvis'] + (knee_mid - J['pelvis']) * 0.9
    _limb(m, hem, J['pelvis'], 0.2, 0.15, cl, 10)
    _limb(m, J['pelvis'], J['chest'], 0.15, 0.17, cl, 10)
    _limb(m, J['chest'] - T @ [0, 0, 0.02], J['neck'], 0.17, 0.07, cl, 10)
    # head and head cloth
    hc = J['head']
    V, F, _ = geo.uv_sphere(B['head'] * 0.5, 10, 7)
    m.add((V * [0.92, 1.0, 1.08], F, True), at=hc, tint=sk)
    V, F, _ = geo.uv_sphere(B['head'] * 0.56, 10, 6)
    m.add((V * [0.98, 1.02, 0.7], F, True), at=hc + J['_head_R'] @ [0, -0.015, 0.04], tint=min(1, cl + 0.15))
    for side in ('L', 'R'):
        _limb(m, J[side + '_sh'], J[side + '_el'], 0.055, 0.045, cl, 7)              # sleeve
        _limb(m, J[side + '_el'], J[side + '_wr'], 0.04, 0.032, sk, 7)
        _limb(m, J[side + '_wr'], J[side + '_hand'], 0.035, 0.028, sk, 6)
        _limb(m, J[side + '_hip'], J[side + '_knee'], 0.075, 0.055, sk, 7)
        _limb(m, J[side + '_knee'], J[side + '_ankle'], 0.05, 0.035, sk, 7)
        _limb(m, J[side + '_heel'] + [0, 0, 0.03], J[side + '_toe'] + [0, 0, 0.02], 0.04, 0.03, 0.22, 6)  # sandal
    load = p.get('load')
    if load == 'head':
        m.add(geo.chamfer_box(0.42, 0.32, 0.22, 0.03), at=hc + [0, 0, B['head'] * 0.6 + 0.11], tint=load_tint)
    elif load == 'shoulder':
        m.add(geo.chamfer_box(0.5, 0.34, 0.3, 0.03), at=J['L_sh'] + [-0.05, 0, 0.2], tint=load_tint)
    V, loops, counts, smooth, tint = m.arrays()
    dz = ground_drop(J, p.get('kneel', False))
    V = V - [0, 0, dz]
    faces, o = [], 0
    for c in counts:
        faces.append(list(loops[o:o + c]))
        o += c
    return V, faces, True, tint, J, dz


def piece(pose='stand', **kw):
    V, F, sm, tint, J, dz = figure(pose, **kw)
    return (V, F, sm), tint


class Crew:
    """Figures at work spots as time-lapse exposures.

    spots: [dict(at=(x, y, z) or a function T -> (x, y, z) (on a rising wall), rz=radians, poses=('haul', 'push'), T=(t_from, t_to), p=0.8), ...]
    dwell_s: how long one exposure lasts in seconds of film (default 1.0: a pose holds for a second whatever the
    days per frame); dwell: in story days instead.
    """

    def __init__(self, name, spots, material, dwell=None, fade=0.2, seed='crew', live=False, collection=None,
                 dwell_s=None):
        self.name, self.spots, self.material = name, spots, material
        self.dwell, self.fade, self.seed, self.live = dwell, fade, seed, live
        # seconds of film per exposure (screen time): steady whatever the days per frame. The default; `dwell` (days)
        # only when a pose must last a stretch of story time (check.py fails one under 10 frames)
        self.dwell_s = dwell_s if (dwell_s or dwell is not None) else 1.0
        self.collection = collection
        self.ob = None
        self._cache = {}

    def _fig(self, key, pose, cloth, seed, override=None):
        k = (key, pose, round(cloth, 3), seed, tuple(sorted((override or {}).items())) if override else None)
        if k not in self._cache:
            if len(self._cache) > 4000:          # bounded: a breathing crowd makes a new lean every frame
                self._cache.clear()
            V, F, sm, tint, J, dz = figure(pose, cloth=cloth, seed=seed, override=override)
            self._cache[k] = (V, F, tint)
        return self._cache[k]

    def mesh_at(self, T):
        m = geo.Mesh()
        alpha = []
        for i, sp in enumerate(self.spots):
            t0, t1 = sp.get('T', (-math.inf, math.inf))
            if not t0 <= T < t1:
                continue
            R0 = rng(self.seed, i)
            cloth = float(R0.uniform(0.3, 1.0))
            if self.live:
                pose = sp['poses'][0]
                ph = (T * 24 * 60 / 0.07 + R0.uniform(0, 100))          # a breath every ~4 s of story time
                base = dict(POSES[pose])
                lean = base.get('lean', 0) + 1.5 * math.sin(ph * 0.9 + R0.uniform(0, 6))
                ov = dict(lean=round(lean, 1))
                V, F, tint = self._fig(i, pose, cloth, int(R0.integers(1e6)), ov)
                a = 1.0
                dz = 0.006 * math.sin(ph)
            else:
                off = R0.uniform(0, 1)
                if self.dwell_s:
                    from .build import CLOCK
                    x = CLOCK['sec'] / (self.dwell_s * sp.get('dwell', 1.0)) + off
                else:
                    x = T / (self.dwell * sp.get('dwell', 1.0)) + off
                slot = math.floor(x)
                ph = x - slot
                R = rng(self.seed, i, slot)
                if R.uniform() > sp.get('p', 0.75):
                    continue
                pose = sp['poses'][int(R.integers(len(sp['poses'])))]
                V, F, tint = self._fig(i, pose, cloth, int(R.integers(1e6)))
                a = 1.0          # see LESSONS: a half-transparent figure path-traces as speckle; exposures cut
                dz = 0.0
                jit = R.uniform(-0.6, 0.6, 2) * sp.get('spread', 1.0)
            rz = sp.get('rz', 0.0) + (0 if self.live else float(R.uniform(-0.5, 0.5)) * sp.get('turn', 1.0))
            base_at = sp['at'](T) if callable(sp['at']) else sp['at']
            at = np.asarray(base_at, float) + ([*jit, 0] if not self.live else [0, 0, dz])
            idx = m.add((V, F, True), at=at, rz=rz)
            m.T[-1] = tint
            alpha.append(np.full(len(V), a, np.float32))
        return m, (np.concatenate(alpha) if alpha else np.zeros(0, np.float32))

    def update(self, T):
        m, alpha = self.mesh_at(T)
        if self.ob is None:
            self.ob = geo.Mesh().to_object(self.name, self.material, self.collection)
        geo.write(self.ob.data, *m.arrays(), extra={'alpha': alpha})
        return self.ob


# ---------------------------------------------------------------- people who move (screen time)
GAIT_STEPS = 12
STRIDE = 1.30          # metres per full cycle (two steps) of the walk; haul and carry take shorter steps
GAITS = {
    #        base pose       hip swing  hip bias  knee lift  arm swing  stride
    'walk':  ('walk',        24,        0,        38,        22,        1.30),
    'haul':  ('haul',        22,        22,       40,        0,         0.95),
    'carry': ('carry_head',  20,        0,        34,        0,         1.10),
    'push':  ('push',        20,        25,       42,        0,         0.90),
}


def gait_pose(kind, phase):
    """A pose of a walk cycle at phase 0..1: the legs swing opposite (hip), the swinging leg's knee lifts, the arms
    swing against the legs (walk) or hold the load (haul, carry, push). Inside LIMITS at every phase."""
    base, A, bias, kl, arm, _ = GAITS[kind]
    p = dict(POSES[base])
    a = 2 * math.pi * phase
    sL, sR = math.sin(a), -math.sin(a)
    def leg(prev, sw, lift):
        hip = bias + A * sw
        knee = 6 + kl * max(0.0, lift)
        return (round(max(-25, min(115, hip)), 1), round(max(2, min(140, knee)), 1), *prev[2:])
    L, R = list(p['L']), list(p['R'])
    L = leg(L, sL, math.cos(a))
    R = leg(R, sR, -math.cos(a))
    if arm:
        L = (L[0], L[1], round(-arm * sL * 0.9, 1), L[3], L[4])
        R = (R[0], R[1], round(-arm * sR * 0.9, 1), R[3], R[4])
    p['L'], p['R'] = L, R
    p['lean'] = p.get('lean', 0) + 1.5 * math.cos(2 * a)
    return p


_GAIT_CACHE = {}


def gait_figure(kind, phase, cloth=0.6, seed=0):
    """-> (V, F, tint) of a walker at a phase of its cycle, quantised to GAIT_STEPS (cached)."""
    q = int(round((phase % 1.0) * GAIT_STEPS)) % GAIT_STEPS
    k = (kind, q, round(cloth, 2), seed)
    if k not in _GAIT_CACHE:
        V, F, sm, tint, J, dz = figure(gait_pose(kind, q / GAIT_STEPS), cloth=cloth, seed=seed)
        _GAIT_CACHE[k] = (V, F, tint)
    return _GAIT_CACHE[k]


def _along(P, s):
    """Point and heading at distance s along a polyline P (N, 3)."""
    seg = np.diff(P, axis=0)
    L = np.hypot(seg[:, 0], seg[:, 1])
    cum = np.r_[0, np.cumsum(L)]
    s = min(max(s, 0.0), cum[-1] - 1e-6)
    i = int(np.searchsorted(cum, s, side='right') - 1)
    u = (s - cum[i]) / max(L[i], 1e-9)
    return P[i] + seg[i] * u, math.atan2(seg[i][1], seg[i][0]), cum[-1]


class Walkers:
    """People who walk a path in screen time: carriers between the yard and the ramp, gangs hauling sledges.

    routes: [dict(path=[(x, y, z), ...] or a function T -> that list, n=people, gait='walk'|'carry'|'haul'|'push',
              speed=m/s of film, T=(t_from, t_to), loop='pingpong'|'loop', spacing=m between people, gait_back=...)]
    A walker's legs turn over at speed / stride, so a planted foot holds still on the ground while the body passes
    over it (feet do not slide). On a ping-pong route a carrier walks out loaded and back empty (`gait_back`)."""

    def __init__(self, name, routes, material, seed='walkers', collection=None):
        self.name, self.routes, self.material, self.seed, self.collection = name, routes, material, seed, collection
        self.ob = None

    def mesh_at(self, T):
        from .build import CLOCK
        t = CLOCK['sec']
        m = geo.Mesh()
        for ri, r in enumerate(self.routes):
            t0, t1 = r.get('T', (-math.inf, math.inf))
            if not t0 <= T < t1:
                continue
            P = np.asarray(r['path'](T) if callable(r['path']) else r['path'], float)
            if len(P) < 2:
                continue
            _, _, L = _along(P, 0)
            sp = r.get('speed', 1.4)
            for k in range(r.get('n', 1)):
                R = rng(self.seed, ri, k)
                cloth = float(R.uniform(0.3, 1.0))
                fs = int(R.integers(1e6))
                gap = r.get('spacing')
                start = (k * gap) if gap is not None else R.uniform(0, 2 * L)
                d = t * sp + start + R.uniform(0, 0.3)
                back = False
                if r.get('loop', 'pingpong') == 'pingpong':
                    d = d % (2 * L)
                    if d > L:
                        d, back = 2 * L - d, True
                else:
                    d = d % L
                pos, head, _ = _along(P, d)
                if back:
                    head += math.pi
                kind = r.get('gait_back', r.get('gait', 'walk')) if back else r.get('gait', 'walk')
                stride = GAITS[kind][5]
                phase = (t * sp) / stride + R.uniform(0, 1)
                V, F, tint = gait_figure(kind, phase, cloth, fs)
                side = r.get('side', 0.0) * (1 if k % 2 else -1)
                off = np.array([-math.sin(head), math.cos(head), 0]) * side
                m.add((V, F, True), at=pos + off, rz=head - math.pi / 2)
                m.T[-1] = tint
        return m

    def update(self, T):
        m = self.mesh_at(T)
        if self.ob is None:
            self.ob = geo.Mesh().to_object(self.name, self.material, self.collection)
        V, loops, counts, smooth, tint = m.arrays()
        geo.write(self.ob.data, V, loops, counts, smooth, tint, extra={'alpha': np.ones(len(V), np.float32)})
        return self.ob


def crew_material(name='crew'):
    """Skin (tint 0..0.25) and undyed / faded cloth (0.3..1), with `alpha` for the time-lapse fade."""
    from . import mat
    g = mat.G(name)
    t = g.attr('tint')
    c = g.ramp(t, [(0.0, '#5c3b26'), (0.12, '#8a5c3c'), (0.24, '#a8754f'), (0.3, '#6d5a43'), (0.45, '#a8916e'),
                   (0.6, '#cbb894'), (0.72, '#e2d8c2'), (0.82, '#8c4a32'), (0.9, '#4f5a6a'), (1.0, '#d9cdb2')])
    b = g.bsdf(c, 0.85, spec=0.3)
    a = g.attr('alpha')
    tr = g.n('ShaderNodeBsdfTransparent')
    mix = g.n('ShaderNodeMixShader', Fac=a)
    g.link(tr.outputs[0], mix.inputs[1])
    g.link(b.outputs[0], mix.inputs[2])
    g.link(mix.outputs[0], g.out.inputs['Surface'])
    return g.m
