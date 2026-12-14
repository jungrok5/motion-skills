"""The chronicle and its shots.

A project has `chronicle.py` defining FILM:

    FILM = dict(
        title='THE FIRST TEMPLE', place='JERUSALEM', span='c. 966 – 959 BCE',
        fps=24, size=(1280, 720), out_size=(1920, 1080), seed=7,
        site=dict(lat=31.778, lon=35.235),        # the sun is computed for this place
        day0_doy=118,                             # day of the year of story day 0 (for the sun)
        credit='github.com/jungrok5/motion-skills',
        look=dict(...),                            # finish settings, see finish.DEFAULT_LOOK
        shots=[dict(id='s01_floor', frames=192, T=(-2400, -2380), hour=(6.2, 7.0),
                    caption=dict(year='c. 975 BCE', line='MOUNT MORIAH · THE THRESHING FLOOR OF ARAUNAH'),
                    look=dict(exposure=...)), ...])

Story time T is in days from day 0 (the day the sources date the start). A shot covers T0 -> T1 over its frames (a
time-lapse: an hour, a season or years in a few seconds) and the hour of the day hour0 -> hour1. `shots/<id>.py`
defines build(s): it makes the set (usually `s.model()`, the building from model.py, plus what only this shot needs),
the camera move and anything per frame. The frame is a function of its number only.
"""
import importlib.util
import math
import os
import sys

from . import scene as S
from .util import ease_io, keys, rng, smooth, clamp


def _load(path, name):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class Chronicle:
    def __init__(self, root):
        self.root = os.path.abspath(root)
        if self.root not in sys.path:
            sys.path.insert(0, self.root)
        self.cfg = _load(os.path.join(self.root, 'chronicle.py'), 'chronicle').FILM
        self.shots = self.cfg['shots']
        start = 1
        for s in self.shots:
            s['start'] = start
            start += s['frames']
        self.total = start - 1

    def shot(self, sid):
        for s in self.shots:
            if s['id'] == sid or s['id'].split('_')[0] == sid:
                return s
        raise KeyError(f'no shot {sid}; shots: {[s["id"] for s in self.shots]}')

    def at(self, g):
        """global frame (1-based) -> (shot, local frame)"""
        for s in self.shots:
            if s['start'] <= g < s['start'] + s['frames']:
                return s, g - s['start'] + 1
        raise IndexError(g)

    def out(self, *p):
        d = os.path.join(self.root, 'out', *p)
        os.makedirs(os.path.dirname(d) if '.' in os.path.basename(d) else d, exist_ok=True)
        return d


