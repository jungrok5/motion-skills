#!/usr/bin/env python3
"""cut.py: turn one character's Varco3D generations into rig layers.

    python3 live2d-novel/scripts/cut.py <raw-dir> <out-dir> [--scale 1.0]

<raw-dir> holds the generations named by job (see references/PROMPTS.md):
    master.png       the front-facing standing sprite on flat magenta
    back_hair.png    hair behind the head and body, amodal (nano-banana-3)
    front_hair.png   bangs, side locks, braids in front of the face (nano-banana-3)
    body.png         body with a tall neck plug, no head, no hair
    face.png         bald head with the features baked in (gpt-image-2.6-flare)
    eyes_closed.png  eyes_half.png  eyes_white.png
    mouth_a.png mouth_i.png mouth_o.png
    expr_<name>.png  any number of expressions
    acc_<name>.png   optional accessory isolations (scarf ...), drawn over the body
Everything is a same-canvas edit of master.png. Each file is registered to the
master first (SIFT + RANSAC similarity); an in-place edit that does not land on
the master within 1.5 px / 1 % scale is refused, so a redrawn take never ships.

<out-dir> gets parts/*.webp (cropped RGBA), rig.json (parts, offsets, draw
order, landmarks) and qa/ (restack.png, restack-diff.png, layers.jpg, report.json).
"""
import argparse, json, os, sys
import numpy as np, cv2
from PIL import Image

# ---------------------------------------------------------------- image ops
def load(p, size=None):
    im = np.asarray(Image.open(p).convert('RGB')).astype(np.float32)
    if size and (im.shape[1], im.shape[0]) != size:
        im = cv2.resize(im, size, interpolation=cv2.INTER_LANCZOS4)
    return np.clip(im, 0, 255)

def border_color(im):
    b = np.concatenate([im[:6].reshape(-1, 3), im[-6:].reshape(-1, 3),
                        im[:, :6].reshape(-1, 3), im[:, -6:].reshape(-1, 3)])
    return np.median(b, 0)

MAGENTA = np.float32([255, 0, 255])

def chroma_alpha(im, K, t0=70, t1=170):
    d = np.linalg.norm(im - K, axis=2)
    return np.clip((d - t0) / (t1 - t0), 0, 1)

