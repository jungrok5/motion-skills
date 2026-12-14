"""The building as a function of story time T. A placeholder: a square stone tower with timber floors, built on
procedural ground over 120 days with a scaffold and a crew. Every size comes from research/measurements.json (U.m)
and every date from research/timeline.json; write the real building the same way, part by part, verse by verse.

    build(s, what=...) -> Model with .update(T), .P (named points for cameras); audit(M) -> measured sizes
"""
import math
import os

from cc import build as B, geo, mat, site, crew
from cc.units import Units
from cc.util import load_json, clamp

ROOT = os.path.dirname(os.path.abspath(__file__))


def phases():
    tl = load_json(os.path.join(ROOT, 'research', 'timeline.json'))
    return {p['name']: tuple(p['T']) for p in tl['phases']}


class Model:
    def __init__(self):
        self.things, self.P = [], {}

    def add(self, *t):
        self.things.extend(t)
        return t[0]

    def update(self, T):
        for t in self.things:
            t.update(T)


def build(s, what=('site', 'tower', 'works', 'crew')):
    U = Units.from_measurements(ROOT)
    ph = phases()
    M = Model()
    M.U = U
    w, h, t = U.m('tower.width'), U.m('tower.height'), U.m('wall.thick')
    wt0, wt1 = ph['walls']

    def wall_top(T):
        return h * clamp((T - wt0) / (wt1 - wt0))
    M.P.update(top=wall_top, centre=(0, 0, 0))
    if 'site' in what:
        try:
            dem = site.Dem.load(ROOT)          # scripts/fetch_site.py writes cache/site/ (datum: its centre)
        except FileNotFoundError:
            dem = site.Dem.procedural(3000, 10, 5, 40)
        dem.sculpt(lambda X, Y, Z: Z * (1 - (lambda w_: w_ * w_ * (3 - 2 * w_))(
            (1 - (X ** 2 + Y ** 2) ** 0.5 / 40).clip(0, 1))) - 0.05)
        dem.object('terrain', mat.terrain('ground'), extent=3000, step=8, hole=(-60, -60, 60, 60))
        dem.patch('terrain_near', mat.terrain('ground'), (-60, -60, 60, 60), step=0.8)
        M.dem = dem
    if 'tower' in what:
        walls = B.Batch('walls', mat.stone('stone'))
        half = w / 2 - t / 2
        corners = [(-half, -half), (half, -half), (half, half), (-half, half)]
        for k in range(4):
            a, b = corners[k], corners[(k + 1) % 4]
            B.ashlar_wall(walls, a, b, t, 0.0, h, wt0, wt1, course=U.m('course.height'), seed=f'w{k}',
                          skip=(lambda s_, z: abs(s_ - w / 2 + t / 2) < 0.6 and z < 2.1) if k == 0 else None)
        M.add(walls)
        floors = B.Batch('floors', mat.wood('timber'))
        f0, f1 = ph['floors']
        n = int(U.meas['floors.count']['value'])
        for i in range(1, n + 1):
            z = h * i / (n + 1)
            T_at = wt0 + (wt1 - wt0) * i / (n + 1) + 2
            B.beam_row(floors, (-half + 0.3, 0), (half - 0.3, 0), 8, w - t, 0.22, 0.22, z, T_at, T_at + (f1 - f0) / n * 0.3,
                       seed=f'f{i}')
        M.add(floors)
    if 'works' in what:
        sc = B.Batch('scaffold', mat.wood('poles', base='#8d7b62', dark='#5d5040', light='#ad9b80'))
        o = w / 2
        for k, (a, b) in enumerate((((-o, -o), (o, -o)), ((o, -o), (o, o)), ((o, o), (-o, o)), ((-o, o), (-o, -o)))):
            B.scaffold(sc, a, b, 0.0, wall_top, wt0, wt1, ph['strike'][0] + 3 * k, out=-1.0, seed=f'sc{k}')
        M.add(sc)
        pile = B.Batch('stockpile', mat.stone('stone_yard'))
        B.stockpile(pile, (14, -6), (6, 3), 40, stone=(1.0, 0.5, 0.4), birth=-10, until=(wt0, wt1))
        M.add(pile)
    if 'crew' in what:
        spots = [dict(at=(lambda T, x=x, y=y: (x, y, wall_top(T))), poses=('lever', 'kneel', 'lift', 'stand'), T=ph['walls'], p=0.8)
                 for x, y in ((-w / 2 + t / 2, -1), (w / 2 - t / 2, 1), (0.5, w / 2 - t / 2))]
        spots += [dict(at=(10 + k, -4 + 0.7 * k, 0.0), poses=('carry_shoulder', 'walk', 'stand', 'dress'), p=0.7) for k in range(6)]
        M.add(crew.Crew('crew', spots, crew.crew_material(), dwell=1.0))
    return M


def audit(M):
    """[(name, measured m, expected m)]: measured from the built geometry at completion."""
    U = M.U
    out = []
    for t in M.things:
        if getattr(t, 'name', '') == 'walls':
            c = t._arrays()
            V = c['V']
            out.append(('tower.width', V[:, 0].max() - V[:, 0].min(), U.m('tower.width')))
            out.append(('tower.height', V[:, 2].max() - V[:, 2].min(), U.m('tower.height')))
    return out


AUDIT_WHAT = ('tower',)
