"""On-screen type, in the reference's manner: a year set large in a condensed bold at the top left, one line under it
in small spaced capitals, both white with a soft shadow, faded in after the cut and out before the next. The
repository address sits small at the bottom right of every frame. The title card comes once, at the end.

Fonts (bundled, SIL OFL 1.1, see fonts/README.md): Barlow Condensed 700 / 500, JetBrains Mono.
"""
import os

from PIL import Image, ImageDraw, ImageFilter, ImageFont

FONTS = os.path.join(os.path.dirname(__file__), 'fonts')
_F = {}


def font(name, px):
    k = (name, px)
    if k not in _F:
        _F[k] = ImageFont.truetype(os.path.join(FONTS, name), px)
    return _F[k]


def _spaced(d, xy, text, f, fill, track):
    x, y = xy
    for ch in text:
        d.text((x, y), ch, font=f, fill=fill)
        x += d.textlength(ch, font=f) + track
    return x


def _width(d, text, f, track):
    return sum(d.textlength(ch, font=f) + track for ch in text) - track


def _shadowed(img, draw_fn, blur=None, shadow=110):
    W, H = img.size
    layer = Image.new('L', img.size, 0)
    draw_fn(ImageDraw.Draw(layer), 255)
    sh = layer.filter(ImageFilter.GaussianBlur(blur or max(2, H // 300)))
    black = Image.new('RGB', img.size, (0, 0, 0))
    img.paste(black, (0, 0), sh.point(lambda v: v * shadow // 255))
    return layer


def draw(img, year=None, line=None, alpha=1.0, place=None):
    """Year (large) and line (small caps) at the top left. alpha 0..1."""
    if alpha <= 0 or not (year or line):
        return img
    W, H = img.size
    m = int(H * 0.045)
    fy = font('BarlowCondensed-700.woff2', int(H * 0.052))
    fl = font('JetBrainsMono.woff2', int(H * 0.0165))
    track = H * 0.0035
    y_line = m + int(H * 0.058)

    def paint(d, v):
        if year:
            d.text((m, m), year, font=fy, fill=v)
        if line:
            _spaced(d, (m + 2, y_line), line.upper(), fl, v, track)
    a = max(0.0, min(1.0, alpha))
    base = img.copy()
    _shadowed(base, paint)
    mask = Image.new('L', img.size, 0)
    paint(ImageDraw.Draw(mask), 255)
    base.paste(Image.new('RGB', img.size, (246, 242, 232)), (0, 0), mask)
    return Image.blend(img, base, a)


def credit(img, text, alpha=0.55):
    if not text:
        return img
    W, H = img.size
    f = font('JetBrainsMono.woff2', int(H * 0.0135))
    d0 = ImageDraw.Draw(img)
    w = _width(d0, text, f, H * 0.001)
    x, y = W - w - H * 0.035, H - H * 0.035 - f.size
    mask = Image.new('L', img.size, 0)
    _spaced(ImageDraw.Draw(mask), (x, y), text, f, int(255 * alpha), H * 0.001)
    sh = mask.filter(ImageFilter.GaussianBlur(2)).point(lambda v: v // 2)
    img.paste(Image.new('RGB', img.size, (0, 0, 0)), (0, 0), sh)
    img.paste(Image.new('RGB', img.size, (240, 236, 226)), (0, 0), mask)
    return img


def title_card(img, title, sub=None, small=None, alpha=1.0, dim=0.45):
    """The end card over the last picture: the picture dimmed, the title centred in spaced condensed capitals, the
    place and years under it, and the copyright line small at the bottom."""
    if alpha <= 0:
        return img
    W, H = img.size
    dark = Image.blend(img, Image.new('RGB', img.size, (0, 0, 0)), dim * alpha)
    ft = font('BarlowCondensed-700.woff2', int(H * 0.085))
    fs = font('JetBrainsMono.woff2', int(H * 0.02))
    fm = font('JetBrainsMono.woff2', int(H * 0.0135))
    mask = Image.new('L', img.size, 0)
    d = ImageDraw.Draw(mask)
    tt = H * 0.012
    w = _width(d, title, ft, tt)
    ty = H * 0.42
    _spaced(d, ((W - w) / 2, ty), title, ft, 255, tt)
    if sub:
        ts = H * 0.006
        w2 = _width(d, sub.upper(), fs, ts)
        _spaced(d, ((W - w2) / 2, ty + ft.size * 1.25), sub.upper(), fs, 230, ts)
    if small:
        w3 = _width(d, small, fm, 1)
        _spaced(d, ((W - w3) / 2, H * 0.9), small, fm, 170, 1)
    mask = mask.point(lambda v: int(v * alpha))
    sh = mask.filter(ImageFilter.GaussianBlur(H // 200)).point(lambda v: v // 2)
    dark.paste(Image.new('RGB', img.size, (0, 0, 0)), (0, 0), sh)
    dark.paste(Image.new('RGB', img.size, (246, 242, 232)), (0, 0), mask)
    return dark
