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
DEFAULT_VOICE = next((k for k, v in PRESETS["voices"].items() if v.get("default")), "adam")  # the owner's pick: buddy
FALLBACK = "adam"  # when the designed voices are not installed: Supertonic, no setup


def resolve(v, base=None):
    """Voice dict (or a preset id) → full settings. `base` (the plan's voice) fills what `v` leaves out."""
    if isinstance(v, str): v = {"name": v}
    v = dict(v or {})
    if base is None and not v.get("name"): v["name"] = DEFAULT_VOICE  # the film's voice, unset → the default preset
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
    ident = {k: v.get(k) for k in sorted(v) if k not in ("lead", "preset", "label", "desc", "ref_f0")}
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


VOICE_CACHE = os.environ.get("VLOG_VOICE_CACHE", os.path.expanduser("~/.cache/vlog-shorts/voices"))
QWEN_PY = os.environ.get("VLOG_QWEN_PY", os.path.expanduser("~/.cache/vlog-shorts/qwen-venv/bin/python"))
LANGS = {"ko": "Korean", "en": "English", "ja": "Japanese", "zh": "Chinese"}


def designed_ref(v):
    """The cached reference take of a designed voice (made on first use from its description + seed)."""
    k = zlib.crc32(json.dumps([v["design"], v["ref_text"], v.get("design_seed", 1)], ensure_ascii=False).encode())
    return os.path.join(VOICE_CACHE, f"{v.get('preset', 'voice')}_{k:08x}.wav")


def ref_pitch(path):
    """Median pitch (pYIN, Hz) of a reference take — how voice_design.py picked it."""
    import librosa
    x, sr = sf.read(path, dtype="float32")
    if x.ndim > 1: x = x.mean(1)
    x = librosa.resample(x, orig_sr=sr, target_sr=16000)
    f0, vf, _ = librosa.pyin(x, fmin=60, fmax=700, sr=16000, frame_length=1024, hop_length=160)
    f = f0[vf & ~np.isnan(f0)]
    return float(np.median(f)) if len(f) else 0.0


def check_ref(v, path):
    """A designed take is seeded, but torch / CPU differences can make a different voice on another machine: compare its
    pitch with the preset's ref_f0 (measured where it was designed) and say so when it is more than 8% off."""
    want = v.get("ref_f0")
    if not want: return
    try:
        got = ref_pitch(path)
    except Exception as e:  # noqa: BLE001 — librosa missing: only the check is skipped
        print(f"voice {v.get('preset')}: could not measure the new reference ({e.__class__.__name__})", flush=True); return
    off = abs(got / want - 1) if got else 1
    msg = f"voice {v.get('preset')}: new reference take {got:.0f} Hz (designed at {want:.0f} Hz)"
    if off > 0.08:
        print(f"WARN {msg} — this machine made a different voice. Listen (presets.py voices --sample), and if it is off, "
              f"re-pick a seed: python3 scripts/voice_design.py --id {v.get('preset')} --seeds 1-6 (then delete {path})", flush=True)
    else:
        print(msg, flush=True)


def tempo(x, sr, speed):
    """Faster / slower with pitch kept (ffmpeg atempo)."""
    if abs(speed - 1) < 1e-3: return x
    p = subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(sr), "-ac", "1", "-i", "-", "-af", f"atempo={speed:.4f}",
                        "-f", "f32le", "-"], input=x.astype(np.float32).tobytes(), capture_output=True, check=True)
    return np.frombuffer(p.stdout, np.float32)


def eng_qwen3(v, items):
    """Qwen3-TTS: a designed voice (1.7B VoiceDesign, once) spoken by 0.6B Base — scripts/qwen_voice.py in its venv."""
    if not os.path.exists(QWEN_PY):
        raise SystemExit(f"voice {v.get('preset') or v['name']!r} needs Qwen3-TTS: run `bash vlog-shorts/scripts/setup.sh --voices` "
                         f"(or set VLOG_QWEN_PY), or pick a supertonic voice")
    import tempfile
    d = tempfile.mkdtemp(prefix="vlog_qwen_")
    job = {"ref": {"design": v["design"], "ref_text": v["ref_text"], "seed": v.get("design_seed", 1), "path": designed_ref(v)},
           "lang": LANGS.get(v.get("lang", "ko"), "Korean"),
           "lines": [{"text": t, "seed": zlib.crc32(f"{t}|{sd}".encode()) % 100000, "out": os.path.join(d, f"{i:03d}.wav")}
                     for i, (t, sd) in enumerate(items)]}
    json.dump(job, open(os.path.join(d, "job.json"), "w"), ensure_ascii=False)
    fresh = not os.path.exists(job["ref"]["path"])
    subprocess.run([QWEN_PY, os.path.join(HERE, "qwen_voice.py"), os.path.join(d, "job.json")], check=True)
    if fresh: check_ref(v, job["ref"]["path"])
    out = []
    for ln in job["lines"]:
        x, sr = sf.read(ln["out"], dtype="float32")
        out.append((tempo(x, sr, v.get("speed", 1.0)), sr))
    return out


ENGINES = {"supertonic": eng_supertonic, "qwen3": eng_qwen3}


def lines(items, cache_dir=None):
    """items: [(voice dict (resolved), text, seed)] → [float32 clip at SR], pitch shifted and trimmed."""
    out = [None] * len(items); todo = {}
    warned = set()
    for i, (v, text, seed) in enumerate(items):
        if v["engine"] == "qwen3" and not os.path.exists(QWEN_PY):  # before the cache key: a stand-in is cached as itself
            if v.get("preset") not in warned:
                print(f"voice {v.get('preset')}: designed voices are not installed (setup.sh --voices) — using {FALLBACK} instead", flush=True)
                warned.add(v.get("preset"))
            v = resolve(FALLBACK, v)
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
