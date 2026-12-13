#!/usr/bin/env python3
"""Render a vertical Short from an edit plan (plan.json): shots from the raw footage, narration, captions,
stickers, transitions, filters, face mosaic, original sound where people talk, music ducked under every voice.

Usage (from the project folder):
  python3 <skill>/scripts/render.py plan.json out/short.mp4             # full 1080x1920
  python3 <skill>/scripts/render.py plan.json out/preview.mp4 --preview # half size, fast
  python3 <skill>/scripts/render.py plan.json out/board.jpg --storyboard # one captioned frame per shot
  python3 <skill>/scripts/render.py plan.json out/web --web             # stills + overlays for player/index.html
  python3 <skill>/scripts/render.py plan.json out/line03.mp4 --preview --shots 2-4  # just around line 3 (lines.py preview)

Writes out/short.mp4, out/short.srt (captions) and out/short.timing.json (read by check.py).
The plan format is references/PLAN.md.
"""
import argparse, json, math, os, subprocess, sys, tempfile, zlib
import numpy as np, soundfile as sf
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import FONT_DIR, HERE, SR, probe, resolve, detect_faces  # noqa: E402
import bgm as bgmlib  # noqa: E402
import tts  # noqa: E402

W0, H0 = 1080, 1920


# ============================== plan ==============================
def load_plan(path):
    plan = json.load(open(path))
    base = os.path.dirname(os.path.abspath(path))
    d = plan
    d.setdefault("size", [W0, H0]); d.setdefault("fps", 30)
    d.setdefault("style", "pop"); d.setdefault("accent", "#ffd640")
    d.setdefault("filter", "none"); d.setdefault("blur_faces", False)
    d["voice"] = tts.resolve(d.get("voice") or {})  # a preset id in name ("adam") → its engine / name / speed / pitch
    d["voice"].setdefault("lead", 0.12)
    d.setdefault("music", {"engine": "procedural"}); d.setdefault("music_db", -12)
    d.setdefault("beat_sync", False); d.setdefault("cap_y", 0.69)
    return plan, base


def hexrgb(h):
    h = h.lstrip("#"); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


# ============================== audio: voice ==============================
def load_audio(path, mono=True):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1" if mono else "2", "-ar", str(SR),
                          "-f", "f32le", "-"], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.float32)
    return a if mono else a.reshape(-1, 2)


def narration(plan, base):
    """One trimmed mono clip per shot (None where the shot has no line). Lines are cached per voice + words + seed in
    <project>/cache/voice/, so changing one line re-speaks only that line."""
    v = plan["voice"]; out = [None] * len(plan["shots"]); items = []
    for i, s in enumerate(plan["shots"]):
        if s.get("say_file"):
            out[i] = tts.trim(load_audio(resolve(base, s["say_file"]))); continue
        if not s.get("say"): continue
        sv = tts.resolve(s["say_voice"], v) if s.get("say_voice") else dict(v)  # a second voice for a punchline
        if "say_speed" in s: sv["speed"] = s["say_speed"]
        if "say_pitch" in s: sv["pitch"] = s["say_pitch"]
        sv.pop("lead", None)
        items.append((i, (sv, s["say"], s.get("say_seed", 0))))
    for (i, _), x in zip(items, tts.lines([it for _, it in items], os.path.join(base, "cache", "voice"))):
        out[i] = x
    return out


# ============================== timing ==============================
def timeline(plan, voices):
    v = plan["voice"]; bpm = plan["music"].get("bpm", 100)
    grid = 60.0 / bpm * plan.get("beat_div", 1)
    t = 0.0; tl = []
    for s, vo in zip(plan["shots"], voices):
        vd = len(vo) / SR if vo is not None else 0
        d = max(s.get("min", 1.2), vd + v["lead"] + s.get("tail", 0.28) if vo is not None else 0)
        if s.get("speech"):
            d = max(d, (s["out"] - s.get("in", 0)) / s.get("rate", 1.0))
        if "len" in s: d = max(d, s["len"])
        end = t + d
        if plan["beat_sync"]:
            end = math.ceil((end - 0.02) / grid) * grid
        tl.append((t, end - t)); t = end
    return tl


# ============================== audio: mix ==============================
def whoosh(dur=0.34, seed=1):
    rng = np.random.default_rng(seed); n = int(dur * SR); t = np.arange(n) / SR
    x = rng.standard_normal(n); fc = 300 + 5200 * np.sin(np.pi * t / dur) ** 2
    a = np.exp(-2 * np.pi * fc / SR); y = np.zeros(n); s = 0.0
    for i in range(n):
        s = a[i] * s + (1 - a[i]) * x[i]; y[i] = s
    return (y * np.sin(np.pi * t / dur) ** 1.5 * 0.5).astype(np.float32)


def pop_sfx(f0=900):
    n = int(0.12 * SR); t = np.arange(n) / SR
    f = f0 * np.exp(-t * 18) + f0 * 0.42
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 30) * 0.6).astype(np.float32)


def shimmer():
    n = int(0.5 * SR); t = np.arange(n) / SR; y = np.zeros(n)
    for k, f in enumerate([1568, 2093, 2637, 3136]):
        tt = np.clip(t - k * 0.05, 0, None)
        y += np.sin(2 * np.pi * f * tt) * np.exp(-tt * 9) * (t >= k * 0.05)
    return (y * 0.12).astype(np.float32)


def orig_audio(src, t_in, dur, rate):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t_in:.3f}", "-t", f"{dur * rate:.3f}", "-i", src, "-vn",
                          "-af", (f"atempo={rate}," if abs(rate - 1) > 1e-3 and 0.5 <= rate <= 2 else "") + "highpass=f=80",
                          "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
    return np.frombuffer(raw, np.float32)


