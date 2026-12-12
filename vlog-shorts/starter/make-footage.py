#!/usr/bin/env python3
"""Make stand-in "phone footage" for the starter, in code: three short clips and one photo in starter/footage/.
Real use starts from the user's own clips; this only lets the quick start run from a clean copy.

  python3 vlog-shorts/starter/make-footage.py            → starter/footage/{street,sign,latte}.mp4, cake.jpg
"""
import math, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "footage")
W, H, FPS = 720, 1280, 30
rng = np.random.default_rng(3)


def encode(name, frames_fn, secs, audio=None):
    path = os.path.join(OUT, name)
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-"]
    if audio is not None:
        wav = path + ".wav"; import soundfile as sf; sf.write(wav, audio, 44100); cmd += ["-i", wav]
    cmd += ["-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p"] + (["-c:a", "aac", "-shortest"] if audio is not None else []) + [path]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for k in range(int(secs * FPS)):
        p.stdin.write(frames_fn(k / FPS).convert("RGB").tobytes())
    p.stdin.close(); p.wait()
    if audio is not None: os.remove(path + ".wav")
    print("wrote", path)


def shake(t, amp=6):
    return amp * math.sin(t * 2.3) + amp * 0.5 * math.sin(t * 5.1 + 1), amp * math.cos(t * 1.7) + amp * 0.4 * math.sin(t * 4.3)


# evening street: parallax blocks, lamps, bokeh
blocks = [(rng.uniform(0, 3000), rng.uniform(250, 700), rng.uniform(120, 260), rng.integers(0, 3)) for _ in range(40)]
bokeh = [(rng.uniform(0, 3000), rng.uniform(300, 1100), rng.uniform(10, 34), rng.choice([0, 1, 2])) for _ in range(70)]


def street(t):
    dx, dy = shake(t)
    img = Image.new("RGB", (W, H)); d = ImageDraw.Draw(img)
    for y in range(H):
        c = y / H; d.line((0, y, W, y), fill=(int(40 + 140 * c ** 2), int(40 + 70 * c), int(90 + 40 * c)))
    for x, h, w, layer in blocks:
        sp = (40, 70, 110)[layer]; xx = (x - t * sp * 3) % 3000 - 600 + dx
        top = H * 0.62 - h * (0.6 + 0.2 * layer) + dy
        d.rectangle((xx, top, xx + w, H), fill=(20 + 12 * layer, 18 + 10 * layer, 34 + 10 * layer))
        for wy in range(int(top) + 30, int(H * 0.8), 46):
            for wx in range(int(xx) + 16, int(xx + w) - 20, 38):
                if (wx * 7 + wy * 3) % 5 < 2: d.rectangle((wx, wy, wx + 16, wy + 22), fill=(255, 214, 140))
    glow = Image.new("RGB", (W, H)); g = ImageDraw.Draw(glow)
    for x, y, r, c in bokeh:
        xx = (x - t * 260) % 3000 - 600 + dx
        g.ellipse((xx - r, y - r + dy, xx + r, y + r + dy), fill=[(255, 190, 90), (255, 120, 140), (140, 200, 255)][c])
    glow = glow.filter(ImageFilter.GaussianBlur(8))
    img = Image.fromarray(np.clip(np.asarray(img, np.int16) + np.asarray(glow, np.int16) * 0.8, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(img); d.rectangle((0, H * 0.8 + dy, W, H), fill=(36, 34, 44))
    return img


def sign(t):
    z = 1 + 0.05 * t; img = Image.new("RGB", (W, H), (26, 22, 30)); d = ImageDraw.Draw(img)
    d.rectangle((0, H * 0.55, W, H), fill=(58, 44, 40))
    for i in range(9): d.rectangle((40 + i * 76, H * 0.55, 40 + i * 76 + 60, H * 0.95), fill=(70, 54, 48))
    cx, cy = W / 2 + shake(t, 3)[0], H * 0.36 + shake(t, 3)[1]
    r = 170 * z
    glow = Image.new("RGB", (W, H)); g = ImageDraw.Draw(glow)
    g.ellipse((cx - r * 1.3, cy - r * 1.3, cx + r * 1.3, cy + r * 1.3), fill=(120, 230, 180))
    img = Image.blend(img, glow.filter(ImageFilter.GaussianBlur(60)), 0.35); d = ImageDraw.Draw(img)
    d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=(170, 255, 210), width=int(14 * z))
    # a cup glyph inside the sign
    d.rounded_rectangle((cx - 70 * z, cy - 40 * z, cx + 60 * z, cy + 70 * z), radius=int(18 * z), outline=(170, 255, 210), width=int(12 * z))
    d.arc((cx + 30 * z, cy - 15 * z, cx + 100 * z, cy + 45 * z), -90, 90, fill=(170, 255, 210), width=int(12 * z))
    for k in range(3):
        x = cx - 40 * z + k * 40 * z; ph = t * 3 + k
        d.line([(x + 8 * math.sin(ph + y / 14), cy - 60 * z - y) for y in range(0, int(60 * z), 4)], fill=(170, 255, 210), width=int(8 * z))
    return img


def latte(t):
    img = Image.new("RGB", (W, H), (150, 112, 82)); d = ImageDraw.Draw(img)
    for i in range(0, H, 34): d.line((0, i, W, i + 40), fill=(140, 104, 76), width=6)
    dx, dy = shake(t, 4); cx, cy = W / 2 + dx, H * 0.47 + dy
    d.ellipse((cx - 300, cy - 300, cx + 300, cy + 300), fill=(238, 234, 226))
    d.ellipse((cx - 205, cy - 205, cx + 205, cy + 205), fill=(250, 248, 244))
    d.ellipse((cx - 180, cy - 180, cx + 180, cy + 180), fill=(176, 120, 70))
    s = 1 + 0.02 * math.sin(t * 2)
    heart = [(cx + 95 * s * (16 * math.sin(a) ** 3) / 16, cy + 10 - 95 * s * (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)) / 16)
             for a in np.linspace(0, 2 * math.pi, 100)]
    d.polygon(heart, fill=(246, 236, 220))
    d.arc((cx + 170, cy - 80, cx + 330, cy + 80), -70, 70, fill=(238, 234, 226), width=34)
    steam = Image.new("L", (W, H)); sd = ImageDraw.Draw(steam)
    for k in range(5):
        x0 = cx - 120 + k * 60; ph = t * 1.6 + k * 1.3
        sd.line([(x0 + 30 * math.sin(ph + y / 60), cy - 60 - y - (t * 40 % 80)) for y in range(0, 360, 6)], fill=90, width=26)
    steam = steam.filter(ImageFilter.GaussianBlur(18))
    img.paste((255, 255, 255), (0, 0), steam)
    return img


