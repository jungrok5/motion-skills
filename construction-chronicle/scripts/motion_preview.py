"""Moving previews: a few seconds of consecutive frames of each shot at low resolution, finished and encoded, so the
cut is judged as motion (stones arriving, sledges and gangs moving, people walking, the camera move), not as stills.

    python3 <skill>/scripts/motion_preview.py --shots s06,s07,s08 --seconds 3 --at 0.5     # -> out/motion/*.mp4
    python3 <skill>/scripts/motion_preview.py --all --seconds 2                              # every shot + all.mp4

Frames go to out/motion/<shot>/ (not out/exr: the film render never picks them up). `--at` is where in the shot
the clip is centred (0..1). This is what the owner sees before the full render, with the shot list and the time
it will take.
"""
import os
import subprocess
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _boot  # noqa: E402


def main():
    p = _boot.parser(__doc__)
    p.add_argument('--shots')
    p.add_argument('--all', action='store_true')
    p.add_argument('--seconds', type=float, default=3.0)
    p.add_argument('--at', type=float, default=0.5)
    p.add_argument('--q', default='preview')
    p.add_argument('--scale', type=float, default=0.5)
    p.add_argument('--spp', type=int)
    a = p.parse_args()
    chron = _boot.boot(a.project)
    from cc.film import load_shot
    from cc import scene as S
    import finish as F
    if a.all:
        ids = [s['id'] for s in chron.shots]
    elif a.shots:
        ids = [chron.shot(x)['id'] for x in a.shots.split(',')]
    else:
        sys.exit('--shots s07,s08 or --all')
    fps = chron.cfg.get('fps', 24)
    base = chron.out('motion')
    clips = []
    for sid in ids:
        s = load_shot(chron, sid, a.q, a.spp, a.scale)
        n = max(2, min(s.n, int(round(a.seconds * fps))))
        mid = 1 + a.at * (s.n - 1)
        f0 = int(max(1, min(s.n - n + 1, round(mid - n / 2))))
        d = os.path.join(base, sid)
        os.makedirs(d, exist_ok=True)
        t = time.time()
        for f in range(f0, f0 + n):
            exr = os.path.join(d, f'{f:04d}.exr')
            s.apply(f)
            S.render(s.scene, exr, chron.cfg.get('seed', 0), s.cfg['start'] + f - 1)
            F.finish_one(chron, s.cfg, f, exr, exr[:-4] + '.jpg')
            os.remove(exr)
        mp4 = os.path.join(base, f'{sid}.mp4')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(fps), '-start_number', str(f0),
                        '-i', os.path.join(d, '%04d.jpg'), '-frames:v', str(n), '-vf', 'scale=1280:-2,format=yuv420p',
                        '-c:v', 'libx264', '-crf', '21', '-movflags', '+faststart', '-an', mp4], check=True)
        clips.append(mp4)
        print(f'{mp4}  frames {f0}-{f0 + n - 1}  {(time.time() - t) / n:.1f}s/frame', flush=True)
    if len(clips) > 1:
        lst = os.path.join(base, 'all.txt')
        with open(lst, 'w') as fh:
            fh.writelines(f"file '{c}'\n" for c in clips)
        allp = os.path.join(base, 'all.mp4')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy',
                        allp], check=True)
        print(allp)


if __name__ == '__main__':
    main()
