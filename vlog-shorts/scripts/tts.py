#!/usr/bin/env python3
"""Narration voices: presets (lib/presets.json), engines, and a per-line cache.

A voice is a dict {engine, name, speed, pitch, lang, …}. `resolve(v)` expands a preset id in `name` ("adam") into its
engine settings; keys given explicitly win. `lines(items, cache_dir)` speaks [(voice, text, seed)] and returns one
float32 clip at common.SR per item — each from `<cache_dir>/<key>.wav` if that exact voice + text + seed was spoken
before, so changing one line re-speaks only that line. Engines that take a while to load get every missing line in
one batch.
"""
import json, os, subprocess, sys, zlib
import numpy as np, soundfile as sf

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import HERE, SR  # noqa: E402

PRESETS = json.load(open(os.path.join(HERE, "..", "lib", "presets.json")))
DEFAULT = {"engine": "supertonic", "name": "F2", "speed": 1.12, "pitch": 0, "lang": "ko"}


def resolve(v, base=None):
    """Voice dict (or a preset id) → full settings. `base` (the plan's voice) fills what `v` leaves out."""
    if isinstance(v, str): v = {"name": v}
    v = dict(v or {})
    out = dict(DEFAULT)
    if base:  # a per-line voice inherits the plan's lang, not its engine / name / speed
        out["lang"] = base.get("lang", out["lang"])
    pre = PRESETS["voices"].get(v.get("name"))
    if pre:
        out.update({k: x for k, x in pre.items() if k not in ("label", "desc")})
        out["preset"] = v["name"]
    out.update({k: x for k, x in v.items() if not (k == "name" and pre)})
    return out


def key(v, text, seed):
    ident = {k: v.get(k) for k in sorted(v) if k not in ("lead", "preset", "label", "desc")}
    return f"{zlib.crc32(json.dumps([ident, text, seed], ensure_ascii=False, sort_keys=True).encode()):08x}"


def pitch_shift(x, semitones):
    """Shift pitch, keep length and formants (ffmpeg rubberband; asetrate fallback keeps length too)."""
    if not semitones: return x
    r = 2 ** (semitones / 12)
    run = lambda f: subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-af", f,
                                    "-f", "f32le", "-"], input=x.astype(np.float32).tobytes(), capture_output=True)
    p = run(f"rubberband=pitch={r:.5f}:formant=preserved")
    if p.returncode or not p.stdout:
        p = run(f"asetrate={SR * r:.0f},aresample={SR},atempo={1 / r:.5f}")
    y = np.frombuffer(p.stdout, np.float32)
    return y if len(y) else x


def trim(x, thr=0.02):
    a = np.abs(x)
    if a.max() <= 0: return x
    idx = np.where(a > thr * a.max())[0]
    return x[max(0, idx[0] - 400): idx[-1] + 2000]


def resample(x, sr):
    if sr == SR: return x.astype(np.float32)
    return np.interp(np.arange(int(len(x) * SR / sr)) * sr / SR, np.arange(len(x)), x).astype(np.float32)


# ------------------------------ engines: (voice, [(text, seed)]) → [(wav, sr)] ------------------------------
_supertonic = {}


def eng_supertonic(v, items):
    from supertonic import TTS
    m = v.get("model", "supertonic-3")
    tts = _supertonic.get(m) or _supertonic.setdefault(m, TTS(model=m))
    style = tts.get_voice_style(v["name"])
    out = []
    for text, seed in items:
        np.random.seed(zlib.crc32(f"{v['name']}|{text}|{seed}".encode()))  # same line → same take
        wav, _ = tts.synthesize(text, voice_style=style, lang=v.get("lang", "ko"), speed=v.get("speed", 1.12))
        out.append((wav.squeeze().astype(np.float32), tts.sample_rate))
    return out


ENGINES = {"supertonic": eng_supertonic}


def lines(items, cache_dir=None):
    """items: [(voice dict (resolved), text, seed)] → [float32 clip at SR], pitch shifted and trimmed."""
    out = [None] * len(items); todo = {}
    for i, (v, text, seed) in enumerate(items):
        k = key(v, text, seed); p = cache_dir and os.path.join(cache_dir, k + ".wav")
        if p and os.path.exists(p):
            out[i] = sf.read(p, dtype="float32")[0]
        else:
            todo.setdefault(json.dumps(v, sort_keys=True), []).append((i, text, seed, p))
    for vj, group in todo.items():
        v = json.loads(vj)
        eng = ENGINES.get(v["engine"])
        if eng is None:
            raise SystemExit(f"voice engine {v['engine']!r}: one of {', '.join(ENGINES)} — or give the line a say_file")
        print(f"voice: {v.get('preset') or v['name']} ({v['engine']}) — {len(group)} line(s)", flush=True)
        for (i, text, seed, p), (wav, sr) in zip(group, eng(v, [(t, s) for _, t, s, _ in group])):
            x = trim(pitch_shift(resample(wav, sr), v.get("pitch", 0)))
            if p:
                os.makedirs(cache_dir, exist_ok=True); sf.write(p, x, SR, subtype="FLOAT")
            out[i] = x
    return out
