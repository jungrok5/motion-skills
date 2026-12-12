#!/usr/bin/env python3
"""Look at raw footage before editing: what each clip / photo shows, where it is sharp, steady and bright,
where people talk (and what they say), where faces are.

Usage: python3 vlog-shorts/scripts/analyze.py <footage-dir> [--out analysis] [--no-asr] [--asr-model small]

Writes <out>/analysis.json, one timestamped contact sheet per clip (<out>/sheets/<name>.jpg), one sheet of the
photos, and <out>/OVERVIEW.md — read the sheets and the overview, then write the edit plan.
"""
import argparse, json, math, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import FONT_DIR, probe, VIDEO_EXT, IMAGE_EXT, detect_faces  # noqa: E402

SHEET_W = 240


def font(size):
    return ImageFont.truetype(os.path.join(FONT_DIR, "Pretendard-Bold.subset.otf"), size)


def decode_small(src, fps, width=SHEET_W):
    w, h, dur, _ = probe(src)[:4]
    sh = int(round(width * h / w / 2) * 2)
    cmd = ["ffmpeg", "-v", "error", "-i", src, "-vf", f"fps={fps},scale={width}:{sh}", "-f", "rawvideo",
           "-pix_fmt", "rgb24", "-"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    n = len(raw) // (width * sh * 3)
    return np.frombuffer(raw[: n * width * sh * 3], np.uint8).reshape(n, sh, width, 3)


def sharpness(gray):
    g = gray.astype(np.float32)
    lap = -4 * g[1:-1, 1:-1] + g[:-2, 1:-1] + g[2:, 1:-1] + g[1:-1, :-2] + g[1:-1, 2:]
    return float(lap.var())


def faces(rgb):
    return detect_faces(rgb)


def sheet(frames, times, cols=8, label=None):
    n = len(frames); rows = math.ceil(n / cols)
    h, w = frames[0].shape[:2]
    img = Image.new("RGB", (cols * w, rows * h + (34 if label else 0)), (16, 16, 16))
    d = ImageDraw.Draw(img); f = font(18)
    y0 = 0
    if label:
        d.text((8, 6), label, font=font(20), fill=(255, 255, 255)); y0 = 34
    for i, (fr, t) in enumerate(zip(frames, times)):
        x, y = (i % cols) * w, y0 + (i // cols) * h
        img.paste(Image.fromarray(fr), (x, y))
        d.rectangle((x, y, x + 74, y + 24), fill=(0, 0, 0))
        d.text((x + 5, y + 2), f"{t:5.1f}s", font=f, fill=(255, 220, 80))
    return img


def asr(paths, model_name):
    from faster_whisper import WhisperModel
    import soundfile as sf
    m = WhisperModel(model_name, device="cpu", compute_type="int8")
    out = {}
    for p in paths:
        wav = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                             capture_output=True).stdout
        a = np.frombuffer(wav, np.float32)
        if len(a) < 16000 * 0.5:
            out[p] = []; continue
        segs, _ = m.transcribe(a, language="ko", vad_filter=True)
        out[p] = [{"start": round(s.start, 2), "end": round(s.end, 2), "text": s.text.strip()} for s in segs]
    return out


def loudness(src):
    r = subprocess.run(["ffmpeg", "-i", src, "-vn", "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True)
    mean = [l for l in r.stderr.splitlines() if "mean_volume" in l]
    return float(mean[0].split(":")[1].split()[0]) if mean else None


def windows(per_sec, step, dur, min_len=1.5):
    """Runs of seconds that are sharp, steady and lit: candidates for a shot."""
    if not per_sec: return []
    sh = np.array([p["sharp"] for p in per_sec]); mo = np.array([p["motion"] for p in per_sec])
    br = np.array([p["bright"] for p in per_sec])
    good = (sh >= np.median(sh) * 0.6) & (mo <= max(18.0, np.median(mo) * 1.8)) & (br > 35)
    out, s = [], None
    for i, g in enumerate(list(good) + [False]):
        if g and s is None: s = i
        if not g and s is not None:
            if (i - s) * step >= min_len: out.append([per_sec[s]["t"], round(min(dur, per_sec[i - 1]["t"] + step), 2)])
            s = None
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("footage"); ap.add_argument("--out", default="analysis")
    ap.add_argument("--no-asr", action="store_true"); ap.add_argument("--asr-model", default="small")
    a = ap.parse_args()
    os.makedirs(os.path.join(a.out, "sheets"), exist_ok=True)
    files = sorted(os.path.join(a.footage, f) for f in os.listdir(a.footage) if not f.startswith("."))
    vids = [f for f in files if os.path.splitext(f)[1].lower() in VIDEO_EXT]
    imgs = [f for f in files if os.path.splitext(f)[1].lower() in IMAGE_EXT]
    res = {"footage": os.path.abspath(a.footage), "clips": [], "photos": []}
    talk = asr([v for v in vids if probe(v)[3]], a.asr_model) if not a.no_asr else {}
    for v in vids:
        w, h, dur, has_audio, fps = probe(v)
        step = 0.5 if dur <= 12 else (1.0 if dur <= 40 else 2.0)
        fr = decode_small(v, 1 / step)
        times = [round(i * step, 2) for i in range(len(fr))]
        per = []
        prev = None
        for i, (f, t) in enumerate(zip(fr, times)):
            g = f.mean(2)
            mo = float(np.abs(g - prev).mean()) if prev is not None else 0.0
            per.append({"t": t, "sharp": round(sharpness(g), 1), "bright": round(float(g.mean()), 1),
                        "motion": round(mo, 1), "faces": len(faces(f))})
            prev = g
        name = os.path.basename(v)
        sheet(fr, times, label=f"{name}  {w}x{h}  {dur:.1f}s").save(os.path.join(a.out, "sheets", name + ".jpg"), quality=82)
        res["clips"].append({"file": name, "path": os.path.abspath(v), "w": w, "h": h, "dur": round(dur, 2),
                             "fps": fps, "portrait": h > w, "has_audio": has_audio,
                             "mean_db": loudness(v) if has_audio else None, "per_step": per, "step": step,
                             "good_windows": windows(per, step, dur),
                             "faces_seen": int(sum(p["faces"] > 0 for p in per)),
                             "speech": talk.get(v, [])})
    thumbs = []
    for p in imgs:
        im = ImageOps.exif_transpose(Image.open(p)).convert("RGB")
        g = np.asarray(im.resize((SHEET_W, int(SHEET_W * im.height / im.width)))).astype(np.uint8)
        thumbs.append(g)
        res["photos"].append({"file": os.path.basename(p), "path": os.path.abspath(p), "w": im.width, "h": im.height,
                              "portrait": im.height > im.width, "sharp": round(sharpness(g.mean(2)), 1),
                              "bright": round(float(g.mean()), 1), "faces": len(faces(g))})
    if thumbs:
        hmax = max(t.shape[0] for t in thumbs)
        padded = [np.pad(t, ((0, hmax - t.shape[0]), (0, 0), (0, 0))) for t in thumbs]
        sheet(padded, list(range(1, len(padded) + 1)), cols=6, label="photos (number = order in OVERVIEW.md)").save(
            os.path.join(a.out, "sheets", "_photos.jpg"), quality=82)
    json.dump(res, open(os.path.join(a.out, "analysis.json"), "w"), ensure_ascii=False, indent=1)
    lines = [f"# Footage overview — {res['footage']}", ""]
    for c in res["clips"]:
        lines.append(f"## {c['file']} — {c['dur']} s, {'portrait' if c['portrait'] else 'landscape'} {c['w']}x{c['h']}"
                     f"{', audio ' + str(c['mean_db']) + ' dB' if c['has_audio'] else ', no audio'}")
        lines.append(f"- sheet: sheets/{c['file']}.jpg")
        lines.append(f"- usable windows (sharp, steady, lit): {c['good_windows'] or 'none — shaky or dark throughout'}")
        if c["faces_seen"]: lines.append(f"- faces in {c['faces_seen']} sampled frames — consider `blur_faces`")
        for s in c["speech"]:
            lines.append(f"- speech {s['start']:.1f}–{s['end']:.1f}: {s['text']}")
        lines.append("")
    for i, p in enumerate(res["photos"], 1):
        lines.append(f"- photo {i}: {p['file']} {p['w']}x{p['h']} sharp {p['sharp']} bright {p['bright']}"
                     f"{', faces ' + str(p['faces']) if p['faces'] else ''}")
    open(os.path.join(a.out, "OVERVIEW.md"), "w").write("\n".join(lines) + "\n")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
