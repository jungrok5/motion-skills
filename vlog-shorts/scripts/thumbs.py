#!/usr/bin/env python3
"""Stills from a rendered Short: one frame per shot (for a cover / thumbnail pick or a samples page) and a wide poster.

    python3 thumbs.py out/short.mp4 [--shots 1,3,5] [--at 0.6] [--width 360] [--out out/thumbs]
                      [--poster out/poster.jpg --poster-shots 1,3,5,8]

Reads <video>.timing.json (written by render.py) for the shot times. --at is where in each shot (0–1) the frame is
taken (after the caption has popped in). Thumbs are JPEG at --width (9:16); the poster is 1200×675 with up to four
frames side by side on a blurred backdrop, ≤ 200 KB.
"""
import argparse, io, json, os, subprocess
from PIL import Image, ImageFilter


def frame(video, t, w):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t:.3f}", "-i", video, "-frames:v", "1", "-vf", f"scale={w}:-2",
                          "-f", "image2pipe", "-c:v", "png", "-"], capture_output=True, check=True).stdout
    return Image.open(io.BytesIO(raw)).convert("RGB")


def save_small(im, path, limit):
    for q in (86, 80, 74, 68, 62, 56):
        b = io.BytesIO(); im.save(b, "JPEG", quality=q, optimize=True, progressive=True)
        if b.tell() <= limit: break
    open(path, "wb").write(b.getvalue()); return b.tell()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("--shots", default="", help="1-based shot numbers (default: all)")
    ap.add_argument("--at", type=float, default=0.6)
    ap.add_argument("--width", type=int, default=360)
    ap.add_argument("--out", default="")
    ap.add_argument("--poster", default="")
    ap.add_argument("--poster-shots", default="")
    a = ap.parse_args()
    tm = json.load(open(os.path.splitext(a.video)[0] + ".timing.json"))
    tl = tm["timeline"]; total = tm["total"]
    pick = lambda spec: [int(x) for x in spec.split(",") if x.strip()] or list(range(1, len(tl) + 1))
    at = lambda i: min(total - 0.05, tl[i - 1][0] + tl[i - 1][1] * a.at)
    if a.out:
        os.makedirs(a.out, exist_ok=True)
        for i in pick(a.shots):
            p = os.path.join(a.out, f"shot{i:02d}.jpg")
            n = save_small(frame(a.video, at(i), a.width), p, 60_000)
            print(f"{p}  t={at(i):.2f}s  {n // 1024} KB")
    if a.poster:
        ids = pick(a.poster_shots)[:4]
        W, H = 1200, 675; g = 22
        w = min(round(615 * 9 / 16), (W - g * (len(ids) + 1)) // len(ids)); h = round(w * 16 / 9)
        frames = [frame(a.video, at(i), w) for i in ids]
        bg = frames[0].resize((W, round(W * 16 / 9))).crop((0, 0, W, H)).filter(ImageFilter.GaussianBlur(40))
        bg = Image.blend(bg, Image.new("RGB", (W, H), (12, 12, 14)), 0.55)
        gap = (W - len(frames) * w) / (len(frames) + 1)
        for k, f in enumerate(frames):
            bg.paste(f.resize((w, h)), (round(gap + k * (w + gap)), (H - h) // 2))
        n = save_small(bg, a.poster, 200_000)
        print(f"{a.poster}  {W}x{H}  {n // 1024} KB")


if __name__ == "__main__":
    main()
