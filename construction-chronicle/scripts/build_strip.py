"""The whole build from one camera: a flip-book of the building rising from bare ground to the finished work, for a
samples page or a quick look at the schedule (does anything float, appear before its support, or jump?).

    python3 <skill>/scripts/build_strip.py --shot s14 --t0 -5 --t1 2740 --n 48 --hour 8.0     # -> out/strip/NNN.jpg

It borrows a shot's set and camera path (`--shot`, best a wide one that tracks the whole model) and replaces its
story days with t0 -> t1 spread evenly over n frames, at a fixed hour and one season (`--sun-day`) so the light
holds still and only the work moves. No captions or title (the page labels the frames from strip.json: frame -> story day). The camera keeps its
path unless `--hold` fixes it at that fraction of the path.
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _boot  # noqa: E402


def main():
    p = _boot.parser(__doc__)
    p.add_argument('--shot', required=True)
    p.add_argument('--t0', type=float, required=True)
    p.add_argument('--t1', type=float, required=True)
    p.add_argument('--n', type=int, default=48)
    p.add_argument('--hour', type=float, default=9.0)
    p.add_argument('--sun-day', type=float, help='story day whose season lights every frame (default t1: no '
                   'winter flicker as the years pass)')
    p.add_argument('--hold', type=float, help='fix the camera at this fraction of the shot path (0..1)')
    p.add_argument('--q', default='preview')
    p.add_argument('--spp', type=int)
    p.add_argument('--scale', type=float, default=0.5, help='of the film size (0.5 of 1280x720 = 640x360)')
    p.add_argument('--width', type=int, default=640, help='JPEG width')
    p.add_argument('--quality', type=int, default=74)
    p.add_argument('--out', default=None, help='default out/strip')
    a = p.parse_args()
    chron = _boot.boot(a.project)
    from cc.film import load_shot
    from cc import scene as S, exr, finish
    cfg = chron.shot(a.shot)
    sid = cfg['id']
    cfg.update(frames=a.n, T=(a.t0, a.t1), hour=(a.hour, a.hour), time_ease=None,
               caption=None, title=None, fade_in=0, fade_out=0,
               sun_day=a.t1 if a.sun_day is None else a.sun_day)
    s = load_shot(chron, sid, a.q, a.spp, a.scale)
    od = os.path.abspath(a.out or chron.out('strip'))
    os.makedirs(od, exist_ok=True)
    L = {**finish.DEFAULT_LOOK, **chron.cfg.get('look', {}), **cfg.get('look', {})}
    L['grain'] = 0
    days = []
    for f in range(1, a.n + 1):
        T = s.apply(f)
        if a.hold is not None:
            s._apply_camera(max(1, round(a.hold * (a.n - 1)) + 1))
        path = os.path.join(od, f'{f:03d}.exr')
        S.render(s.scene, path, chron.cfg.get('seed', 0), f)
        rgb, mist = exr.layers(path)
        w = a.width
        img = finish.look(rgb, mist, L, 1.0, seed=f, out_size=(w, round(w * 9 / 16)))
        img.save(path[:-4] + '.jpg', quality=a.quality, optimize=True, progressive=True)
        os.remove(path)
        days.append(round(T, 1))
        print(f'{f}/{a.n}  T={T:.1f}', flush=True)
    json.dump(dict(shot=sid, t0=a.t0, t1=a.t1, hour=a.hour, days=days), open(os.path.join(od, 'strip.json'), 'w'))
    print(od)


if __name__ == '__main__':
    main()