def unmix(im, a, K):
    """observed = a*F + (1-a)*K  ->  F, then pull leftover magenta out of edges."""
    aa = np.maximum(a, 0.02)[..., None]
    F = np.clip((im - (1 - aa) * K) / aa, 0, 255)
    # magenta lifts R and B together; real colours near an edge (skin, navy, teal, blush)
    # keep min(R,B) close to G. Full strength on the soft edge, fading over 2 px inside.
    edge = np.clip(1 - cv2.erode((a > 0.97).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(np.float32) * 1.0, 0, 1)
    edge = np.maximum(edge * np.clip((1 - a) * 4, 0, 1), (a < 0.97).astype(np.float32))
    # the outer contour: a dark outline antialiased into magenta reads as solid ink (75, 6, 66 at alpha 1),
    # so every pixel within 3 px of the background loses its magenta too, whatever its alpha
    contour = cv2.dilate((a < 0.5).astype(np.uint8), np.ones((7, 7), np.uint8)).astype(np.float32)
    edge = np.maximum(edge, contour)
    spill = np.clip(np.minimum(F[..., 0], F[..., 2]) - F[..., 1] - 15, 0, None) * edge
    F[..., 0] -= spill; F[..., 2] -= spill
    return np.clip(F, 0, 255)

def key(im, what, K=None):
    K = border_color(im) if K is None else K
    if np.linalg.norm(K - MAGENTA) > 60:
        raise SystemExit(f'{what}: background is {K.round()} not magenta - regenerate this job '
                         '(gpt-image sometimes returns black with a glow: use nano-banana-3)')
    a = chroma_alpha(im, K)
    # clean speckle: tiny islands and pinholes
    m = (a > 0.5).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
    keep = np.zeros(n, bool); keep[1:] = st[1:, cv2.CC_STAT_AREA] > 60
    a = a * cv2.dilate(keep[lab].astype(np.uint8), np.ones((5, 5), np.uint8)).astype(np.float32)
    # magenta is the key, so no design may use it: anywhere a pixel still leans magenta (R and B both above G
    # by 25+, R close to B: not a red, a pink or a navy) it is a slit of background mixed into ink, like
    # between scarf tassels; it loses that much alpha and the tint
    mh = np.clip(np.minimum(im[..., 0], im[..., 2]) - im[..., 1] - 25, 0, None) * (np.abs(im[..., 0] - im[..., 2]) < 0.45 * np.maximum(im[..., 0], im[..., 2]))
    a = a * np.clip(1 - mh / 160, 0, 1)
    F = unmix(im, a, K)
    F_ = F.copy(); sp = np.clip(np.minimum(F[..., 0], F[..., 2]) - F[..., 1] - 25, 0, None) * (mh > 0)
    F_[..., 0] -= sp; F_[..., 2] -= sp; F = np.clip(F_, 0, 255)
    # an edge pixel's unmixed colour is only as good as its alpha estimate (a low guess turns
    # magenta into green); take the colour of the solid ink next to it instead
    solid = bleed(F, (a > 0.85).astype(np.float32), it=6, thr=0.5)
    w = np.clip((a - 0.6) / 0.25, 0, 1)[..., None]
    return F * w + solid * (1 - w), a

def register(src, ref):
    g1 = cv2.cvtColor(src.astype(np.uint8), cv2.COLOR_RGB2GRAY)
    g2 = cv2.cvtColor(ref.astype(np.uint8), cv2.COLOR_RGB2GRAY)
    det = cv2.SIFT_create(nfeatures=6000)
    k1, d1 = det.detectAndCompute(g1, None); k2, d2 = det.detectAndCompute(g2, None)
    I = np.float32([[1, 0, 0], [0, 1, 0]])
    if d1 is None or d2 is None or len(k1) < 8: return I, 0, 1.0, 0.0
    ms = cv2.BFMatcher(cv2.NORM_L2).knnMatch(d1, d2, k=2)
    good = [m for m, n in (p for p in ms if len(p) == 2) if m.distance < 0.75 * n.distance]
    if len(good) < 8: return I, len(good), 1.0, 0.0
    p1 = np.float32([k1[m.queryIdx].pt for m in good]); p2 = np.float32([k2[m.trainIdx].pt for m in good])
    M, inl = cv2.estimateAffinePartial2D(p1, p2, method=cv2.RANSAC, ransacReprojThreshold=2.0, maxIters=5000)
    if M is None: return I, 0, 1.0, 0.0
    s = float(np.hypot(M[0, 0], M[1, 0])); t = float(np.hypot(M[0, 2], M[1, 2]))
    return M.astype(np.float32), int(inl.sum()), s, t

def match_scale(im, M0, s_range=(0.2, 1.25)):
    """Find scale + offset of an isolation layer inside the master by masked template
    matching of the layer's interior (its own key alpha, eroded so a re-drawn outline
    and the hair over it in the master do not vote). Coarse at 1/4 size, then fine."""
    a = chroma_alpha(im, border_color(im))
    x, y, w, h = bbox(a > 0.5, 0.5, 0)
    # match on lineart (dark strokes), not on flat skin
    ink = lambda X: cv2.GaussianBlur(np.clip(150 - cv2.cvtColor(X.astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32), 0, 150), (0, 0), 2)
    g = ink(im); gm = ink(M0)
    tpl = g[y:y + h, x:x + w]
    k = max(3, int(min(w, h) * 0.08)) | 1
    msk = cv2.erode((a[y:y + h, x:x + w] > 0.5).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))).astype(np.float32)
    def run(f, scales):
        best = (-2, None, None)
        base = cv2.resize(gm, None, fx=f, fy=f, interpolation=cv2.INTER_AREA)
        for sc in scales:
            tw, th = int(w * sc * f), int(h * sc * f)
            if tw < 12 or th < 12 or tw >= base.shape[1] or th >= base.shape[0]: continue
            t = cv2.resize(tpl, (tw, th), interpolation=cv2.INTER_AREA); m = cv2.resize(msk, (tw, th), interpolation=cv2.INTER_NEAREST)
            r = cv2.matchTemplate(base, t, cv2.TM_CCOEFF_NORMED, mask=m)
            r[~np.isfinite(r)] = -2
            _, v, _, loc = cv2.minMaxLoc(r)
            if v > best[0]: best = (v, sc, (loc[0] / f, loc[1] / f))
        return best
    v, sc, loc = run(0.25, np.arange(s_range[0], s_range[1], 0.01))
    if sc is None: return None, -1
    v, sc, loc = run(0.5, np.arange(sc - 0.012, sc + 0.012, 0.002))
    # the crop's top-left maps to loc; full matrix maps isolation pixels to master pixels
    Mx = np.float32([[sc, 0, loc[0] - x * sc], [0, sc, loc[1] - y * sc]])
    return Mx, float(v)

def warp(im, M, size):
    return cv2.warpAffine(im, M, size, flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)

def feather(mask, grow, blur):
    m = mask.astype(np.uint8)
    if grow > 0: m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * grow + 1,) * 2))
    m = m.astype(np.float32)
    if blur > 0: m = cv2.GaussianBlur(m, (0, 0), blur)
    return np.clip(m, 0, 1)

def clean(mask, close=5, open_=3, min_area=40):
    m = mask.astype(np.uint8)
    if close: m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (close,) * 2))
    if open_: m = cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (open_,) * 2))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
    keep = np.zeros(n, bool); keep[1:] = st[1:, cv2.CC_STAT_AREA] >= min_area
    return keep[lab]

