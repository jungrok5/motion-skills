#!/usr/bin/env python3
"""Design one of our own voices (Qwen3-TTS VoiceDesign) and save it as a preset — how buddy / bestie / … were made.

  python3 <skill>/scripts/voice_design.py --id sunny \
      --design "A Korean woman in her twenties with a medium-low alto voice, not high-pitched, bright and quick …" \
      --ref-text "와, 이거 진짜 맛있다. 웨이팅 한 보람 있네!" --target-hz 230 --target-rate 7.5 --seeds 1-4
  python3 <skill>/scripts/voice_design.py --id buddy --seeds 4            # re-check a preset that exists (reuses its take)
  … --write --label "친구 (여)" --desc "…" --tones mz,warm               # save it into lib/presets.json

Steps (what the session that made the presets did by hand):
  1. design: one seeded reference take per seed (1.7B VoiceDesign, one model load for all seeds; cached in
     ~/.cache/vlog-shorts/voices under the same name tts.py uses, so the picked take is never made twice);
  2. pick: the take whose median pitch (pYIN) is closest to --target-hz (or --pick N). Listen to
     out/presets/design_<id>.mp3 (every take, in seed order) — the numbers choose, the ear confirms;
  3. sample: two lines in the picked voice (0.6B Base) → pace (syllables / voiced second), pitch, Whisper CER;
  4. suggest: speed = target pace / pace, pitch = semitones to the target (only when > 1 st off); --write saves the
     preset with design_seed and ref_f0 (keeps an existing preset's speed / pitch unless --retune).

Rules (references/VOICES.md): a description of a voice, never a person, a celebrity or another app's voice ("sounds like
X" is refused here too); say the register outright ("low-pitched baritone", "medium-low alto, not high-pitched") — "bright /
cheerful" alone comes out high. Takes are generated audio: a cache, never committed. Needs setup.sh --voices.
"""
import argparse, json, os, re, shutil, subprocess, sys, tempfile
import numpy as np, soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import tts  # noqa: E402
from common import SR  # noqa: E402

PRESETS = os.path.join(HERE, "..", "lib", "presets.json")
SAMPLE = ["점심은 비빔밥, 근데 재료가 여섯 개? 정성 반칙이지.", "짜잔, 한 번에 성공! 폼 미쳤다."]
LIKE = re.compile(r"\b(sounds? like|voice of|impersonat|imitat|clone)\b|목소리 같|성대모사", re.I)


def seeds(s):
    out = []
    for part in s.split(","):
        a, _, b = part.partition("-"); out += list(range(int(a), int(b or a) + 1))
    return out


