"""Automatic checks for a chronicle project. Exit code 1 when anything fails.

    python3 <skill>/scripts/check.py                 # everything
    python3 <skill>/scripts/check.py --no-render     # structure, research, bodies, builds (no pictures)
    python3 <skill>/scripts/check.py --shots s07,s08

  structure    chronicle.py loads; every shot has shots/<id>.py with build(s); the film is 2:00-2:20 (warn otherwise);
               captions carry a year and a line; the title card is on the last shot only; the credit is set
  research     scripts/audit.py: every measurement has a source and grade, the model's measured sizes match them
  bodies       scripts/cast_sheet.py --check-only: every pose inside its joint limits, feet on the ground
  build        every shot builds, has a camera and a move, every mesh has a material, the camera stays above the
               ground, no unseeded randomness or wall-clock time in the project's code
  motion       everything moves, nothing pops: no part set inside a shot appears without arriving (`arr` > 0, or the
               batch is `pop_ok`: marks made in a moment), parts taken away inside a shot leave (`leave=`), people
               at work spots hold a pose for 10+ frames, and a construction shot with people has someone walking
               (crew.Walkers, works.HaulLine gangs)
  picture      tiny renders of each shot's first and last frame: not blank, not black, not burnt out; the world
               changes between them (a time-lapse that shows no time passing fails)
  determinism  the same frame rendered twice gives the same picture
  deliverables (when present) out/frames complete and one size; out/film.mp4 the film's length
"""
import glob
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _boot  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
FAIL, WARN = [], []


def fail(m):
    FAIL.append(m)
    print('  FAIL', m, flush=True)


def warn(m):
    WARN.append(m)
    print('  warn', m, flush=True)


def ok(m):
    print('  ok  ', m, flush=True)


def structure(chron):
    print('structure')
    shots = chron.shots
    total = sum(s['frames'] for s in shots)
    fps = chron.cfg.get('fps', 24)
    dur = total / fps
    (ok if 120 <= dur <= 140 else warn)(f'{len(shots)} shots, {total} frames, {dur:.1f} s (a film for social: 2:00-2:20)')
    W, H = chron.cfg.get('size', (1280, 720))
    if W % 2 or H % 2:
        fail(f'size {W}x{H} must be even')
    if not chron.cfg.get('credit'):
        fail('no credit line (the repo address goes on every frame)')
    for i, s in enumerate(shots):
        p = os.path.join(chron.root, 'shots', s['id'] + '.py')
        if not os.path.exists(p):
            fail(f'{s["id"]}: no shots/{s["id"]}.py')
            continue
        if not re.search(r'^def build\(s\)', open(p).read(), re.M):
            fail(f'{s["id"]}: shots/{s["id"]}.py has no build(s)')
        cap = s.get('caption')
        if cap and not (cap.get('year') and cap.get('line')):
            fail(f'{s["id"]}: a caption needs a year and a line')
        if s.get('title') and i != len(shots) - 1:
            fail(f'{s["id"]}: the title card goes on the last shot only')
        if s['frames'] < 48:
            warn(f'{s["id"]}: {s["frames"]} frames is under two seconds')
    if not shots[-1].get('title'):
        fail('the last shot has no title card')
    else:
        small = shots[-1]['title'].get('small') or ''
        if '©' not in small:
            fail('the title card has no © line')
    ok('structure read')


def code_rules(chron):
    bad = []
    for p in glob.glob(os.path.join(chron.root, '**', '*.py'), recursive=True):
        if '/out/' in p or '/cache/' in p:
            continue
        src = open(p).read()
        for pat, why in ((r'\brandom\.(random|randint|uniform|choice)\(', 'unseeded random'),
                         (r'np\.random\.(rand|randn|uniform|normal|choice)\(', 'unseeded numpy random'),
                         (r'time\.time\(\)', 'wall-clock time')):
            if re.search(pat, src):
                bad.append(f'{os.path.relpath(p, chron.root)}: {why}')
    for b in bad:
        fail(b)
    if not bad:
        ok('no unseeded randomness or wall-clock time')


def run(cmd, label):
    r = subprocess.run(cmd, capture_output=True, text=True)
    tail = (r.stdout + r.stderr).strip().splitlines()[-3:]
    (ok if r.returncode == 0 else fail)(f'{label}: ' + (' | '.join(tail) or 'no output'))