def fill_holes(mask):
    m = mask.astype(np.uint8) * 255
    h, w = m.shape
    ff = m.copy(); cv2.floodFill(ff, np.zeros((h + 2, w + 2), np.uint8), (0, 0), 255)
    return (m > 0) | (ff == 0)

def bbox(a, thr=0.004, pad=2):
    ys, xs = np.nonzero(a > thr)
    if not len(xs): return 0, 0, 1, 1
    h, w = a.shape
    x0 = max(0, xs.min() - pad); y0 = max(0, ys.min() - pad)
    x1 = min(w, xs.max() + 1 + pad); y1 = min(h, ys.max() + 1 + pad)
    return int(x0), int(y0), int(x1 - x0), int(y1 - y0)

def lum(F): return F @ np.float32([0.299, 0.587, 0.114])

def to_master(F, FM, aM, tol=26):
    """Where a regenerated layer still shows what the master shows, take the master's
    own pixels, so every layer and every patch agrees with the art at rest."""
    same = (np.abs(F - FM).max(2) < tol) & (aM > 0.98)
    w = cv2.GaussianBlur(same.astype(np.float32), (0, 0), 1.2)[..., None]
    return F * (1 - w) + FM * w

# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('raw'); ap.add_argument('out')
    ap.add_argument('--scale', type=float, default=1.0, help='output scale (1.0 = master size)')
    ap.add_argument('--quality', type=int, default=90)
    ap.add_argument('--patch-threshold', type=float, default=22)
    args = ap.parse_args()
    R = lambda n: os.path.join(args.raw, n + '.png')
    need = ['master', 'back_hair', 'front_hair', 'body', 'face', 'eyes_closed', 'eyes_white', 'mouth_a', 'mouth_i', 'mouth_o']
    miss = [n for n in need if not os.path.exists(R(n))]
    if miss: raise SystemExit('missing jobs: ' + ', '.join(miss))
    os.makedirs(os.path.join(args.out, 'parts'), exist_ok=True)
    os.makedirs(os.path.join(args.out, 'qa'), exist_ok=True)
    report = {'register': {}, 'patches': {}, 'warnings': []}

    M0 = load(R('master')); H, W = M0.shape[:2]; size = (W, H)
    FM, aM = key(M0, 'master')

    _got = {}
    def get(name, in_place):
        if (name, in_place) in _got: return _got[(name, in_place)]
        _got[(name, in_place)] = r = _get(name, in_place)
        return r
    def _get(name, in_place):
        im = load(R(name), size)
        Mx, inl, s, t = register(im, M0)
        report['register'][name] = {'inliers': inl, 'scale': round(s, 5), 'shift': round(t, 2)}
        if in_place:
            if inl < 40 or abs(s - 1) > 0.01 or t > 1.5:
                raise SystemExit(f'{name}: does not land on the master (inliers {inl}, scale {s:.4f}, shift {t:.2f}px). '
                                 'Regenerate it; a redrawn take ghosts.')
            if t > 0.3 or abs(s - 1) > 0.0008: im = warp(im, Mx, size)
        elif inl >= 4 and (t > 0.3 or abs(s - 1) > 0.0008):
            # an isolation may come back reframed (gpt zooms a face 2x); take the
            # transform only if the warped take then agrees with the master where
            # both show the same thing
            cand = cv2.warpAffine(im, Mx, size, flags=cv2.INTER_AREA if s < 1 else cv2.INTER_LANCZOS4,
                                  borderMode=cv2.BORDER_CONSTANT, borderValue=(255, 0, 255))
            def agree(x):
                fg = (np.linalg.norm(x - MAGENTA, axis=2) > 120) & (aM > 0.98)
                return float((np.abs(x - M0).max(2)[fg] < 30).mean()) if fg.sum() > 500 else 0.0
            a0, a1 = agree(im), agree(cand)
            report['register'][name].update(agree_before=round(a0, 3), agree_after=round(a1, 3))
            if a1 > a0 + 0.02: im = cand; report['register'][name]['warped'] = True; return im
        if not in_place:
            # SIFT could not place it: try the template match, keep it if the agreement rises
            Mt, v = match_scale(im, M0)
            if Mt is not None:
                sc = float(Mt[0, 0])
                cand = cv2.warpAffine(im, Mt, size, flags=cv2.INTER_AREA if sc < 1 else cv2.INTER_LANCZOS4,
                                      borderMode=cv2.BORDER_CONSTANT, borderValue=(255, 0, 255))
                def agree(x):
                    fg = (np.linalg.norm(x - MAGENTA, axis=2) > 120) & (aM > 0.98)
                    return float((np.abs(x - M0).max(2)[fg] < 30).mean()) if fg.sum() > 500 else 0.0
                a0, a1 = agree(im), agree(cand)
                report['register'][name].update(template=dict(score=round(v, 3), scale=round(sc, 4)), agree_before=round(a0, 3), agree_after=round(a1, 3))
                if a1 > a0 + 0.02: im = cand; report['register'][name]['warped'] = 'template'
        return im

    # -- base layers
    FB, aB = key(get('back_hair', False), 'back_hair')
    FBo, aBo = key(get('body', False), 'body')
    FF, aF = key(get('face', False), 'face')
    FE, aE = key(get('front_hair', False), 'front_hair')

    # front hair: shape from the isolation, colour from the master (the isolation is
    # a repaint; the master is the truth). The silhouette's outer edge takes the master's alpha.
    aFront = np.minimum(aE, np.maximum(aM, 0) )
    wE = np.clip((aE - 0.35) / 0.4, 0, 1)[..., None]
    Ffront = FM * wE + FE * (1 - wE)

    FB = to_master(FB, FM, aM); FBo = to_master(FBo, FM, aM); FF = to_master(FF, FM, aM)

    # optional accessories over the body. What the isolation invents behind the face and the hair roots
    # (a scarf's back loop under the chin) is wrong and shows the moment the chin lifts: an accessory
    # keeps nothing the master hides behind the face. Its hidden fill under the hair stays: a lock swings.
    _fx, _fy, _fw, _fh = bbox(aF > 0.5, 0.5, 0)
    _mid = np.zeros_like(aF, bool); _mid[:, _fx + int(_fw * 0.4):_fx + int(_fw * 0.6)] = True
    chin0 = int(np.nonzero((aF > 0.5) & _mid)[0].max())
    behind_head = (aF > 0.5) & (np.arange(H)[:, None] < chin0 + 0.12 * _fh)
    behind_head = cv2.dilate(behind_head.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    accs = []
    for f in sorted(os.listdir(args.raw)):
        if f.startswith('acc_') and f.endswith('.png'):
            n = f[:-4]; Fa, aa = key(get(n, False), n)
            aa = np.minimum(aa, aM) * (1 - feather(behind_head, 0, 1.0)); Fa = to_master(Fa, FM, aM)
            accs.append((n, Fa, aa))

    # -- the head box: face silhouette grown down to the chin + a little
    fx, fy, fw, fh = bbox(aF > 0.5, 0.5, 0)
    head = np.zeros((H, W), bool)
    head[max(0, fy - fh // 6): min(H, fy + fh + fh // 10), max(0, fx - fw // 10): min(W, fx + fw + fw // 10)] = True

    head &= aM > 0.3   # the figure only: the background is magenta in every take

    def diff_mask(E, ref=None, thr=None, region=head):
        ref = M0 if ref is None else ref
        d = np.abs(E - ref).max(2)
        d = cv2.GaussianBlur(d, (0, 0), 0.8)
        return clean((d > (thr or args.patch_threshold)) & region)

    parts = []  # dicts with name, F, a, role, z
    def add(name, F, a, role, group, **kw):
        parts.append(dict(name=name, F=F, a=a, role=role, group=group, **kw))

    add('back_hair', FB, aB, 'back_hair', 'head')
    add('body', FBo, aBo, 'body', 'body')
    for n, Fa, aa in accs: add(n, Fa, aa, 'accessory', 'body')
    add('face', FF, aF, 'face', 'head')

    # where facial features live: inside the face, not under the bangs, not off the silhouette
    er = lambda m, r: cv2.erode(m.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1,) * 2)) > 0
    features = er(aF > 0.5, 4) & ~(aE > 0.6) & head

    # -- eyes: whites patch (no iris), iris layer, clip
    Ew = get('eyes_white', True)
    L = lum(Ew); sat = Ew.max(2) - Ew.min(2)
    sclera = (L > 150) & (Ew[..., 2] - Ew[..., 0] > -14) & (sat < 80) & features
    # the iris: a sclera pixel in the iris-less take that is something else in the master
    irisM = sclera & (np.abs(Ew - M0).max(2) > 38)
    irisM = clean(fill_holes(clean(irisM, 5, 3, 40)), 3, 3, 120)
    n, lab_, st, cen = cv2.connectedComponentsWithStats(irisM.astype(np.uint8), 8)
    comps = sorted(range(1, n), key=lambda i: -st[i, cv2.CC_STAT_AREA])[:2]
    if len(comps) < 2: raise SystemExit('eyes_white: could not find two irises')
    comps = sorted(comps, key=lambda i: cen[i][0])
    keep = np.zeros(n, bool); keep[comps] = True; irisM = keep[lab_]
    eyes = []
    # the eye opening: the sclera blobs that touch an iris, holes filled
    n2, lab2, st2, _ = cv2.connectedComponentsWithStats((sclera | irisM).astype(np.uint8), 8)
    touch = np.unique(lab2[cv2.dilate(irisM.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0]); touch = touch[touch > 0]
    clip = fill_holes(np.isin(lab2, touch))
    for i in comps:
        x, y, w, h = st[i, :4]
        eyes.append(dict(cx=float(cen[i][0]), cy=float(cen[i][1]), w=int(w), h=int(h)))
    report['eyes'] = dict(iris_px=int(irisM.sum()), clip_px=int(clip.sum()))
    whites_mask = feather(er(cv2.dilate(irisM.astype(np.uint8), np.ones((7, 7), np.uint8)) > 0, 0) & (clip | irisM), 1, 1.0)
    add('eyes_white', Ew, whites_mask, 'patch', 'head', state='iris_base')
    add('iris', FM, feather(irisM, 0, 0.6), 'iris', 'head')
    add('eye_clip', np.full((H, W, 3), 255, np.float32), feather(clip, 1, 0.7), 'clip', 'head')

    # -- face patches
    def patch(name, state, thr=None, grow=6, blur=3.5, region=None, src=None):
        region = features if region is None else region
        p = R(src or name)
        if not os.path.exists(p): return None
        E = get(src or name, True)
        m = diff_mask(E, thr=thr, region=region)
        area = int(m.sum())
        report['patches'][name] = area
        if area < 30:
            report['warnings'].append(f'{name}: edit changed almost nothing ({area}px)')
        # never carry the key colour, and outside the eye band never carry hair the edit re-drew
        notkey = np.clip((np.linalg.norm(E - MAGENTA, axis=2) - 90) / 80, 0, 1)
        a = feather(m, grow, blur) * feather(er(aF > 0.5, 2), 0, 1.5) * notkey
        add(name, E, a, 'patch', 'head', state=state)
        return m
    # eye states touch only the eye band, mouth shapes only the band below it, so any
    # eye state can play over any mouth shape
    ecy = np.mean([e['cy'] for e in eyes]); eh = np.mean([e['h'] for e in eyes])
    rows = np.arange(H)[:, None]
    # lids only: a blink must not touch the brows (an expression's brows stay put through it)
    ecx = np.mean([e['cx'] for e in eyes]); ed = abs(eyes[1]['cx'] - eyes[0]['cx'])
    cols = np.arange(W)[None, :]
    span = lambda k: np.abs(cols - ecx) < k * ed   # side hair the edits re-drew stays out
    eye_band = features & (rows > ecy - 1.25 * eh) & (rows < ecy + 1.3 * eh) & span(1.05)
    mouth_band = features & (rows > ecy + 1.6 * eh) & span(0.7)
    patch('eyes_half', 'eyes:half', region=eye_band)
    patch('eyes_closed', 'eyes:closed', region=eye_band)
    mA = patch('mouth_a', 'mouth:a', region=mouth_band, grow=3, blur=2)
    patch('mouth_i', 'mouth:i', region=mouth_band, grow=3, blur=2); patch('mouth_o', 'mouth:o', region=mouth_band, grow=3, blur=2)
    # an expression is cut in two: its eyes + brows (above the split) and its mouth (below), so a line spoken
    # in that mood can still flap: an open mouth (a laugh, a gasp) flaps against the rest mouth, a closed one
    # (a pout, a frown) against the a / i / o shapes
    exprs, expr_mouth = [], {}
    # the mouth box: the widest mouth shape (a) grown by half its width and a little height; blush and
    # cheeks outside it stay with the eyes, so they never flicker while the mouth flaps
    dark_a, mbox = None, np.zeros((H, W), bool)
    if mA is not None and mA.any():
        # the deep pink-red inside an open mouth, as a filled blob (an opening drops coloured lineart, blush is too pale)
        # (counted only where the master had none: a tan skin in shade can be that red too)
        red = lambda F: cv2.morphologyEx(((F[..., 0] - F[..., 1] > 60) & (F[..., 0] > 120) & (F[..., 1] < 140)).astype(np.uint8),
                                         cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)).astype(bool)
        red0 = cv2.dilate(red(M0).astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool)
        mouth_in = lambda F: red(F) & ~red0
        dark_a = int((mouth_in(get('mouth_a', True)) & mA).sum())
        my_, mx_ = np.nonzero(mA); mw_, mh_ = np.ptp(mx_) + 1, np.ptp(my_) + 1
        mbox[max(0, int(my_.min() - 0.5 * mh_ - 4)):int(my_.max() + 0.6 * mh_ + 4), max(0, int(mx_.min() - 0.45 * mw_)):int(mx_.max() + 0.45 * mw_)] = True
    else:
        mbox = rows >= ecy + 1.45 * eh
    for f in sorted(os.listdir(args.raw)):
        if f.startswith('expr_') and f.endswith('.png'):
            n = f[:-4]; e = n[5:]
            patch(n, 'expr:' + e, grow=8, blur=4, region=features & span(1.15) & ~mbox)
            mm = patch(n + '_mouth', 'exprm:' + e, src=n, grow=4, blur=2.5, region=features & mbox)
            kind = None
            if mm is not None and mm.sum() >= 30:
                dark = int((mouth_in(get(n, True)) & cv2.dilate(mm.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)).sum())
                kind = 'open' if dark >= 40 else 'closed'      # a closed mouth adds no interior at all (0 px)
                report.setdefault('expr_mouth', {})[e] = dict(px=int(mm.sum()), dark=dark, kind=kind)
            exprs.append(e); expr_mouth[e] = kind

    add('front_hair', Ffront, aFront, 'front_hair', 'head')

    # -- landmarks
    ys, xs = np.nonzero(aF > 0.5)
    mid = (xs > fx + fw * 0.4) & (xs < fx + fw * 0.6)
    chin = int(ys[mid].max())
    mouth = None
    if mA is not None and mA.any():
        n_, l_, st_, _ = cv2.connectedComponentsWithStats(mA.astype(np.uint8), 8)
        big = 1 + int(np.argmax(st_[1:, cv2.CC_STAT_AREA])); mA = l_ == big
        my, mx = np.nonzero(mA); mouth = dict(cx=float(mx.mean()), cy=float(my.mean()), w=int(np.ptp(mx) + 1), h=int(np.ptp(my) + 1))
    by, bx = np.nonzero(aBo > 0.5)
    neck_row = aBo[min(H - 1, chin + fh // 8)] > 0.5
    nx = np.nonzero(neck_row)[0]
    hx, hy, hw, hh = bbox(np.maximum(aB, aFront) > 0.5, 0.5, 0)
    lm = dict(
        face=dict(x=fx, y=fy, w=fw, h=fh), chin=dict(x=float(xs[mid].mean()), y=chin),
        eyes=eyes, mouth=mouth,
        neck=dict(x=float(nx.mean()) if len(nx) else float(fx + fw / 2), y=float(chin + 0.05 * fh)),
        hair=dict(x=hx, y=hy, w=hw, h=hh),
        brow_y=float(min(e['cy'] - e['h'] * 0.9 for e in eyes)),
        body=dict(top=int(by.min()), bottom=int(by.max()), left=int(bx.min()), right=int(bx.max())),
        figure=dict(zip(['x', 'y', 'w', 'h'], bbox(aM > 0.5, 0.5, 0))),
    )

    # -- restack at rest (base layers + whites + iris clipped + front hair) vs master
    clipA = feather(clip, 1, 0.8)
    def restack():
        acc = np.zeros((H, W, 3), np.float32); A = np.zeros((H, W), np.float32)
        for p in parts:
            if p['role'] == 'clip' or p.get('state', 'base') not in ('base', 'iris_base'):
                continue
            a = p['a'] * clipA if p['role'] == 'iris' else p['a']
            acc = acc * (1 - a[..., None]) + p['F'] * a[..., None]; A = A + a * (1 - A)
        return acc, A
    inside = aM > 0.98
    acc, A = restack()
    err0 = np.abs(acc - FM).max(2) * inside

    # -- residual pass: what the isolations got wrong goes back as the master's own pixels.
    # Hair-coloured misses (locks in front of the ears, strands over the coat) join the
    # front hair so they sway with it; anything else becomes a fix layer on the head
    # (above the chin) or the body (below).
    resid = clean((err0 > 30) & inside, 3, 3, 25) | (inside & (A < 0.9))
    lab = lambda X: cv2.cvtColor((X.reshape(-1, 1, 3) / 255).astype(np.float32), cv2.COLOR_RGB2LAB).reshape(-1, 3)
    hl = lab(FM[(aE > 0.9) & (aM > 0.98)]); mu = hl.mean(0); ic = np.linalg.inv(np.cov(hl.T) + np.eye(3) * 1e-3)
    dd = lab(FM) - mu; maha = np.sqrt(np.einsum('ij,jk,ik->i', dd, ic, dd)).reshape(H, W)
    near_hair = cv2.dilate(((aE > 0.5) | (aB > 0.5)).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41))) > 0
    near_front = cv2.dilate((aE > 0.5).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31))) > 0
    below = np.arange(H)[:, None] > int(np.nonzero(aF > 0.5)[0].max())
    hairlike = clean(resid & (maha < 3.2), 0, 3, 30) & near_hair & (near_front | ~below)
    # pixels no layer covers at all are mostly fine outer strands: give them to the hair they
    # hang from, so they swing with it
    holes = inside & (A < 0.9) & ~hairlike
    to_front = holes & near_front
    near_back = cv2.dilate((aB > 0.5).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31))) > 0
    to_back = holes & ~near_front & near_back
    hairlike = hairlike | to_front
    bp = next(p for p in parts if p['name'] == 'back_hair')
    mb = np.maximum(feather(to_back, 1, 0.7), to_back) * aM
    bp['F'] = bp['F'] * (1 - mb[..., None]) + FM * mb[..., None]; bp['a'] = np.maximum(bp['a'], mb)
    # thin leftovers elsewhere (single strands, 1-2 px outlines) would ghost when the hair moves: drop
    # them, but never leave a hole
    other = clean(resid & ~hairlike & ~to_back, 0, 3, 30) | (holes & ~to_front & ~to_back)
    y_split = lm_chin = int(np.nonzero(aF > 0.5)[0].max())
    rows = np.arange(H)[:, None]
    fp = next(p for p in parts if p['name'] == 'front_hair')
    mh = np.maximum(feather(hairlike, 2, 1.0), hairlike) * aM
    fp['F'] = fp['F'] * (1 - mh[..., None]) + FM * mh[..., None]
    fp['a'] = np.maximum(fp['a'], mh)
    def insert_after(name, new):
        i = next(k for k, p in enumerate(parts) if p['name'] == name); parts.insert(i + 1, new)
    fx_head = np.maximum(feather(other & (rows <= y_split), 2, 1.0), other & (rows <= y_split)) * aM
    fx_body = np.maximum(feather(other & (rows > y_split), 2, 1.0), other & (rows > y_split)) * aM
    last_body = [p['name'] for p in parts if p['group'] == 'body'][-1]
    if fx_body.sum() > 20: insert_after(last_body, dict(name='body_fix', F=FM, a=fx_body, role='fix', group='body'))
    if fx_head.sum() > 20: insert_after('face', dict(name='face_fix', F=FM, a=fx_head, role='fix', group='head'))
    report['residual'] = dict(hair_px=int(hairlike.sum()), head_px=int((other & (rows <= y_split)).sum()),
                              body_px=int((other & (rows > y_split)).sum()))

    # patches sit under the front hair: drop what the hair covers so nothing ghosts when it sways
    under = feather(fp['a'] > 0.85, 0, 0.8)
    for p in parts:
        if p['role'] == 'patch': p['a'] = p['a'] * (1 - under)

    # under the chin: what the body isolation drew behind the face is its own neck and collar, not the
    # master's, and it shows (with the edge of body_fix across it) the moment the chin lifts. Grow the
    # master's first visible row below the chin upward instead, a little darker: the chin's shadow.
    bp = next(p for p in parts if p['name'] == 'body')
    Fb, ab = bp['F'].copy(), bp['a'].copy()
    top = max(0, int(chin0 - 0.45 * _fh)); filled = 0
    for c in range(_fx, _fx + _fw):
        col = (aF[:, c] > 0.3)
        ys = np.nonzero(~col[top:] & (aM[top:, c] > 0.9))[0]
        if not len(ys): continue
        y1 = top + int(ys[0])
        if y1 <= chin0 - 0.5 * _fh or y1 > chin0 + 0.25 * _fh or not col[max(top, y1 - 2)]: continue
        src = FM[min(H - 1, y1 + 2), c]
        for y in range(top, y1):
            if col[y]:
                k = 0.86 + 0.14 * (y1 - y) / max(1, y1 - top)       # darkest right under the jaw
                Fb[y, c] = src * k; ab[y, c] = 1.0; filled += 1
    bp['F'], bp['a'] = Fb, ab
    report['under_chin_px'] = filled
    acc, A = restack()
    err = np.abs(acc - FM).max(2) * inside
    report['restack'] = dict(before_fix_mean=float(err0[inside].mean()),
                             mean=float(err[inside].mean()), p99=float(np.percentile(err[inside], 99)),
                             over40=float((err[inside] > 40).mean()))
    hole = inside & (A < 0.9)
    report['restack']['holes_px'] = int(hole.sum())
    Image.fromarray(np.dstack([acc, A * 255]).clip(0, 255).astype(np.uint8), 'RGBA').save(os.path.join(args.out, 'qa', 'restack.png'))
    heat = cv2.applyColorMap(np.clip(np.maximum(err, err0 * 0.35) * 3, 0, 255).astype(np.uint8), cv2.COLORMAP_INFERNO)
    cv2.imwrite(os.path.join(args.out, 'qa', 'restack-diff.png'), heat)

    # -- write parts
    sc = args.scale
    rig_parts = []
    for z, p in enumerate(parts):
        a = p['a']
        x, y, w, h = bbox(a)
        F = p['F'][y:y + h, x:x + w]; aa = a[y:y + h, x:x + w]
        if sc != 1.0:
            nw, nh = max(1, round(w * sc)), max(1, round(h * sc))
            F = cv2.resize(F, (nw, nh), interpolation=cv2.INTER_AREA); aa = cv2.resize(aa, (nw, nh), interpolation=cv2.INTER_AREA)
        # premultiply-safe edges: bleed colour into transparent pixels so mip/filtering never pulls magenta or black
        F = bleed(F, aa)
        rgba = np.dstack([F, aa * 255]).clip(0, 255).astype(np.uint8)
        fn = p['name'] + '.webp'
        Image.fromarray(rgba, 'RGBA').save(os.path.join(args.out, 'parts', fn), 'WEBP', quality=args.quality, method=6, alpha_quality=100)
        e = dict(name=p['name'], file='parts/' + fn, role=p['role'], group=p['group'], z=z,
                 x=round(x * sc, 2), y=round(y * sc, 2), w=rgba.shape[1], h=rgba.shape[0])
        if 'state' in p: e['state'] = p['state']
        rig_parts.append(e)

    def S(v):
        if isinstance(v, dict): return {k: S(x) for k, x in v.items()}
        if isinstance(v, list): return [S(x) for x in v]
        if isinstance(v, (int, float, np.integer, np.floating)): return round(float(v) * sc, 2)
        return v
    rig = dict(version=1, canvas=dict(w=round(W * sc), h=round(H * sc)), parts=rig_parts,
               landmarks=S(lm), expressions=exprs, expr_mouth=expr_mouth,
               mouths=[m for m in ('a', 'i', 'o') if os.path.exists(R('mouth_' + m))],
               blink=['open', 'half', 'closed'] if os.path.exists(R('eyes_half')) else ['open', 'closed'])
    with open(os.path.join(args.out, 'rig.json'), 'w') as f: json.dump(rig, f, indent=1)

    # -- layer sheet for eyes
    thumbs = []
    for p in parts:
        a = p['a']; x, y, w, h = bbox(a)
        if w < 4: continue
        t = np.dstack([p['F'][y:y + h, x:x + w], a[y:y + h, x:x + w]])
        bg = np.zeros((h, w, 3), np.float32) + 60; bg[(np.indices((h, w)).sum(0) // 12) % 2 == 0] = 90
        im = bg * (1 - t[..., 3:]) + t[..., :3] * t[..., 3:]
        s = 220 / max(h, w); im = cv2.resize(im, (max(1, int(w * s)), max(1, int(h * s))), interpolation=cv2.INTER_AREA)
        cell = np.zeros((240, 240, 3), np.float32) + 30
        cell[10:10 + im.shape[0], 10:10 + im.shape[1]] = im
        cell = cell.clip(0, 255).astype(np.uint8)
        cv2.putText(cell, p['name'], (6, 236), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (255, 255, 255), 1, cv2.LINE_AA)
        thumbs.append(cell)
    cols = 8; rows = (len(thumbs) + cols - 1) // cols
    sheet = np.zeros((rows * 240, cols * 240, 3), np.uint8)
    for i, t in enumerate(thumbs): sheet[(i // cols) * 240:(i // cols + 1) * 240, (i % cols) * 240:(i % cols + 1) * 240] = t
    Image.fromarray(sheet.clip(0, 255).astype(np.uint8)).save(os.path.join(args.out, 'qa', 'layers.jpg'), quality=85)

    # key fringe: magenta left in the keyed layers (a pink-purple outline on every frame)
    fringe = 0
    for p in parts:
        if p['role'] in ('back_hair', 'body', 'accessory', 'front_hair'):
            F_, a_ = p['F'], p['a']
            fringe += int(((a_ > 0.05) & (np.minimum(F_[..., 0], F_[..., 2]) - F_[..., 1] > 35) & (np.abs(F_[..., 0] - F_[..., 2]) < 0.45 * np.maximum(F_[..., 0], F_[..., 2]))).sum())
    report['fringe_px'] = fringe
    with open(os.path.join(args.out, 'qa', 'report.json'), 'w') as f: json.dump(report, f, indent=1)
    r = report['restack']
    print(f"parts {len(rig_parts)}  restack mean {r['mean']:.2f}  p99 {r['p99']:.1f}  >40: {r['over40']*100:.2f}%  holes {r['holes_px']}px  fringe {fringe}px")
    for w in report['warnings']: print('warning:', w)
    if r['p99'] > 60 or r['holes_px'] > 400:
        print('FAIL: the layers do not rebuild the master (see qa/restack-diff.png)'); sys.exit(2)
    if fringe > 200:
        print('FAIL: magenta fringe left on the keyed layers (see qa/layers.jpg); a magenta in the design itself is not allowed'); sys.exit(2)

def bleed(F, a, it=12, thr=0.02):
    """Push opaque colours outward into transparent pixels (alpha untouched)."""
    F = F.copy(); w = (a > thr).astype(np.float32)
    k = np.ones((3, 3), np.float32)
    for _ in range(it):
        if w.min() > 0: break
        s = cv2.filter2D(F * w[..., None], -1, k); c = cv2.filter2D(w, -1, k)
        grow = (w == 0) & (c > 0)
        F[grow] = s[grow] / c[grow][..., None]; w = np.maximum(w, grow.astype(np.float32))
    return F

if __name__ == '__main__':
    main()
