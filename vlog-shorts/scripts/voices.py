#!/usr/bin/env python3
"""Voice sampler: one line in every Supertonic voice (F1–F5, M1–M5), joined with pauses, to pick a narrator.

Usage: python3 <skill>/scripts/voices.py "광교 갤러리아 단지 팝업, 뿌시러 갑니다!" [--out out/voices.mp3] [--speed 1.12] [--lang ko]
"""
import argparse, os, subprocess, sys
import numpy as np, soundfile as sf

ap = argparse.ArgumentParser()
ap.add_argument("line"); ap.add_argument("--out", default="out/voices.mp3")
ap.add_argument("--speed", type=float, default=1.12); ap.add_argument("--lang", default="ko")
ap.add_argument("--voices", default="F1,F2,F3,F4,F5,M1,M2,M3,M4,M5")
a = ap.parse_args()
from supertonic import TTS
tts = TTS(model="supertonic-3"); sr = tts.sample_rate
parts = []
for v in a.voices.split(","):
    np.random.seed(0)
    wav, _ = tts.synthesize(a.line, voice_style=tts.get_voice_style(v), lang=a.lang, speed=a.speed)
    parts += [wav.squeeze().astype(np.float32), np.zeros(int(0.6 * sr), np.float32)]
    print(v, end=" ", flush=True)
os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
tmp = a.out + ".wav"; sf.write(tmp, np.concatenate(parts), sr)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-b:a", "160k", a.out], check=True); os.remove(tmp)
print(f"\nwrote {a.out} (order: {a.voices})")
