"""Render stills or frames.

    python3 <skill>/scripts/render.py --still s04:0.5,s04:0.9 --q preview     # EXR + finished JPG in out/stills/
    python3 <skill>/scripts/render.py --shots s04,s05 --q final                # frames: out/exr/<shot>/NNNN.exr
    python3 <skill>/scripts/render.py --all --q final --step 1                 # every shot, one process per shot

Frames resume: an EXR that exists is skipped. One process per shot (a failing shot is reported, the others go on);
progress goes to out/render.log with seconds per frame. `--step 4` renders every 4th frame (a quick flip-book).
"""
import os
import subprocess
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _boot  # noqa: E402


def worker(a):
    chron = _boot.boot(a.project)
    from cc.film import load_shot
    from cc import scene as S
    sid = a.worker
    s = load_shot(chron, sid, a.q, a.spp, a.scale)
    d = chron.out('exr', s.id)
    os.makedirs(d, exist_ok=True)
    frames = range(1, s.n + 1, a.step)
    if a.frames:
        lo, hi = (int(v) for v in a.frames.split('-'))
        frames = [f for f in frames if lo <= f <= hi]
    log = open(chron.out('render.log'), 'a')
    for f in frames:
        path = os.path.join(d, f'{f:04d}.exr')
        if os.path.exists(path) and not a.force:
            continue
        t = time.time()
        s.apply(f)
        S.render(s.scene, path, chron.cfg.get('seed', 0), s.cfg['start'] + f - 1)
        msg = f'{s.id} {f}/{s.n} {time.time() - t:.1f}s T={s.meta.get("T", 0):.1f}'
        print(msg, flush=True)
        log.write(msg + '\n')
        log.flush()


def stills(a):
    chron = _boot.boot(a.project)
    from cc.film import load_shot
    from cc import scene as S
    import finish as F
    by = {}
    for spec in a.still.split(','):
        s, f = _boot.parse_frame(chron, spec)
        by.setdefault(s['id'], []).append(f)
    d = chron.out('stills')
    os.makedirs(d, exist_ok=True)
    for sid, fs in by.items():
        s = load_shot(chron, sid, a.q, a.spp, a.scale)
        for f in fs:
            t = time.time()
            s.apply(f)
            exr = os.path.join(d, f'{sid}_{f:04d}.exr')
            S.render(s.scene, exr, chron.cfg.get('seed', 0), s.cfg['start'] + f - 1)
            jpg = exr[:-4] + '.jpg'
            F.finish_one(chron, s.cfg, f, exr, jpg)
            print(f'{jpg}  {time.time() - t:.1f}s  T={s.meta["T"]:.1f}  sun={s.meta.get("sun")}', flush=True)


def main():
    p = _boot.parser(__doc__)
    p.add_argument('--still', help='shot:frame[,shot:frame] (frame: number or 0..1 fraction)')
    p.add_argument('--shots', help='comma-separated shot ids')
    p.add_argument('--all', action='store_true')
    p.add_argument('--q', default='preview', help='draft | preview | final | hero')
    p.add_argument('--spp', type=int)
    p.add_argument('--scale', type=float)
    p.add_argument('--step', type=int, default=1)
    p.add_argument('--frames', help='local frame range a-b')
    p.add_argument('--force', action='store_true')
    p.add_argument('--worker', help=argparse_hidden())
    a = p.parse_args()
    if a.worker:
        return worker(a)
    if a.still:
        return stills(a)
    chron = _boot.boot(a.project, need_bpy=False)
    ids = [s['id'] for s in chron.shots] if a.all else [chron.shot(x)['id'] for x in (a.shots or '').split(',') if x]
    if not ids:
        sys.exit('nothing to render: --still, --shots or --all')
    failed = []
    for sid in ids:
        cmd = [sys.executable, os.path.abspath(__file__), '--project', chron.root, '--worker', sid, '--q', a.q,
               '--step', str(a.step)]
        for k in ('spp', 'scale', 'frames'):
            if getattr(a, k):
                cmd += [f'--{k}', str(getattr(a, k))]
        if a.force:
            cmd.append('--force')
        print('==', sid, flush=True)
        r = subprocess.run(cmd)
        if r.returncode:
            failed.append(sid)
            print(f'!! {sid} failed ({r.returncode}); going on', flush=True)
    if failed:
        sys.exit(f'failed shots: {failed}')


def argparse_hidden():
    import argparse
    return argparse.SUPPRESS


if __name__ == '__main__':
    main()
