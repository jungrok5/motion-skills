"""Finished frames -> out/film.mp4 (silent H.264, 1080p) and out/film-720.mp4 (a small copy to send).

    python3 <skill>/scripts/encode.py [--crf 17]

Every frame must exist (finish.py first). A missing frame stops the encode and names it.
"""
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _boot  # noqa: E402


def main():
    p = _boot.parser(__doc__)
    p.add_argument('--crf', type=int, default=17)
    p.add_argument('--partial', action='store_true', help='encode the frames that exist (a preview)')
    a = p.parse_args()
    chron = _boot.boot(a.project, need_bpy=False)
    fd = os.path.join(chron.root, 'out', 'frames')
    missing = [g for g in range(1, chron.total + 1) if not os.path.exists(os.path.join(fd, f'{g:05d}.jpg'))]
    if missing and not a.partial:
        sys.exit(f'{len(missing)} frames missing, first {missing[:5]} (run render.py and finish.py)')
    fps = str(chron.cfg.get('fps', 24))
    out = os.path.join(chron.root, 'out', 'film.mp4')
    src = ['-framerate', fps, '-i', os.path.join(fd, '%05d.jpg')]
    if a.partial:
        lst = os.path.join(chron.root, 'out', 'frames.txt')
        with open(lst, 'w') as fh:
            for g in range(1, chron.total + 1):
                q = os.path.join(fd, f'{g:05d}.jpg')
                if os.path.exists(q):
                    fh.write(f"file '{q}'\nduration {1 / int(fps):.6f}\n")
        src = ['-f', 'concat', '-safe', '0', '-i', lst]
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *src, '-c:v', 'libx264', '-preset', 'slow', '-crf',
                    str(a.crf), '-pix_fmt', 'yuv420p', '-r', fps, '-movflags', '+faststart', '-an', out], check=True)
    small = os.path.join(chron.root, 'out', 'film-720.mp4')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', out, '-vf', 'scale=1280:-2', '-c:v', 'libx264',
                    '-crf', '22', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', small],
                   check=True)
    print(out, f'{os.path.getsize(out) / 1e6:.1f} MB;', small, f'{os.path.getsize(small) / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