def loop_to(x, n, xf=1.0):
    """Repeat x to n samples, joining each repeat with an equal-power crossfade of xf seconds."""
    if len(x) >= n: return x[:n].copy()
    k = min(int(xf * SR), len(x) // 3)
    if k < 2: return np.resize(x, (n,) + x.shape[1:])
    a = np.sqrt(np.linspace(0, 1, k))[:, None]
    out = x.copy()
    while len(out) < n:
        out = np.concatenate([out[:-k], out[-k:] * a[::-1] + x[:k] * a, x[k:]])
    return out[:n].copy()


def mrt2_music(plan, base, m, total):
    """Local AI music (Magenta RealTime 2) from m['prompt'], cached per prompt / seed / length.
    Give m['seconds'] (a little over the film) so re-timing the cut does not regenerate the track."""
    secs = float(m.get("seconds") or math.ceil(total + 1))
    temp, cfg = float(m.get("temperature", 1.1)), float(m.get("cfg", 2.2))
    key = zlib.crc32(f"{m['prompt']}|{m.get('seed', 7)}|{secs}|{m.get('loop_from', 0)}|{temp}|{cfg}".encode())
    path = os.path.join(base, "music", f"mrt2_{key:08x}.wav")
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        cmd = [sys.executable, os.path.join(HERE, "music_gen.py"), "--prompt", m["prompt"], "--seconds", str(secs),
               "--seed", str(m.get("seed", 7)), "--temperature", str(temp), "--cfg", str(cfg), "--out", path]
        if m.get("loop_from"): cmd += ["--loop-from", str(m["loop_from"])]
        print("music: Magenta RT 2 —", m["prompt"], flush=True)
        subprocess.run(cmd, check=True)
    return path


def music_track(plan, base, total):
    m = plan["music"]
    eng = m.get("engine", "procedural")
    if m.get("file") or eng == "mrt2":
        src = resolve(base, m["file"]) if m.get("file") else mrt2_music(plan, base, m, total)
        x = load_audio(src, mono=False)
        x = loop_to(x[int(m.get("offset", 0) * SR):], int(total * SR))
    elif eng == "procedural":
        x = bgmlib.make(total, m.get("bpm", 100), m.get("seed", 7), m.get("mood", "bright")).astype(np.float32)
    else:
        raise SystemExit("music: give a file (from music_gen.py, VARCO, a library), engine 'mrt2' with a prompt, or engine 'procedural'")
    f = int(m.get("fade_out", 1.2) * SR)
    if f and len(x) > f: x[-f:] *= np.linspace(1, 0, f)[:, None]
    return x / (np.abs(x).max() + 1e-9) * 0.85


def mix_audio(plan, base, shots, tl, voices, work):
    total = tl[-1][0] + tl[-1][1]; n = int(total * SR) + 1
    lead = plan["voice"]["lead"]
    voice = np.zeros(n, np.float32); live = np.zeros(n, np.float32); sfx = np.zeros(n, np.float32)
    for (t0, d), vo in zip(tl, voices):
        if vo is None: continue
        i = int((t0 + lead) * SR); vo = vo[: n - i]
        voice[i:i + len(vo)] += vo / (np.abs(vo).max() + 1e-9) * 0.9
    for i, (s, (t0, d)) in enumerate(zip(shots, tl)):
        vol = s.get("orig", 1.0 if s.get("speech") else 0.0)
        if vol > 0 and s.get("kind") != "photo":
            src = resolve(base, s["src"])
            if probe(src)[3]:
                a = orig_audio(src, s.get("in", 0), d, s.get("rate", 1.0))
                if len(a):
                    a = a / (np.abs(a).max() + 1e-9) * 0.9 * vol
                    k = min(len(a), int(0.03 * SR)); a[:k] *= np.linspace(0, 1, k); a[-k:] *= np.linspace(1, 0, k)
                    j = int(t0 * SR); a = a[: n - j]; live[j:j + len(a)] += a
        tr = s.get("transition", "cut" if i else "none")
        if i and tr in ("whip", "zoom", "punch", "fade"):
            w = whoosh(0.3 if tr != "fade" else 0.5, seed=i); j = int(max(0, t0 - 0.15) * SR)
            sfx[j:j + len(w)] += w[: n - j] * (0.24 if tr != "fade" else 0.1)
        if tr == "flash":
            w = shimmer(); j = int(t0 * SR); sfx[j:j + len(w)] += w[: n - j]
        for st in s.get("stickers", []):
            if st.get("sound", True):
                p = pop_sfx(700 + 300 * (hash(st.get("kind", "")) % 3)); j = int((t0 + st.get("at", 0.15)) * SR)
                sfx[j:j + len(p)] += p[: n - j] * 0.22
    if plan.get("title"):
        p = pop_sfx(); j = int(0.15 * SR); sfx[j:j + len(p)] += p * 0.3
    music = music_track(plan, base, total)
    music = np.pad(music, ((0, max(0, n - len(music))), (0, 0)))[:n]
    talk = np.abs(voice) + np.abs(live)
    k = int(0.08 * SR); env = np.convolve(talk, np.ones(k) / k, mode="same"); env = np.minimum(1, env / 0.05)
    k = int(0.3 * SR); env = np.convolve(env, np.ones(k) / k, mode="same")
    duck = 1 - plan.get("duck", 0.55) * np.clip(env, 0, 1)
    gm = 10 ** (plan["music_db"] / 20)
    mix = music * (gm * duck)[:, None] + (voice + live + sfx)[:, None]
    mix /= max(1.0, np.abs(mix).max() / 0.97)
    p = os.path.join(work, "mix.wav"); sf.write(p, mix[: int(total * SR)], SR)
    return p, total


# ============================== look ==============================
FILTERS = {  # (r, g, b gains), saturation, contrast, lift
    "none": ((1, 1, 1), 1.0, 1.0, 0.0),
    "food": ((1.05, 1.0, 0.93), 1.2, 1.06, 0.01),
    "bright": ((1.02, 1.01, 1.0), 1.08, 1.02, 0.04),
    "film": ((1.04, 1.0, 0.92), 0.86, 0.94, 0.06),
    "cool": ((0.95, 1.0, 1.07), 1.02, 1.04, 0.0),
    "mono": ((1, 1, 1), 0.0, 1.08, 0.02),
}


_LUTS = {}


def look(arr, name, gamma=1.0):
    """Colour look on uint8: per-channel tables (gamma, gains | contrast, lift) around an integer saturation step."""
    gains, sat, con, lift = FILTERS[name]
    key = (name, round(gamma, 3))
    if key not in _LUTS:
        v = np.arange(256, dtype=np.float32) / 255.0
        pre = np.stack([np.clip((v ** (1.0 / gamma)) * g, 0, 1) for g in gains], 1)
        post = np.clip(((v - 0.5) * con + 0.5) * (1 - lift) + lift, 0, 1)
        _LUTS[key] = ((pre * 255 + 0.5).astype(np.uint8), (post * 255 + 0.5).astype(np.uint8))
    pre, post = _LUTS[key]
    x = np.empty_like(arr)
    for c in range(3): x[..., c] = pre[arr[..., c], c]
    if sat != 1.0:
        xi = x.astype(np.int32)  # int16 overflows: (255 - y) * 307 > 32767 turned whites black
        y = ((xi[..., 0] * 77 + xi[..., 1] * 150 + xi[..., 2] * 29) >> 8)[..., None]
        xi = y + (((xi - y) * int(sat * 256)) >> 8)
        x = np.clip(xi, 0, 255).astype(np.uint8)
    return post[x]


def auto_gamma(arr, target=0.47):
    m = float(arr.mean()) / 255.0
    return float(np.clip(math.log(max(m, 1e-3)) / math.log(target), 0.8, 1.8)) if m < target - 0.05 else 1.0


# ============================== shots ==============================
def cover(sw, sh, W, H, over=1.0):
    k = max(W / sw, H / sh) * over
    return int(round(sw * k / 2) * 2), int(round(sh * k / 2) * 2)


def ease_out(x): return 1 - (1 - x) ** 3
def smooth(x): return x * x * (3 - 2 * x)


class Shot:
    def __init__(self, s, base, plan, W, H, d, fps):
        self.s, self.W, self.H, self.d, self.fps = s, W, H, d, fps
        self.src = resolve(base, s["src"]); self.photo = s.get("kind") == "photo"
        self.rate = s.get("rate", 1.0)
        self.filter = s.get("filter", plan["filter"]); self.blur = s.get("blur_faces", plan["blur_faces"])
        self.z0, self.z1 = s.get("zoom", [1.0, 1.06]); self.f0 = s.get("focus", [0.5, 0.5]); self.f1 = s.get("focus_end", self.f0)
        self.frames = None; self.img = None; self.faces = {}; self.gamma = 1.0

    def load(self, extra=0.6):
        W, H = self.W, self.H
        if self.photo:
            im = ImageOps.exif_transpose(Image.open(self.src)).convert("RGB")
            over = max(self.z0, self.z1, 1.0) * 1.15
            self.img = im.resize(cover(im.width, im.height, W, H, over), Image.LANCZOS)
            sample = np.asarray(self.img.resize((64, 112)))
        else:
            sw, sh, sdur = probe(self.src)[:3]
            cw, ch = cover(sw, sh, W, H, 1.0)
            t_in = self.s.get("in", 0.0); need = (self.d + extra) * self.rate
            if t_in + self.d * self.rate > sdur + 0.05:  # stretch rather than freeze
                self.rate = max(0.5, (sdur - t_in - 0.05) / self.d); need = (self.d + extra) * self.rate
            cmd = ["ffmpeg", "-v", "error", "-ss", f"{t_in:.3f}", "-t", f"{need:.3f}", "-i", self.src,
                   "-vf", f"fps={self.fps / self.rate if self.rate < 1 else self.fps},scale={cw}:{ch}:flags=lanczos",
                   "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
            raw = subprocess.run(cmd, capture_output=True, check=True).stdout
            n = len(raw) // (cw * ch * 3)
            if n == 0: raise SystemExit(f"no frames from {self.src} at {t_in}s")
            self.frames = np.frombuffer(raw[: n * cw * ch * 3], np.uint8).reshape(n, ch, cw, 3)
            self.src_fps = self.fps / self.rate if self.rate < 1 else self.fps
            sample = self.frames[len(self.frames) // 2][::16, ::16]
        g = self.s.get("grade", "auto")
        self.gamma = auto_gamma(sample) if g == "auto" else float(g)
        return self

    def source_at(self, tt):
        if self.photo: return self.img
        k = int(round(tt * self.rate * self.src_fps))
        k = min(len(self.frames) - 1, max(0, k))
        fr = self.frames[k]
        if self.blur:
            fr = self.mosaic(fr, k)
        return Image.fromarray(fr)

    def mosaic(self, fr, k):
        key = k - k % 3
        if key not in self.faces:
            src = self.frames[min(key, len(self.frames) - 1)]
            sc = 640 / src.shape[1]; small = np.asarray(Image.fromarray(src).resize((640, int(src.shape[0] * sc))))
            self.faces[key] = [[v / sc for v in b] for b in detect_faces(small, 0.6)]
        boxes = self.faces[key] + self.faces.get(key - 3, []) + self.faces.get(key + 3, [])
        if not boxes: return fr
        fr = fr.copy(); H, W = fr.shape[:2]
        for x, y, w, h in boxes:
            m = 0.35; x0, y0 = int(max(0, x - w * m)), int(max(0, y - h * m)); x1, y1 = int(min(W, x + w * (1 + m))), int(min(H, y + h * (1 + m)))
            if x1 - x0 < 4 or y1 - y0 < 4: continue
            blk = max(8, (x1 - x0) // 8)
            reg = Image.fromarray(fr[y0:y1, x0:x1]).resize((max(1, (x1 - x0) // blk), max(1, (y1 - y0) // blk)), Image.BILINEAR)
            fr[y0:y1, x0:x1] = np.asarray(reg.resize((x1 - x0, y1 - y0), Image.NEAREST))
        return fr

    def base(self, tt, extra_zoom=1.0):
        """The shot's picture at shot time tt (tt may run past d for an overlapping transition)."""
        x = min(1.0, max(0.0, tt / self.d))
        z = (self.z0 + (self.z1 - self.z0) * smooth(x)) * extra_zoom
        fx = self.f0[0] + (self.f1[0] - self.f0[0]) * smooth(x); fy = self.f0[1] + (self.f1[1] - self.f0[1]) * smooth(x)
        img = self.source_at(tt); cw, ch = img.size; W, H = self.W, self.H
        k = min(cw / W, ch / H); bw, bh = W * k / z, H * k / z
        cx = min(max(fx * cw, bw / 2), cw - bw / 2); cy = min(max(fy * ch, bh / 2), ch - bh / 2)
        fr = img.resize((W, H), Image.BICUBIC, box=(cx - bw / 2, cy - bh / 2, cx + bw / 2, cy + bh / 2))
        arr = np.asarray(fr)
        if self.filter != "none" or self.gamma != 1.0: arr = look(arr, self.filter, self.gamma)
        return arr


def web_crop(img, W, H, zmin, f0, f1):
    """Crop a still to the part base() can show (a 16:9 clip in a 9:16 Short uses a third of it) and remap the focus
    points, so the player's crop math — the same as base() — lands on the same pixels."""
    cw, ch = img.size; k = min(cw / W, ch / H)
    box, f0, f1 = [0, 0, cw, ch], list(f0), list(f1)
    for ax, (n, full) in enumerate(((cw, W * k), (ch, H * k))):
        win = full / zmin
        cs = [min(max(f[ax] * n, win / 2), n - win / 2) for f in (f0, f1)]
        lo, hi = min(cs) - win / 2, max(cs) + win / 2
        if hi - lo < full:  # never narrower than the zoom-1 window, so the cover scale stays the same
            mid = (lo + hi) / 2; lo, hi = mid - full / 2, mid + full / 2
        lo, hi = max(0, lo), min(n, hi)
        if hi - lo < full: lo, hi = (0, full) if lo == 0 else (n - full, n)
        lo, hi = int(math.floor(lo)), int(math.ceil(hi))
        for f, c in zip((f0, f1), cs): f[ax] = (c - lo) / (hi - lo)
        box[ax], box[ax + 2] = lo, hi
    return img.crop(tuple(box)), f0, f1


# ============================== transitions ==============================
TR_LEN = {"fade": 0.35, "whip": 0.26, "zoom": 0.3, "flash": 0.12, "punch": 0.28, "cut": 0.28, "none": 0}


def hblur(arr, px):
    """Horizontal motion blur: a continuous box of px pixels (running sum, edges held — no wrap, no stepping)."""
    px = int(px)
    if px < 2: return arr
    r = px // 2; w = arr.shape[1]
    x = np.pad(arr.astype(np.float32), ((0, 0), (r, px - 1 - r), (0, 0)), mode="edge")
    c = np.concatenate([np.zeros_like(x[:, :1]), np.cumsum(x, axis=1)], axis=1)
    return ((c[:, px:px + w] - c[:, :w]) / px).astype(np.uint8)


def compose(prev, cur, tr, tt, prev_tt):
    T = TR_LEN.get(tr, 0.28)
    if tt >= T or prev is None or tr in ("none",):
        return cur.base(tt)
    x = tt / T
    if tr in ("cut", "punch"):
        return cur.base(tt, 1 + 0.07 * (1 - ease_out(x)))
    if tr == "flash":
        a = cur.base(tt).astype(np.float32); return (a + (255 - a) * (1 - x) * 0.7).astype(np.uint8)
    if tr == "fade":
        a, b = prev.base(prev_tt).astype(np.float32), cur.base(tt).astype(np.float32)
        return (a * (1 - smooth(x)) + b * smooth(x)).astype(np.uint8)
    if tr == "whip":
        W = cur.W; e = smooth(x); off = int(e * W)
        a, b = prev.base(prev_tt), cur.base(tt)
        out = np.concatenate([a[:, off:], b[:, : off]], axis=1) if off else a
        return hblur(out, int(math.sin(math.pi * x) * W * 0.12))
    if tr == "zoom":
        b = cur.base(tt, 1 + 0.25 * (1 - ease_out(x))).astype(np.float32)
        if x < 0.5:
            a = prev.base(prev_tt, 1 + 0.3 * x).astype(np.float32); b = a * (1 - x * 2) + b * (x * 2)
        return b.astype(np.uint8)
    return cur.base(tt)


# ============================== captions / title / stickers ==============================
def font(weight, size):
    return ImageFont.truetype(os.path.join(FONT_DIR, f"Pretendard-{weight}.subset.otf"), size)


def missing_glyphs(text, weight="ExtraBold"):
    from fontTools.ttLib import TTFont
    cmap = TTFont(os.path.join(FONT_DIR, f"Pretendard-{weight}.subset.otf")).getBestCmap()
    return sorted({c for c in text if c not in "[]\n" and ord(c) not in cmap and not c.isspace()})


def parse_marked(text):
    out, cur, hi = [], "", False
    for c in text:
        if c in "[]":
            if cur: out.append((cur, hi))
            cur, hi = "", c == "["
        else: cur += c
    if cur: out.append((cur, hi))
    return out


def caption_image(text, style, accent, S=1.0, size=None):
    size = int((size or {"pop": 80, "box": 64, "clean": 62}[style]) * S)
    weight = {"pop": "ExtraBold", "box": "Bold", "clean": "Bold"}[style]
    f = font(weight, size); lines = text.split("\n")
    meas = ImageDraw.Draw(Image.new("L", (1, 1)))
    lw = [sum(meas.textlength(t, font=f) for t, _ in parse_marked(l)) for l in lines]
    if max(lw) > 820 * S and size > 36 * S:
        return caption_image(text, style, accent, S, size / S - 4)
    stroke = {"pop": int(10 * S), "box": 0, "clean": int(5 * S)}[style]
    pad_x, pad_y = (int(30 * S), int(14 * S)) if style == "box" else (stroke + int(24 * S), stroke + int(16 * S))
    lh = int(size * (1.42 if style == "box" else 1.22))
    W = int(max(lw)) + 2 * pad_x + int(20 * S); H = lh * len(lines) + 2 * pad_y
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0)); sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d, ds = ImageDraw.Draw(img), ImageDraw.Draw(sh)
    for li, l in enumerate(lines):
        x = (W - lw[li]) / 2; y = pad_y + li * lh
        if style == "box":
            r = (x - pad_x * 0.8, y - size * 0.12, x + lw[li] + pad_x * 0.8, y + size * 1.22)
            ds.rounded_rectangle((r[0] + 3 * S, r[1] + 6 * S, r[2] + 3 * S, r[3] + 6 * S), radius=int(18 * S), fill=(0, 0, 0, 90))
            d.rounded_rectangle(r, radius=int(18 * S), fill=(255, 255, 255, 240))
        for t, hi in parse_marked(l):
            if style == "pop":
                ds.text((x + 4 * S, y + 8 * S), t, font=f, fill=(0, 0, 0, 150), stroke_width=stroke, stroke_fill=(0, 0, 0, 150))
                d.text((x, y), t, font=f, fill=accent if hi else (255, 255, 255), stroke_width=stroke, stroke_fill=(24, 22, 28))
            elif style == "box":
                d.text((x, y), t, font=f, fill=tuple(int(c * 0.72) for c in accent) if hi else (28, 26, 32))
                if hi:
                    tw = d.textlength(t, font=f); d.rectangle((x, y + size * 1.02, x + tw, y + size * 1.1), fill=accent)
            else:
                ds.text((x, y + 4 * S), t, font=f, fill=(0, 0, 0, 200), stroke_width=stroke + int(9 * S), stroke_fill=(0, 0, 0, 200))
                d.text((x, y), t, font=f, fill=(255, 255, 255), stroke_width=stroke, stroke_fill=(20, 20, 24))
                if hi:
                    tw = d.textlength(t, font=f); d.rounded_rectangle((x, y + size * 1.08, x + tw, y + size * 1.18), radius=int(3 * S), fill=accent)
            x += d.textlength(t, font=f)
    sh = sh.filter(ImageFilter.GaussianBlur(6 * S))
    return Image.alpha_composite(sh, img)


def title_image(title, accent, S=1.0):
    fk, ft = font("Bold", int(52 * S)), font("Black", int(title.get("size", 118) * S))
    kicker = title.get("kicker", ""); lines = title["text"].split("\n")
    meas = ImageDraw.Draw(Image.new("L", (1, 1)))
    kw = meas.textlength(kicker, font=fk) if kicker else 0
    tw = max(sum(meas.textlength(t, font=ft) for t, _ in parse_marked(l)) for l in lines)
    W = int(max(kw + 80 * S, tw) + 60 * S); lh = int(ft.size * 1.2); top = int(110 * S) if kicker else int(10 * S)
    H = top + lh * len(lines) + int(60 * S)
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    kc = hexrgb(title.get("kicker_color", "#76d6a8"))
    if kicker:
        px = (W - kw - 64 * S) / 2
        d.rounded_rectangle((px, 10 * S, px + kw + 64 * S, 92 * S), radius=int(41 * S), fill=kc + (255,))
        d.text((px + 32 * S, 22 * S), kicker, font=fk, fill=tuple(int(c * 0.18) for c in kc))
    for i, l in enumerate(lines):
        lwid = sum(d.textlength(t, font=ft) for t, _ in parse_marked(l)); x = (W - lwid) / 2; y = top + i * lh
        for t, hi in parse_marked(l):
            d.text((x, y), t, font=ft, fill=accent if hi else (255, 255, 255), stroke_width=int(14 * S), stroke_fill=(24, 22, 28))
            x += d.textlength(t, font=ft)
    sh = Image.new("RGBA", img.size, (0, 0, 0, 0)); sh.paste((0, 0, 0, 140), (0, 0), img.split()[3])
    sh = sh.filter(ImageFilter.GaussianBlur(10 * S))
    out = Image.new("RGBA", (W, H + int(12 * S)), (0, 0, 0, 0)); out.alpha_composite(sh, (int(4 * S), int(10 * S))); out.alpha_composite(img)
    return out


def star_poly(cx, cy, r_out, r_in, n, rot=-90):
    pts = []
    for i in range(n * 2):
        r = r_out if i % 2 == 0 else r_in; a = math.radians(rot + i * 180 / n)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def sticker_image(st, S=1.0):
    """Code-drawn stickers (sparkle, heart, star, arrow, circle, burst, label). Drawn 3x and reduced for clean edges."""
    kind = st.get("kind", "sparkle"); size = int(st.get("size", 170) * S); col = hexrgb(st.get("color", "#ffd640"))
    k = 3; n = size * k; img = Image.new("RGBA", (n, n), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    ink = (24, 22, 28, 255); lw = max(3, int(n * 0.05))
    if kind == "sparkle":
        d.polygon(star_poly(n / 2, n / 2, n * 0.48, n * 0.12, 4), fill=col + (255,), outline=ink, width=lw)
    elif kind == "star":
        d.polygon(star_poly(n / 2, n / 2 + n * 0.04, n * 0.46, n * 0.2, 5), fill=col + (255,), outline=ink, width=lw)
    elif kind == "heart":
        pts = [(n / 2 + n * 0.42 * (16 * math.sin(t) ** 3) / 17, n * 0.47 - n * 0.42 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 17)
               for t in np.linspace(0, 2 * math.pi, 120)]
        d.polygon(pts, fill=col + (255,), outline=ink, width=lw)
    elif kind == "circle":
        d.ellipse((lw * 2, lw * 2, n - lw * 2, n - lw * 2), outline=col + (255,), width=lw * 2)
    elif kind == "arrow":
        a = [(0.08, 0.42), (0.6, 0.42), (0.6, 0.2), (0.94, 0.5), (0.6, 0.8), (0.6, 0.58), (0.08, 0.58)]
        d.polygon([(x * n, y * n) for x, y in a], fill=col + (255,), outline=ink, width=lw)
    elif kind in ("burst", "label"):
        text = st.get("text", "!"); f = font("Black", int(n * (0.22 if kind == "burst" else 0.42)))
        tw = d.textlength(text, font=f)
        if kind == "burst":
            d.polygon(star_poly(n / 2, n / 2, n * 0.49, n * 0.38, 14, rot=0), fill=col + (255,), outline=ink, width=lw)
            d.text((n / 2 - tw / 2, n / 2 - f.size * 0.62), text, font=f, fill=ink)
        else:
            img = Image.new("RGBA", (int(tw + n * 0.4), int(f.size * 1.7)), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
            d.rounded_rectangle((lw, lw, img.width - lw, img.height - lw), radius=img.height // 2, fill=col + (255,), outline=ink, width=lw)
            d.text((n * 0.2, img.height / 2 - f.size * 0.62), text, font=f, fill=ink)
    out = img.resize((max(1, img.width // k), max(1, img.height // k)), Image.LANCZOS)
    return out.rotate(st.get("rot", 0), resample=Image.BICUBIC, expand=True) if st.get("rot") else out


def pop_scale(t):
    if t <= 0: return 0.0
    if t >= 0.24: return 1.0
    x = t / 0.24
    return 0.8 + 0.28 * math.sin(x * math.pi * 0.62) / math.sin(math.pi * 0.62) - 0.08 * max(0, (x - 0.62) / 0.38)


def paste(frame, im, cx, cy, scale=1.0, alpha=1.0, rot=0.0):
    if scale <= 0.01 or alpha <= 0.01: return None
    if scale != 1.0: im = im.resize((max(1, int(im.width * scale)), max(1, int(im.height * scale))), Image.BICUBIC)
    if rot: im = im.rotate(rot, resample=Image.BICUBIC, expand=True)
    if alpha < 1.0:
        im = im.copy(); im.putalpha(im.split()[3].point(lambda v: int(v * alpha)))
    x, y = int(cx - im.width / 2), int(cy - im.height / 2)
    frame.alpha_composite(im, (max(0, x), max(0, y)), (max(0, -x), max(0, -y)))
    bb = im.split()[3].point(lambda v: 255 if v > 96 else 0).getbbox() or (0, 0, im.width, im.height)
    return [x + bb[0], y + bb[1], x + bb[2], y + bb[3]]  # the ink, not the padding


# ============================== build ==============================
def build(plan_path, out, preview=False, storyboard=False, web=None, only=None):
    """only=(a, b): render shots a..b (1-based) — a short clip around a changed line, same mix, same transitions."""
    plan, base = load_plan(plan_path)
    W, H = plan["size"]; fps = plan["fps"]
    if preview or storyboard or web: W, H = W // 2, H // 2
    S = W / W0; shots = plan["shots"]; accent = hexrgb(plan["accent"])
    text_all = "".join([s.get("cap", "") for s in shots] + [plan.get("title", {}).get("text", ""), plan.get("title", {}).get("kicker", ""),
                        plan.get("outro", {}).get("text", ""), plan.get("outro", {}).get("sub", "")]
                       + [st.get("text", "") for s in shots for st in s.get("stickers", [])])
    miss = missing_glyphs(text_all)
    if miss: raise SystemExit(f"captions use letters the bundled font subset lacks: {''.join(miss)} — reword (see references/LESSONS.md)")
    voices = narration(plan, base)
    tl = timeline(plan, voices); total = tl[-1][0] + tl[-1][1]
    print(f"{len(shots)} shots, {total:.2f}s")
    os.makedirs(os.path.dirname(os.path.abspath(out)) or ".", exist_ok=True)
    work = tempfile.mkdtemp(prefix="vlog_shorts_")
    lead = plan["voice"]["lead"]; style = plan["style"]
    caps = [caption_image(s["cap"], s.get("style", style), accent, S, s.get("cap_size", plan.get("cap_size"))) if s.get("cap") else None for s in shots]
    title = plan.get("title"); timg = title_image(title, accent, S) if title else None
    outro = plan.get("outro"); oimg = title_image({"text": outro["text"], "kicker": outro.get("sub", ""), "size": outro.get("size", 96),
                                                  "kicker_color": outro.get("color", plan["accent"])}, accent, S) if outro else None
    stick = [[sticker_image(st, S) for st in s.get("stickers", [])] for s in shots]
    boxes = {"captions": [], "title": None, "stickers": []}

    def overlay(fr, si, tt, record=False):
        t0, d = tl[si]; s = shots[si]; tg = t0 + tt
        if timg is not None and tg < title.get("until", 2.4):
            a = 1.0 if tg < title["until"] - 0.2 else max(0, (title["until"] - tg) / 0.2)
            b = paste(fr, timg, W / 2, title.get("y", 0.27) * H, pop_scale(tg - 0.1), a)
            if record and b and boxes["title"] is None and pop_scale(tg - 0.1) >= 1: boxes["title"] = b
        for st, im in zip(s.get("stickers", []), stick[si]):
            lt = tt - st.get("at", 0.15); dur = st.get("dur", d - st.get("at", 0.15))
            if 0 < lt < dur:
                a = min(1.0, (dur - lt) / 0.15); wob = st.get("wobble", 6) * math.sin(lt * 5.5)
                b = paste(fr, im, st.get("x", 0.8) * W, st.get("y", 0.3) * H + 4 * S * math.sin(lt * 3.1), pop_scale(lt) * (1 + 0.03 * math.sin(lt * 7)), a, wob)
                if record and b and lt > 0.3: boxes["stickers"].append({"shot": si, "box": b})
        if caps[si] is not None:
            ct = tt - lead + 0.05
            a = min(1.0, (d - tt) / 0.08)
            b = paste(fr, caps[si], W / 2, s.get("cap_y", plan["cap_y"]) * H, pop_scale(ct), a)
            if record and b and pop_scale(ct) >= 1: boxes["captions"].append({"shot": si, "box": b, "text": s["cap"]})
        if oimg is not None and si == len(shots) - 1 and tt > d - outro.get("dur", 1.4):
            lt = tt - (d - outro.get("dur", 1.4))
            paste(fr, oimg, W / 2, outro.get("y", 0.42) * H, pop_scale(lt))

    if web:
        os.makedirs(web, exist_ok=True)
        def save(im, name, q=82):
            path = os.path.join(web, name)
            (im.convert("RGB").save(path, quality=q) if name.endswith(".jpg") else im.save(path, optimize=True)); return name
        doc = {"topic": plan.get("topic", ""), "size": [W, H], "total": total, "lead": lead,
               "lang": plan["voice"].get("lang", "ko"), "speed": plan["voice"]["speed"],
               "music": {k: plan["music"].get(k) for k in ("mood", "bpm", "seed")}, "music_db": plan["music_db"],
               "title": dict(img=save(timg, "title.png"), until=title.get("until", 2.4), y=title.get("y", 0.27)) if timg else None,
               "outro": dict(img=save(oimg, "outro.png"), dur=outro.get("dur", 1.4), y=outro.get("y", 0.42)) if oimg else None,
               "shots": []}
        for si, (s, (t0, d)) in enumerate(zip(shots, tl)):
            cur = Shot(s, base, plan, W, H, d, fps).load(0.1)
            z0, z1 = cur.z0, cur.z1
            src = cur.source_at(min(d * 0.5, d - 0.05))  # the source frame; the player crops and pushes in like base()
            src, f0, f1 = web_crop(src, W, H, min(z0, z1), cur.f0, cur.f1)  # keep only what the push-in can show
            k = 1.25 / min(src.width / W, src.height / H)  # a little over the canvas: zooms stay sharp, the page stays light
            still = src.resize((int(src.width * k), int(src.height * k)), Image.BICUBIC)
            if cur.filter != "none" or cur.gamma != 1.0: still = Image.fromarray(look(np.asarray(still), cur.filter, cur.gamma))
            doc["shots"].append({"t0": t0, "d": d, "img": save(still, f"shot{si + 1:02d}.jpg", 70), "zoom": [z0, z1],
                                 "focus": f0, "focus_end": f1, "transition": s.get("transition", "cut") if si else "none",
                                 "say": s.get("say"), "speech": bool(s.get("speech")),
                                 "cap": dict(img=save(caps[si], f"cap{si + 1:02d}.png"), y=s.get("cap_y", plan["cap_y"]), text=s["cap"]) if caps[si] else None,
                                 "stickers": [dict(img=save(im, f"st{si + 1:02d}_{k}.png"), x=st.get("x", 0.8), y=st.get("y", 0.3),
                                                   at=st.get("at", 0.15), dur=st.get("dur", d - st.get("at", 0.15)), wobble=st.get("wobble", 6))
                                              for k, (st, im) in enumerate(zip(s.get("stickers", []), stick[si]))]})
        json.dump(doc, open(os.path.join(web, "short.json"), "w"), ensure_ascii=False, indent=1)
        print("wrote", web); return

    if storyboard:
        tiles = []
        prev = None
        for si, (s, (t0, d)) in enumerate(zip(shots, tl)):
            cur = Shot(s, base, plan, W, H, d, fps).load(0.1)
            tt = min(d - 0.05, max(0.6, d * 0.55))
            fr = Image.fromarray(cur.base(tt)).convert("RGBA"); overlay(fr, si, tt)
            dr = ImageDraw.Draw(fr); dr.rectangle((0, 0, W, int(34 * S * 2)), fill=(0, 0, 0, 170))
            dr.text((10, 6), f"{si + 1}. {t0:.1f}s +{d:.1f}  {s.get('transition', '')}", font=font("Bold", int(26 * S * 2)), fill=(255, 220, 80))
            line = "(원본 소리)" if s.get("speech") else (s.get("say") or "")
            if s.get("say_voice"): line = f"[{s['say_voice'] if isinstance(s['say_voice'], str) else 'voice'}] {line}"
            if line:  # the narration line too: the sheet is the numbered script (lines.py uses the same numbers)
                f = font("Bold", int(22 * S * 2)); words = line.split(); rows = [""]
                for w_ in words:
                    if dr.textlength((rows[-1] + " " + w_).strip(), font=f) > W - 20: rows.append(w_)
                    else: rows[-1] = (rows[-1] + " " + w_).strip()
                y0 = H - len(rows) * int(30 * S * 2) - 12
                dr.rectangle((0, y0 - 8, W, H), fill=(0, 0, 0, 185))
                for k, r in enumerate(rows): dr.text((10, y0 + k * int(30 * S * 2)), r, font=f, fill=(255, 255, 255))
            tiles.append(fr.convert("RGB").resize((W // 2, H // 2)))
        cols = min(6, len(tiles)); rows = math.ceil(len(tiles) / cols)
        sheet = Image.new("RGB", (cols * (W // 2), rows * (H // 2)), (10, 10, 10))
        for i, t in enumerate(tiles): sheet.paste(t, ((i % cols) * (W // 2), (i // cols) * (H // 2)))
        if not os.path.splitext(out)[1]: out += ".jpg"
        sheet.save(out, quality=85); print("wrote", out); return

    wav, total = mix_audio(plan, base, shots, tl, voices, work)
    lo, hi = (max(1, only[0]) - 1, min(len(shots), only[1]) - 1) if only else (0, len(shots) - 1)
    if only:
        x, sr = sf.read(wav, dtype="float32"); a0, a1 = tl[lo][0], tl[hi][0] + tl[hi][1]
        wav = os.path.join(work, "range.wav"); sf.write(wav, x[int(a0 * sr): int(a1 * sr)], sr)
    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(fps),
                            "-i", "-", "-i", wav, "-c:v", "libx264", "-preset", "veryfast" if preview else "medium", "-crf", "19",
                            "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000", "-ar", "48000",  # loudnorm runs at 192 kHz: say 48k or the AAC is 96 kHz, which messengers (KakaoTalk) play at half speed
                            "-movflags", "+faststart", "-shortest", out], stdin=subprocess.PIPE)
    prev = None; cut_frames = []
    for si, (s, (t0, d)) in enumerate(zip(shots, tl)):
        if si < lo - 1 or si > hi: continue
        cur = Shot(s, base, plan, W, H, d, fps).load()
        if si < lo:  # the shot before the range: only what the first transition blends from
            prev = cur; continue
        tr = s.get("transition", "cut") if si else "none"
        f0, f1 = int(round(t0 * fps)), int(round((t0 + d) * fps)); cut_frames.append(f0)
        for k in range(f1 - f0):
            tt = k / fps
            arr = compose(prev, cur, tr, tt, (prev.d + tt) if prev else 0)
            fr = Image.fromarray(arr).convert("RGBA")
            overlay(fr, si, tt, record=(k % 6 == 0))
            enc.stdin.write(fr.convert("RGB").tobytes())
        print(f"  {si + 1:2d}/{len(shots)} {d:4.2f}s {tr:6s} {s.get('cap', '').replace(chr(10), ' / ')}")
        if prev is not None: prev.frames = None
        prev = cur
    enc.stdin.close(); enc.wait()
    if only:
        print(f"wrote {out} — shots {lo + 1}–{hi + 1}, {tl[lo][0]:.2f}–{tl[hi][0] + tl[hi][1]:.2f}s of the film"); return
    srt = []
    for i, (s, (t0, d)) in enumerate(zip(shots, tl)):
        if not s.get("cap"): continue
        a, b = t0 + lead, t0 + d
        ts = lambda x: f"{int(x // 3600):02d}:{int(x % 3600 // 60):02d}:{int(x % 60):02d},{int(x * 1000 % 1000):03d}"
        srt.append(f"{len(srt) + 1}\n{ts(a)} --> {ts(b)}\n{s['cap'].replace('[', '').replace(']', '')}\n")
    stem = os.path.splitext(out)[0]
    open(stem + ".srt", "w").write("\n".join(srt))
    json.dump({"total": total, "size": [W, H], "fps": fps, "timeline": tl, "cut_frames": cut_frames, "lead": lead,
               "voice_secs": [len(v) / SR if v is not None else 0 for v in voices], "boxes": boxes,
               "lines": [s.get("say") for s in shots], "speech": [bool(s.get("speech")) for s in shots]},
              open(stem + ".timing.json", "w"), indent=1, ensure_ascii=False)
    print("wrote", out)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("plan"); ap.add_argument("out")
    ap.add_argument("--preview", action="store_true"); ap.add_argument("--storyboard", action="store_true")
    ap.add_argument("--web", action="store_true", help="export stills + caption images + short.json to <out>/ for player/index.html")
    ap.add_argument("--shots", metavar="A-B", help="render only shots A..B (1-based), e.g. a preview around a changed line")
    a = ap.parse_args()
    only = None
    if a.shots:
        p = [int(x) for x in a.shots.split("-")]; only = (p[0], p[-1])
    build(a.plan, a.out, a.preview, a.storyboard, a.out if a.web else None, only)