def cake_photo():
    img = Image.new("RGB", (1500, 2000), (232, 226, 214)); d = ImageDraw.Draw(img)
    d.ellipse((150, 520, 1350, 1720), fill=(250, 250, 246)); d.ellipse((240, 610, 1260, 1630), fill=(244, 242, 236))
    pts = [(430, 1400), (1100, 1400), (900, 820)]
    layers = [(244, 228, 200), (120, 70, 50), (250, 240, 224), (196, 90, 110), (250, 240, 224), (120, 70, 50)]
    for i, c in enumerate(layers):
        y0 = 1400 - i * 90; y1 = y0 - 90
        d.polygon([(430 + i * 30, y0), (1100 - i * 10, y0), (1100 - i * 10, y1), (430 + i * 30, y1)], fill=c)
    d.polygon([(460, 860), (1090, 860), (1040, 800), (520, 790)], fill=(255, 250, 244))
    for x in (600, 760, 920): d.ellipse((x - 40, 730, x + 40, 810), fill=(206, 40, 70))
    return img.filter(ImageFilter.GaussianBlur(1.2))


def speech_audio(secs):
    """A friend saying something over café noise — so the starter has a speech shot to keep and caption."""
    n = int(secs * 44100); a = (np.random.default_rng(1).standard_normal(n) * 0.01).astype(np.float32)
    try:
        from supertonic import TTS
        tts = TTS(model="supertonic-3"); np.random.seed(5)
        wav, _ = tts.synthesize("와, 하트 진짜 귀엽다!", voice_style=tts.get_voice_style("M2"), lang="ko", speed=1.05)
        v = wav.squeeze().astype(np.float32)
        if tts.sample_rate != 44100:
            v = np.interp(np.arange(int(len(v) * 44100 / tts.sample_rate)) * tts.sample_rate / 44100, np.arange(len(v)), v).astype(np.float32)
        i = int(0.8 * 44100); a[i:i + len(v)] += v[: n - i] * 0.8
    except Exception as e:  # no TTS yet: the clip just has room tone
        print("speech skipped:", e, file=sys.stderr)
    return a


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    encode("street.mp4", street, 4.5)
    encode("sign.mp4", sign, 3.5)
    encode("latte.mp4", latte, 5.0, speech_audio(5.0))
    cake_photo().save(os.path.join(OUT, "cake.jpg"), quality=90); print("wrote", os.path.join(OUT, "cake.jpg"))
