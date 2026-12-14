"""The look, in numpy and Pillow, from the linear EXR (Combined + Mist):

    aerial haze  distance from the mist pass -> a warm grey veil that thickens with distance (the reference's
                 hazy city air); sky pixels are left as the physical sky drew them
    tone map     a filmic curve (ACES fit) after an exposure in stops, gentle highlight desaturation
    grade        warm highlights, cool shadows, saturation, contrast, a slight lift
    bloom        soft glow from highlights only
    upscale      to out_size (render 1280×720 -> 1920×1080), Lanczos, then a mild unsharp
    grain        fine luminance grain, after the upscale so it stays fine
    captions     the year and one line, top left, faded in and out (`caption.draw`)
    credit       the repository address, bottom right, small, every frame
    fades        to and from black per shot

Every value is in DEFAULT_LOOK and can be overridden in chronicle.py (`look=`) and per shot (`shot['look']`).
"""
import numpy as np
from PIL import Image, ImageFilter

DEFAULT_LOOK = dict(
    exposure=-3.2,            # stops applied to the linear render (a physical sky is bright: about -3)
    haze_dist=2600.0,         # metres for the veil to reach 63 %
    haze_start=40.0,
    haze_color=(0.80, 0.80, 0.80),  # linear, multiplied by the sky's own brightness near the horizon ('auto')
    haze_auto=True,
    haze_amount=0.85,
    contrast=1.06,
    saturation=0.88,
    warm=0.05,                # highlights towards amber, shadows towards teal
    lift=0.012,
    bloom=0.05,
    bloom_threshold=0.85,
    vignette=0.22,
    grain=0.018,
    sharpen=0.35,
    out_size=(1920, 1080),
)


def _blur(a, r):
    """Separable box blur repeated three times (≈ gaussian), on (H, W, C) or (H, W)."""
    if r < 1:
        return a
    out = a.astype(np.float32)
    for _ in range(3):
        for ax in (0, 1):
            c = np.cumsum(np.pad(out, [(r + 1, r) if k == ax else (0, 0) for k in range(out.ndim)], mode='edge'),
                          axis=ax)
            hi = np.take(c, np.arange(2 * r + 1, c.shape[ax]), axis=ax)
            lo = np.take(c, np.arange(0, c.shape[ax] - 2 * r - 1), axis=ax)
            out = (hi - lo) / (2 * r + 1)
    return out


