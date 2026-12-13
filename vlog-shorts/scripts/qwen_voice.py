#!/usr/bin/env python3
"""Qwen3-TTS worker for tts.py (Apache-2.0 code and weights; CPU). Runs inside its own venv (setup.sh --voices).

Our own voices, designed — never cloned from a person or a product:
  1. design: Qwen3-TTS 1.7B VoiceDesign speaks the preset's `ref_text` from the preset's description (`design`), seeded
     → one reference take, cached at the job's `ref.path` (generated audio: a cache, never committed);
  2. lines: Qwen3-TTS 0.6B Base speaks every line in that designed take's voice, so the voice stays the same all film.

Usage (tts.py does this): <venv>/bin/python qwen_voice.py job.json
job.json: {"ref": {"design", "ref_text", "seed", "path"}, "lines": [{"text", "seed", "out"}], "lang": "Korean"}
design only (voice_design.py): {"designs": [{"design", "ref_text", "seed", "path"}, …], "lang": "Korean"} — one 1.7B load
for every seed tried; existing paths are kept.
"""
import json, os, sys, time

job = json.load(open(sys.argv[1]))
os.environ.setdefault("HF_HUB_OFFLINE", "0")
import numpy as np, soundfile as sf, torch  # noqa: E402
from huggingface_hub import snapshot_download  # noqa: E402
from qwen_tts import Qwen3TTSModel  # noqa: E402

torch.set_num_threads(int(os.environ.get("VLOG_TTS_THREADS", os.cpu_count() or 4)))
DT = torch.bfloat16  # as fast as fp32 on CPU here, half the memory
lang = job.get("lang", "Korean")
cap = lambda t: int(12.5 * (len(t) / 3.0 + 4))  # ~12.5 codec frames a second: stops a runaway take


def seed(n):
    torch.manual_seed(n); np.random.seed(n)


def load(repo):
    try:
        path = snapshot_download(repo, local_files_only=True)
    except Exception:
        path = snapshot_download(repo)  # first use: downloads into the Hugging Face cache
    return Qwen3TTSModel.from_pretrained(path, device_map="cpu", dtype=DT)


designs = [d for d in job.get("designs", []) + ([job["ref"]] if "ref" in job else []) if not os.path.exists(d["path"])]
if designs:
    m = load("Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign")
    for ref in designs:
        t = time.time(); seed(ref.get("seed", 1))
        w, sr = m.generate_voice_design(text=ref["ref_text"], language=lang, instruct=ref["design"], max_new_tokens=cap(ref["ref_text"]))
        os.makedirs(os.path.dirname(os.path.abspath(ref["path"])), exist_ok=True)
        sf.write(ref["path"], w[0], sr)
        print(f"designed voice → {ref['path']} ({time.time() - t:.0f}s)", file=sys.stderr, flush=True)
    del m

ref = job.get("ref")
if ref and job.get("lines"):
    m = load("Qwen/Qwen3-TTS-12Hz-0.6B-Base")
    prompt = m.create_voice_clone_prompt(ref_audio=ref["path"], ref_text=ref["ref_text"], x_vector_only_mode=False)
    for ln in job["lines"]:
        t = time.time(); seed(ln.get("seed", 0))
        w, sr = m.generate_voice_clone(text=ln["text"], language=lang, voice_clone_prompt=prompt, max_new_tokens=cap(ln["text"]))
        os.makedirs(os.path.dirname(os.path.abspath(ln["out"])), exist_ok=True)
        sf.write(ln["out"], w[0], sr)
        print(f"  {len(w[0]) / sr:4.1f}s in {time.time() - t:4.0f}s  {ln['text']}", file=sys.stderr, flush=True)