def builds(chron, ids, render):
    import numpy as np
    import bpy
    from cc.film import load_shot
    from cc import scene as S, exr, finish
    print('build' + (' + picture' if render else ''))
    det = None
    for sid in ids:
        try:
            s = load_shot(chron, sid, 'draft', 4, 0.2)
        except Exception as e:                                  # noqa: BLE001
            fail(f'{sid}: build failed: {type(e).__name__}: {e}')
            continue
        if not s._move:
            fail(f'{sid}: no camera move (s.move)')
        bare = [o.name for o in s.scene.objects if o.type == 'MESH' and not o.data.materials]
        if bare:
            fail(f'{sid}: meshes with no material: {bare[:5]}')
        motion(s, sid)
        dem = getattr(s._model, 'dem', None) if s._model else None
        pics = []
        for f in (1, s.n):
            s.apply(f)
            x, y, z = s.cam.location
            if dem is not None and abs(x) < 2500 and abs(y) < 2500 and z < float(dem.height(x, y)) + 0.3:
                fail(f'{sid}:{f}: camera below the ground ({z:.1f} m)')
            if render:
                p = chron.out('check', f'{sid}_{f:04d}.exr')
                S.render(s.scene, p, chron.cfg.get('seed', 0), s.cfg['start'] + f - 1)
                rgb, mist = exr.layers(p)
                L = {**finish.DEFAULT_LOOK, **chron.cfg.get('look', {}), **s.cfg.get('look', {})}
                L['out_size'] = (320, 180)
                im = np.asarray(finish.look(rgb, mist, L, 1.0, seed=1), float) / 255
                pics.append(im)
                m, hi = im.mean(), (im > 0.98).mean()
                if m < 0.04:
                    fail(f'{sid}:{f}: black (mean {m:.3f})')
                elif m > 0.92 or hi > 0.4:
                    fail(f'{sid}:{f}: burnt out (mean {m:.2f}, {hi:.0%} clipped)')
                elif im.std() < 0.02:
                    fail(f'{sid}:{f}: blank (no contrast)')
        if render and len(pics) == 2:
            d = np.abs(pics[0] - pics[1]).mean()
            (ok if d > 0.004 else fail)(f'{sid}: first and last frames differ by {d:.3f}')
            if det is None:
                p2 = chron.out('check', f'{sid}_det.exr')
                S.render(s.scene, p2, chron.cfg.get('seed', 0), s.cfg['start'] + s.n - 1)
                a2, _ = exr.layers(p2)
                b2, _ = exr.layers(chron.out('check', f'{sid}_{s.n:04d}.exr'))
                det = float(np.abs(a2 - b2).max())
                (ok if det < 1e-4 else fail)(f'determinism: {sid} last frame rendered twice differs by {det:.2g}')
        else:
            ok(f'{sid}: builds ({len([o for o in s.scene.objects if o.type == "MESH"])} meshes)')


def _things(objs):
    out, seen, stack = [], set(), list(objs)
    while stack:
        o = stack.pop()
        if id(o) in seen:
            continue
        seen.add(id(o))
        out.append(o)
        for attr in ('things', 'parts'):
            stack.extend(getattr(o, attr, None) or [])
    return out


def motion(s, sid):
    """The animation rules (SKILL.md: everything moves; nothing pops)."""
    from cc import build as B, crew as C
    objs = _things(s.tracked)
    Ta, Tb = s.T(1), s.T(s.n)
    T0, T1 = min(Ta, Tb), max(Ta, Tb)
    rates = [abs(s.T(f + 0.5) - s.T(f - 0.5)) for f in range(1, s.n + 1, max(1, s.n // 24))]
    fast = max(rates) if rates else 0.0
    born = 0
    bad = False
    for o in objs:
        if isinstance(o, B.Batch) and len(o):
            c = o._arrays()
            inside = (c['birth'] > T0) & (c['birth'] <= T1)
            born += int(inside.sum())
            if not o.pop_ok:
                pops = int((inside & (c['arr'] <= 0)).sum())
                if pops:
                    bad = True
                    fail(f"{sid}: {pops} parts of '{o.name}' appear without arriving (give them arrive= and arr=, "
                         f"or pop_ok for marks made in a moment)")
                gone = int(((c['death'] > T0) & (c['death'] <= T1) & ~c['leave'].any(1)).sum())
                if gone:
                    bad = True
                    fail(f"{sid}: {gone} parts of '{o.name}' vanish without leaving (give them leave=)")
        if isinstance(o, C.Crew) and not o.live and not o.dwell_s and o.dwell and fast > 0:
            fr = o.dwell / fast
            if fr < 10:
                bad = True
                fail(f"{sid}: '{o.name}' changes pose every {fr:.1f} frames (dwell_s, or a longer dwell)")
    people = any(isinstance(o, C.Crew) and not o.live for o in objs)
    walkers = any(isinstance(o, C.Walkers) or (isinstance(o, B.Dynamic) and o.alpha) for o in objs)
    if born and people and not walkers and T1 - T0 > 1:
        warn(f'{sid}: people at work but nobody walks (crew.Walkers, works.HaulLine)')
    if not bad:
        ok(f'{sid}: motion ({born} parts arrive in the shot{", people walking" if walkers else ""})')


def deliverables(chron):
    fr = sorted(glob.glob(chron.out('frames', '*.jpg')))
    if not fr:
        return
    print('deliverables')
    from PIL import Image
    total = sum(s['frames'] for s in chron.shots)
    (ok if len(fr) == total else warn)(f'out/frames: {len(fr)} of {total}')
    sizes = {Image.open(p).size for p in fr[::max(1, len(fr) // 40)]}
    (ok if len(sizes) == 1 else fail)(f'frame sizes {sorted(sizes)}')
    mp4 = chron.out('film.mp4')
    if os.path.exists(mp4):
        r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp4],
                           capture_output=True, text=True)
        d = float(r.stdout.strip() or 0)
        want = total / chron.cfg.get('fps', 24)
        (ok if abs(d - want) < 0.2 else fail)(f'film.mp4 {d:.2f} s (want {want:.2f})')


def main():
    p = _boot.parser(__doc__)
    p.add_argument('--shots')
    p.add_argument('--no-render', action='store_true')
    a = p.parse_args()
    chron = _boot.boot(a.project)
    structure(chron)
    code_rules(chron)
    print('research')
    run([sys.executable, os.path.join(HERE, 'audit.py'), '--project', chron.root], 'audit')
    print('bodies')
    run([sys.executable, os.path.join(HERE, 'cast_sheet.py'), '--check-only'], 'body check')
    ids = [chron.shot(x)['id'] for x in a.shots.split(',')] if a.shots else [s['id'] for s in chron.shots]
    builds(chron, ids, not a.no_render)
    deliverables(chron)
    print(f'\n{len(FAIL)} failed, {len(WARN)} warnings')
    sys.exit(1 if FAIL else 0)


if __name__ == '__main__':
    main()