class Shot:
    """What a shot script sees. Local frames run 1..n."""

    def __init__(self, chron, cfg, quality='final', spp=None, scale=None):
        self.c, self.cfg = chron, cfg
        self.id = cfg['id']
        self.n = cfg['frames']
        self.scene = S.reset()
        self.q = S.setup(self.scene, tuple(chron.cfg.get('size', (1280, 720))), quality, spp, scale)
        self.updates = []
        self.tracked = []
        self.cam = None
        self._move = None
        self.sky = None
        self._model = None
        self.T0, self.T1 = cfg.get('T', (0, 0))
        self.h0, self.h1 = cfg.get('hour', (10, 10))
        self.time_ease = cfg.get('time_ease', 'linear')
        self.meta = {}

    # --- clocks
    def u(self, f):
        """0..1 through the shot"""
        return (f - 1) / max(1, self.n - 1)

    def T(self, f):
        u = self.u(f)
        if self.time_ease == 'io':
            u = ease_io(u, 1.6)
        elif callable(self.time_ease):
            u = self.time_ease(u)
        return self.T0 + (self.T1 - self.T0) * u

    def hour(self, f):
        return self.h0 + (self.h1 - self.h0) * self.u(f)

    def rng(self, *tag):
        return rng(self.c.cfg.get('seed', 0), self.id, *tag)

    # --- set
    def model(self, **kw):
        """Build the project's model.py (the building as a function of T) into this shot and track it."""
        if self._model is None:
            mod = _load(os.path.join(self.c.root, 'model.py'), 'model')
            self._model = mod.build(self, **kw)
        return self._model

    def track(self, *things):
        """Objects with update(T): Batches, Dynamics, the model. Updated every frame before the shot's own updates."""
        self.tracked.extend(things)
        return things[0] if len(things) == 1 else things

    def every_frame(self, fn):
        """fn(s, f, T) after the tracked things, every frame."""
        self.updates.append(fn)
        return fn

    def daylight(self, strength=0.3, sun=4.5, dust=2.0, fixed=None, **kw):
        """Physical sky and a sun lamp placed by the site's latitude, the story day and the shot's hour.
        fixed=(elevation, azimuth) pins the sun (night shots, studio-like inserts). A shot's `sun_day` (a story day)
        holds the season while T runs, so years pass without the light flickering through winters."""
        self.sky = S.Sky(self.scene, strength=strength, sun_w=sun, dust=dust, **kw)
        site = self.c.cfg.get('site', dict(lat=0, lon=0))
        doy0 = self.c.cfg.get('day0_doy', 172)

        def sun_update(s, f, T):
            if fixed:
                el, az = fixed
            else:
                day = s.cfg.get('sun_day', T)
                el, az = S.sun_position(site['lat'], site['lon'], (doy0 + day) % 365.25, s.hour(f))
            s.sky.set(el, az)
            s.meta['sun'] = (el, az)
        self.updates.insert(0, sun_update)
        return self.sky

    def camera(self, lens=35.0, sensor=36.0, clip=(0.05, 30000.0), fstop=None, focus=None):
        import bpy
        cd = bpy.data.cameras.new('cam')
        cd.lens, cd.sensor_width = lens, sensor
        cd.clip_start, cd.clip_end = clip
        if fstop:
            cd.dof.use_dof = True
            cd.dof.aperture_fstop = fstop
        self.cam = bpy.data.objects.new('cam', cd)
        self.scene.collection.objects.link(self.cam)
        self.scene.camera = self.cam
        self._focus = focus
        return self.cam

    def move(self, path, ease='io', lens=None, roll=None):
        """path: [(u, (x, y, z), (tx, ty, tz)), ...] key positions and targets through the shot (u 0..1), or a
        function (u, f) -> (pos, target). One eased move per shot is the grammar; ease 'io' | 'linear' | 'out'.
        lens: [(u, mm), ...] for a slow zoom; roll: [(u, degrees), ...]."""
        self._move = (path, ease, lens, roll)

    def _apply_camera(self, f):
        from mathutils import Vector
        path, ease, lens, roll = self._move
        u = self.u(f)
        ue = {'io': lambda x: ease_io(x, 1.8), 'linear': lambda x: x, 'out': lambda x: 1 - (1 - x) ** 2}[ease](u) \
            if isinstance(ease, str) else ease(u)
        if callable(path):
            pos, tgt = path(ue, f)
        else:
            pos = _spline([(k, p) for k, p, _ in path], ue)
            tgt = _spline([(k, t) for k, _, t in path], ue)
        self.cam.location = pos
        d = Vector(tgt) - Vector(pos)
        q = d.to_track_quat('-Z', 'Y')
        self.cam.rotation_mode = 'QUATERNION'
        if roll:
            from mathutils import Quaternion
            q = q @ Quaternion((0, 0, 1), math.radians(keys(ue, roll)))
        self.cam.rotation_quaternion = q
        if lens:
            self.cam.data.lens = keys(ue, lens)
        if self.cam.data.dof.use_dof:
            fd = self._focus(ue, f) if callable(self._focus) else (self._focus or d.length)
            self.cam.data.dof.focus_distance = fd
        self.meta['cam'] = (tuple(pos), tuple(tgt))

    def apply(self, f):
        """Put the world in its state at local frame f."""
        T = self.T(f)
        self.meta = dict(f=f, T=T)
        from . import build as _B
        fps = self.c.cfg.get('fps', 24)
        _B.set_clock(abs(self.T(f + 0.5) - self.T(f - 0.5)), (self.cfg['start'] + f - 1) / fps, fps)
        for t in self.tracked:
            t.update(T)
        for fn in self.updates:
            fn(self, f, T)
        if self._move:
            self._apply_camera(f)
        self.scene.frame_current = self.cfg['start'] + f - 1
        return T


def _spline(pts, u):
    """Catmull-Rom through key points [(u, (x, y, z)), ...] at parameter u (keys need not be evenly spaced)."""
    if len(pts) == 1:
        return pts[0][1]
    us = [p[0] for p in pts]
    P = [tuple(p[1]) for p in pts]
    if u <= us[0]:
        return P[0]
    if u >= us[-1]:
        return P[-1]
    i = max(k for k in range(len(us) - 1) if us[k] <= u)
    t = (u - us[i]) / (us[i + 1] - us[i])
    p0 = P[i - 1] if i > 0 else tuple(2 * a - b for a, b in zip(P[i], P[i + 1]))
    p1, p2 = P[i], P[i + 1]
    p3 = P[i + 2] if i + 2 < len(P) else tuple(2 * a - b for a, b in zip(P[i + 1], P[i]))
    t2, t3 = t * t, t * t * t
    return tuple(0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
                 for a, b, c, d in zip(p0, p1, p2, p3))


def load_shot(chron, sid, quality='final', spp=None, scale=None):
    cfg = chron.shot(sid)
    s = Shot(chron, cfg, quality, spp, scale)
    mod = _load(os.path.join(chron.root, 'shots', cfg['id'] + '.py'), 'shot_' + cfg['id'])
    mod.build(s)
    if s.cam is None:
        raise RuntimeError(f'{cfg["id"]}: build(s) made no camera (call s.camera and s.move)')
    return s
