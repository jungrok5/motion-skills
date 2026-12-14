"""Contact sheet: every shot at first / middle / last frame, finished (caption and grade on), with the story day,
the sun and the picture's luminance. Renders what is missing at the given quality.

    python3 <skill>/scripts/contact.py --q draft [--at 0.05,0.5,0.95] [--shots s01,s02]
    python3 <skill>/scripts/contact.py --from-frames     # from out/frames/ (after finish.py), no rendering
"""
import os
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _boot  # noqa: E402


def main():
    p = _boot.parser(__doc__)
    p.add_argument('--q', default='draft')
    p.add_argument('--at', default='0.05,0.5,0.95')
    p.add_argument('--shots')
    p.add_argument('--from-frames', action='store_true')
    p.add_argument('--width', type=int, default=480)
    a = p.parse_args()
    chron = _boot.boot(a.project, need_bpy=False)
    ats = [float(x) for x in a.at.split(',')]
    shots = [chron.shot(x) for x in a.shots.split(',')] if a.shots else chron.shots
    cells = []
    for s in shots:
        row = []
        for u in ats:
            f = 1 + round(u * (s['frames'] - 1))
            if a.from_frames:
                path = os.path.join(chron.root, 'out', 'frames', f'{s["start"] + f - 1:05d}.jpg')
            else:
                path = os.path.join(chron.root, 'out', 'stills', f'{s["id"]}_{f:04d}.jpg')
                if not os.path.exists(path):
                    subprocess.run([sys.executable, os.path.join(_boot.SKILL, 'scripts', 'render.py'), '--project',
                                    chron.root, '--still', f'{s["id"]}:{f}', '--q', a.q], check=False,
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            row.append((s['id'], f, path))
        cells.append(row)
    W = a.width
    H = W * 9 // 16
    sheet = Image.new('RGB', (W * len(ats), (H + 18) * len(cells)), (16, 16, 16))
    d = ImageDraw.Draw(sheet)
    for r, row in enumerate(cells):
        for c, (sid, f, path) in enumerate(row):
            x, y = c * W, r * (H + 18)
            if os.path.exists(path):
                im = Image.open(path).convert('RGB').resize((W, H))
                sheet.paste(im, (x, y + 18))
                lum = np.asarray(im.convert('L'), np.float32)
                label = f'{sid}:{f}  med {np.median(lum):.0f}  p95 {np.percentile(lum, 95):.0f}'
            else:
                label = f'{sid}:{f}  (missing)'
            d.text((x + 4, y + 3), label, fill=(220, 210, 190))
    out = chron.out('contact.jpg')
    sheet.save(out, quality=88)
    print(out)


if __name__ == '__main__':
    main()
