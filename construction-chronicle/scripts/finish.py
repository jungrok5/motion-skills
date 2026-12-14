"""EXR -> finished frames (haze, tone, grade, grain, captions, credit, fades, title card).

    python3 <skill>/scripts/finish.py                 # every rendered frame -> out/frames/NNNNN.jpg (global numbers)
    python3 <skill>/scripts/finish.py --shots s03     # one shot
    python3 <skill>/scripts/finish.py --jobs 4

The look is not in the render: change `look=` in chronicle.py and run this again, not render.py.
"""
import os
import sys
from concurrent.futures import ProcessPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _boot  # noqa: E402

CREDIT = 'github.com/jungrok5/motion-skills'


def caption_alpha(cfg, f, fps):
    cap = cfg.get('caption') or {}
    a_in = cap.get('in', 0.35) * fps
    a_full = a_in + 0.6 * fps
    out_end = cfg['frames'] - cap.get('out', 0.15) * fps
    out_start = out_end - 0.5 * fps
    if f < a_in or f > out_end:
        return 0.0
    a = min(1.0, (f - a_in) / max(1, a_full - a_in))
    if f > out_start:
        a = min(a, (out_end - f) / max(1, out_end - out_start))
    return max(0.0, a)


def fade_of(cfg, f):
    k = 1.0
    fi, fo = cfg.get('fade_in', 0), cfg.get('fade_out', 0)
    if fi and f <= fi:
        k = min(k, (f - 0.5) / fi)
    if fo and f > cfg['frames'] - fo:
        k = min(k, (cfg['frames'] - f + 0.5) / fo)
    return max(0.0, min(1.0, k)) ** 1.5


def finish_one(chron, cfg, f, exr_path, out_path):
    from cc import exr, finish, caption
    from cc.scene import MIST_DEPTH
    rgb, mist = exr.layers(exr_path)
    L = {**finish.DEFAULT_LOOK, **chron.cfg.get('look', {}), **cfg.get('look', {})}
    L['out_size'] = tuple(chron.cfg.get('out_size', L['out_size']))
    img = finish.look(rgb, mist, L, fade_of(cfg, f), seed=cfg['start'] + f)
    fps = chron.cfg.get('fps', 24)
    cap = cfg.get('caption')
    if cap:
        img = caption.draw(img, cap.get('year'), cap.get('line'), caption_alpha(cfg, f, fps))
    tc = cfg.get('title')
    if tc:
        t_in = tc.get('at', 0.25) * cfg['frames']
        a = max(0.0, min(1.0, (f - t_in) / (0.8 * fps)))
        img = caption.title_card(img, tc.get('title', chron.cfg.get('title', '')), tc.get('sub'), tc.get('small'), a,
                                 tc.get('dim', 0.45))
    img = caption.credit(img, chron.cfg.get('credit', CREDIT), 0.55 * fade_of(cfg, f))
    img.save(out_path, quality=95, subsampling=0)
    return out_path


def _job(args):
    root, sid, f, src, dst = args
    chron = _boot.boot(root, need_bpy=False)
    finish_one(chron, chron.shot(sid), f, src, dst)
    return dst


def main():
    p = _boot.parser(__doc__)
    p.add_argument('--shots')
    p.add_argument('--jobs', type=int, default=max(1, (os.cpu_count() or 2) - 1))
    p.add_argument('--force', action='store_true')
    a = p.parse_args()
    chron = _boot.boot(a.project, need_bpy=False)
    want = set(chron.shot(x)['id'] for x in a.shots.split(',')) if a.shots else None
    od = chron.out('frames')
    os.makedirs(od, exist_ok=True)
    jobs = []
    for s in chron.shots:
        if want and s['id'] not in want:
            continue
        for f in range(1, s['frames'] + 1):
            src = os.path.join(chron.root, 'out', 'exr', s['id'], f'{f:04d}.exr')
            dst = os.path.join(od, f'{s["start"] + f - 1:05d}.jpg')
            if os.path.exists(src) and (a.force or not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(src)):
                jobs.append((chron.root, s['id'], f, src, dst))
    with ProcessPoolExecutor(a.jobs) as ex:
        for i, _ in enumerate(ex.map(_job, jobs, chunksize=4)):
            if i % 100 == 0:
                print(f'{i}/{len(jobs)}', flush=True)
    print(f'finished {len(jobs)} frames -> {od}')


if __name__ == '__main__':
    main()