def at16k(x):
    """Whisper and voice_profile.feats take 16 kHz (a 44.1 kHz array reads as gibberish: CER ~0.9)."""
    import librosa
    return librosa.resample(x, orig_sr=SR, target_sr=16000)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--id", required=True); ap.add_argument("--design"); ap.add_argument("--ref-text")
    ap.add_argument("--target-hz", type=float); ap.add_argument("--target-rate", type=float, help="syllables a voiced second (VLLO-style ~8–9)")
    ap.add_argument("--seeds", default="1-4"); ap.add_argument("--pick", type=int, help="seed to keep (default: closest pitch)")
    ap.add_argument("--sample", nargs="*", default=SAMPLE); ap.add_argument("--lang", default="ko")
    ap.add_argument("--write", action="store_true"); ap.add_argument("--retune", action="store_true")
    ap.add_argument("--label"); ap.add_argument("--desc"); ap.add_argument("--tones", default="mz,warm")
    ap.add_argument("--out", default="out/presets")
    a = ap.parse_args()

    P = json.load(open(PRESETS)); old = P["voices"].get(a.id, {})
    design, ref_text = a.design or old.get("design"), a.ref_text or old.get("ref_text")
    if not (design and ref_text): ap.error("a new voice needs --design and --ref-text")
    if LIKE.search(design): ap.error("describe the voice itself (age, register, texture, pace, mood) — never who it sounds like")
    if not os.path.exists(tts.QWEN_PY): sys.exit("needs Qwen3-TTS: bash scripts/setup.sh --voices")
    base = {"engine": "qwen3", "name": a.id, "preset": a.id, "design": design, "ref_text": ref_text, "lang": a.lang}
    takes = {s: tts.designed_ref(dict(base, design_seed=s)) for s in seeds(a.seeds)}

    # 1. design every seed not made yet (one 1.7B load)
    todo = [{"design": design, "ref_text": ref_text, "seed": s, "path": p} for s, p in takes.items() if not os.path.exists(p)]
    if todo:
        d = tempfile.mkdtemp(prefix="vlog_design_"); job = os.path.join(d, "job.json")
        json.dump({"designs": todo, "lang": tts.LANGS.get(a.lang, "Korean")}, open(job, "w"), ensure_ascii=False)
        subprocess.run([tts.QWEN_PY, os.path.join(HERE, "qwen_voice.py"), job], check=True)

    # 2. pick by pitch; one file to listen to
    rows = []
    for s, p in takes.items():
        hz = tts.ref_pitch(p); x, sr = sf.read(p, dtype="float32")
        rows.append((s, hz, len(x) / sr))
        tgt = f"  ({12 * np.log2(hz / a.target_hz):+.1f} st from {a.target_hz:.0f})" if a.target_hz and hz else ""
        print(f"seed {s}: {hz:5.0f} Hz, {len(x) / sr:4.1f} s{tgt}")
    pick = a.pick or (min(rows, key=lambda r: abs(np.log2(max(r[1], 1) / a.target_hz)))[0] if a.target_hz else rows[0][0])
    os.makedirs(a.out, exist_ok=True); lst = os.path.join(tempfile.mkdtemp(), "l.txt")
    with open(lst, "w") as f:
        for s, p in takes.items(): f.write(f"file '{p}'\n")
    listen = os.path.join(a.out, f"design_{a.id}.mp3")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst, "-af", "aresample=48000,apad=pad_dur=0.6",
                    "-ar", "48000", "-b:a", "128k", listen], check=False)
    print(f"picked seed {pick} — listen: {listen} (seeds in order {list(takes)})")

    # 3. sample lines in the picked voice, as a film would speak them (speed 1, pitch 0 → the raw voice)
    v = dict(base, design_seed=pick, speed=1.0, pitch=0)
    clips = tts.lines([(v, t, 0) for t in a.sample], os.path.expanduser("~/.cache/vlog-shorts/design-lines"))
    from faster_whisper import WhisperModel
    from check import cer
    wm = WhisperModel("small", device="cpu", compute_type="int8"); ms = []
    for t, x in zip(a.sample, clips):
        from voice_profile import feats
        y = at16k(x); f = feats(y, t); hyp = "".join(s.text for s in wm.transcribe(y, language=a.lang)[0]).strip()
        f["cer"] = cer(t, hyp); ms.append(f)
        print(f"  {len(x) / SR:4.1f}s  {f['f0']:4.0f} Hz  ±{f['move_st']:.1f} st  {f['rate']:4.1f} syl/s  CER {f['cer']:.2f}  | {hyp}")
    sf.write(os.path.join(a.out, f"design_{a.id}_lines.wav"), np.concatenate([np.r_[c, np.zeros(SR // 2, np.float32)] for c in clips]), SR)
    rate = float(np.mean([m["rate"] for m in ms])); hz = float(np.median([m["f0"] for m in ms]))

    # 4. suggest speed / pitch
    speed = round(min(1.3, max(0.85, a.target_rate / rate)), 2) if a.target_rate else old.get("speed", 1.0)
    pitch = int(round(12 * np.log2(a.target_hz / hz))) if a.target_hz and hz and abs(12 * np.log2(a.target_hz / hz)) > 1 else 0
    if not a.target_hz: pitch = old.get("pitch", 0)
    print(f"suggest: speed {speed}, pitch {pitch:+d} (pace {rate:.1f} syl/s, {hz:.0f} Hz; mean CER {np.mean([m['cer'] for m in ms]):.2f})")
    if np.mean([m["cer"] for m in ms]) > 0.15: print("WARN Whisper mishears this voice (CER > 0.15): try another seed or a plainer description")

    if a.write:
        keep = old and not a.retune
        pre = {"label": a.label or old.get("label", a.id), "desc": a.desc or old.get("desc", ""),
               "tones": a.tones.split(",") if (a.tones and not old) or a.label else old.get("tones", a.tones.split(",")),
               "engine": "qwen3", "name": a.id, "design": design, "ref_text": ref_text, "design_seed": pick,
               "ref_f0": int(round(tts.ref_pitch(takes[pick]))),
               "speed": old.get("speed", speed) if keep else speed, "pitch": old.get("pitch", pitch) if keep else pitch}
        if old.get("default"): pre["default"] = True
        P["voices"][a.id] = pre
        open(PRESETS, "w").write(json.dumps(P, ensure_ascii=False, indent=1) + "\n")
        print(f"wrote voices.{a.id} to lib/presets.json — hear it: python3 scripts/presets.py voices --sample \"…\"")


if __name__ == "__main__":
    main()