def aces(x):
    return np.clip((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0, 1)


def to_srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def _win3(a):
    H, W = a.shape
    p = np.pad(a, 1, mode='edge')
    return np.stack([p[dy:dy + H, dx:dx + W] for dy in range(3) for dx in range(3)])


def haze_depth(mist):
    """-> (depth for the veil, how much of each pixel is sky). The mist pass is not denoised and is per-sample, and an
    edge pixel averages land and sky. Read raw, a lone pixel where samples saw through to the sky gets the full veil
    (white speckles in smoke and at figures' edges), and a ridge's edge pixels read as land halfway to the sky, so
    they get more veil than the ridge (a bright line along every skyline). So the distance is the nearest in a 3x3
    window (speckles go), and the share of sky in a pixel is read from the 3x3 median (which keeps edges where they
    are): mist mixes linearly, so median = land * near + sky * 1. A sky pixel next to land stays unveiled; an edge
    pixel is veiled as the land, by the share of it that is land."""
    w = _win3(mist)
    near = w.min(0)
    med = np.median(w, 0)
    land = np.where(near < 0.9999, np.clip((1 - med) / np.maximum(1 - near, 1e-6), 0, 1), 0.0)
    return near, 1 - land


def haze(rgb, mist, L, depth=20000.0):
    if mist is None or L['haze_amount'] <= 0:
        return rgb
    raw = mist
    mist, sky = haze_depth(raw)
    d = mist * depth
    tr = np.exp(-np.maximum(d - L['haze_start'], 0) / L['haze_dist'])
    hc = np.array(L['haze_color'], np.float32)
    if L.get('haze_auto', True):
        m = mist > 0.999
        if m.sum() > 200:
            rows = np.where(m.any(1))[0]
            lo = rows[int(len(rows) * 0.7):]                     # the lower part of the visible sky: the horizon
            sel = m.copy()
            sel[:lo[0] if len(lo) else 0] = False
            px = rgb[sel] if sel.sum() > 50 else rgb[m]
            hc = np.median(px, 0) * np.array(L['haze_color']) / 0.8
        else:
            lum = np.median(rgb.mean(-1))
            hc = hc * max(lum, 1e-3) * 1.6
    w = (1 - tr) * L['haze_amount'] * (1 - sky)
    return rgb * (1 - w[..., None]) + hc[None, None, :] * w[..., None]


def grade(x, L):
    """x: display-referred 0..1 (after the tone curve, before sRGB encoding)."""
    lum = x @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    x = lum[..., None] + (x - lum[..., None]) * L['saturation']
    w = L['warm']
    hi = np.clip((lum - 0.35) / 0.65, 0, 1)[..., None]
    lo = np.clip(1 - lum / 0.35, 0, 1)[..., None]
    x = x + hi * np.array([w, w * 0.35, -w * 0.6]) * 0.5 + lo * np.array([-w * 0.4, w * 0.05, w * 0.45]) * 0.35
    x = (x - 0.5) * L['contrast'] + 0.5
    x = L['lift'] + x * (1 - L['lift'])
    return np.clip(x, 0, 1)


def look(rgb, mist, L, fade=1.0, seed=0, out_size=None):
    """linear (H, W, 3) + mist -> PIL RGB image at out_size."""
    L = {**DEFAULT_LOOK, **(L or {})}
    x = haze(rgb, mist, L)
    x = x * (2.0 ** L['exposure'])
    if L['bloom'] > 0:
        b = np.maximum(x - L['bloom_threshold'], 0)
        h, w = b.shape[:2]
        k = max(1, int(w / 160))
        bs = b[::k, ::k]
        bl = _blur(bs, max(1, int(bs.shape[1] / 40)))
        bl = np.repeat(np.repeat(bl, k, 0), k, 1)[:h, :w]
        x = x + bl * L['bloom']
    lum = x @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    t = aces(x)
    tl = aces(lum)[..., None]
    t = tl + (t - tl) * np.clip(1.15 - tl * 0.4, 0.5, 1)          # highlights desaturate a little
    t = grade(t, L)
    h, w = t.shape[:2]
    if L['vignette']:
        yy, xx = np.mgrid[0:h, 0:w]
        r = np.hypot((xx - w / 2) / (w / 2), (yy - h / 2) / (h / 2)) / 1.414
        t = t * (1 - L['vignette'] * np.clip(r, 0, 1) ** 2.2)[..., None]
    t = t * fade
    img = Image.fromarray((to_srgb(t) * 255 + 0.5).astype(np.uint8))
    size = tuple(out_size or L['out_size'])
    if img.size != size:
        img = img.resize(size, Image.LANCZOS)
        if L['sharpen']:
            img = img.filter(ImageFilter.UnsharpMask(radius=1.4, percent=int(L['sharpen'] * 100), threshold=2))
    if L['grain']:
        a = np.asarray(img).astype(np.float32) / 255
        g = np.random.default_rng(seed).normal(0, 1, a.shape[:2]).astype(np.float32)
        g = (g + np.roll(g, 1, 0) * 0.5 + np.roll(g, 1, 1) * 0.5) / 1.6
        amt = L['grain'] * (0.6 + 0.8 * a.mean(-1) * (1 - a.mean(-1)) * 4) / 1.4
        a = np.clip(a + (g * amt)[..., None], 0, 1)
        img = Image.fromarray((a * 255 + 0.5).astype(np.uint8))
    return img
