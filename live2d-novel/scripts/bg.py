#!/usr/bin/env python3
"""bg.py: turn one background's Varco3D takes into depth layers for parallax.

    python3 live2d-novel/scripts/bg.py <raw-dir> <name> <out-dir>

<raw-dir>/<name>.png          the painted background (16:9)
<raw-dir>/<name>_near.png     same canvas, everything far away replaced by flat magenta
<raw-dir>/<name>_far.png      same canvas, the near structures removed and the view behind painted in
<raw-dir>/<name>_<var>.png    optional variants of the base (night, rain ...): same framing
<raw-dir>/<name>_<var>_far.png optional far plate for that variant

Writes <out-dir>/<name>/{far,near}[_<var>].webp and bg.json (layers, depths, light points).
A variant's near layer is the variant's own pixels under the base near alpha, so the
two crossfade without the pier jumping. Takes that do not register are refused.
"""
import json, os, sys
import numpy as np, cv2
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cut import load, key, register, warp, feather, clean, lum, MAGENTA  # noqa: E402

def save(p, F, a=None, q=90):
    if a is None:
        Image.fromarray(F.clip(0, 255).astype(np.uint8), 'RGB').save(p, 'WEBP', quality=q, method=6)
    else:
        Image.fromarray(np.dstack([F, a * 255]).clip(0, 255).astype(np.uint8), 'RGBA').save(p, 'WEBP', quality=q, method=6, alpha_quality=100)

def lights(F, a, max_n=24):
    """Warm bright blobs on the near layer: lantern flames and windows, for glow + flicker."""
    L = lum(F); warm = (F[..., 0] > 200) & (F[..., 1] > 150) & (F[..., 0] - F[..., 2] > 40)
    m = clean((L > 215) & warm & (a > 0.5), 3, 0, 12)
    n, lab, st, cen = cv2.connectedComponentsWithStats(m.astype(np.uint8), 8)
    out = []
    for i in sorted(range(1, n), key=lambda i: -st[i, 4])[:max_n]:
        r = float(np.sqrt(st[i, 4] / np.pi))
        out.append(dict(x=round(float(cen[i][0]), 1), y=round(float(cen[i][1]), 1), r=round(r, 1)))
    return out

def main():
    raw, name, out = sys.argv[1:4]
    od = os.path.join(out, name); os.makedirs(od, exist_ok=True)
    P = lambda s: os.path.join(raw, f'{name}{s}.png')
    B = load(P('')); H, W = B.shape[:2]; size = (W, H)
    info = dict(w=W, h=H, layers=[], variants={}, register={})

    def aligned(path, what, tol=3.0):
        im = load(path, size)
        M, inl, s, t = register(im, B)
        info['register'][what] = dict(inliers=inl, scale=round(s, 4), shift=round(t, 2))
        if inl < 30 or abs(s - 1) > 0.02 or t > 12:
            raise SystemExit(f'{what}: does not line up with the base (inliers {inl}, scale {s:.3f}, shift {t:.1f})')
        return warp(im, M, size) if t > 0.3 else im

    # near: alpha from the magenta take, colour from the base where they agree
    Nraw = aligned(P('_near'), 'near')
    # a near layer touches the frame on three sides: read the key off the sky (top rows)
    K = np.median(Nraw[:8].reshape(-1, 3), 0)
    FN, aN = key(Nraw, 'near', K)
    same = (np.abs(FN - B).max(2) < 40)
    w = cv2.GaussianBlur(same.astype(np.float32), (0, 0), 1.0)[..., None]
    FN = FN * (1 - w) + B * w
    # far: the plate behind; under the near layer it only has to be plausible
    Far = load(P('_far'), size)
    save(os.path.join(od, 'far.webp'), Far)
    save(os.path.join(od, 'near.webp'), FN, aN)
    info['layers'] = [dict(name='far', file=f'{name}/far.webp', depth=0.18),
                      dict(name='near', file=f'{name}/near.webp', depth=1.0)]
    info['lights'] = lights(FN, aN)

    for f in sorted(os.listdir(raw)):
        if not f.startswith(name + '_') or not f.endswith('.png'): continue
        var = f[len(name) + 1:-4]
        if var in ('near', 'far') or var.endswith('_far'): continue
        V = aligned(os.path.join(raw, f), var)
        save(os.path.join(od, f'near_{var}.webp'), V, aN)
        vfar = P(f'_{var}_far')
        if os.path.exists(vfar): save(os.path.join(od, f'far_{var}.webp'), load(vfar, size))
        else: save(os.path.join(od, f'far_{var}.webp'), V)
        info['variants'][var] = dict(far=f'{name}/far_{var}.webp', near=f'{name}/near_{var}.webp', lights=lights(V, aN))

    with open(os.path.join(od, 'bg.json'), 'w') as fh: json.dump(info, fh, indent=1)
    print(name, 'layers', len(info['layers']), 'variants', list(info['variants']), 'lights', len(info['lights']))

if __name__ == '__main__':
    main()
