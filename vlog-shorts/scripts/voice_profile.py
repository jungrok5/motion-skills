#!/usr/bin/env python3
"""Listen to the voices in a video and write down their tone and pace — targets for designing our own voice.

Usage:
  python3 <skill>/scripts/voice_profile.py reference.mp4 --out analysis/voices     # every voice in a finished edit
  python3 <skill>/scripts/voice_profile.py clip.wav --text "그 줄의 대사"            # one clip (e.g. our own voice's take)

What it does (all local, CPU): lifts the voices out of the music (Demucs htdemucs, two stems), finds each line and its
words (Whisper small), splits speakers (SpeechBrain ECAPA embeddings, cosine ≥ --same), then measures per line and per
speaker: median pitch (pYIN) and its p10–p90, pitch movement (± semitones around the median) and range (p5–p95),
pace (Hangul syllables per voiced second), loudness movement (dB), brightness (spectral centroid). Writes
<out>/profile.json and <out>/PROFILE.md.

These numbers are a target for a *designed* voice (voice_design.py) — tone and pace, never the voice itself: nothing
here clones anyone. A reference edit and its transcript are the user's: keep <out> in the git-ignored analysis/.
Needs: `bash <skill>/scripts/setup.sh --ears` (demucs, speechbrain, librosa; torch CPU).
"""
import argparse, json, os, subprocess, sys, tempfile
import numpy as np

SR = 16000


def load(p, sr=SR):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()


def feats(seg, text, sr=SR):
    """Tone and pace of one spoken line (seg: mono float32 at sr)."""
    import librosa
    f0, vf, _ = librosa.pyin(seg, fmin=60, fmax=700, sr=sr, frame_length=1024, hop_length=160)
    f = f0[vf & ~np.isnan(f0)]
    st = 12 * np.log2(f / np.median(f)) if len(f) else np.zeros(1)
    syl = sum('가' <= c <= '힣' for c in text)
    rms = librosa.feature.rms(y=seg, frame_length=1024, hop_length=160)[0]
    act = rms > 0.1 * rms.max() if rms.max() > 0 else rms > 0
    dur = act.sum() * 160 / sr
    S = np.abs(librosa.stft(seg, n_fft=1024, hop_length=160))
    cen = librosa.feature.spectral_centroid(S=S, sr=sr)[0][act[:S.shape[1]]] if act.any() else np.zeros(1)
    return dict(f0=float(np.median(f)) if len(f) else 0.0,
                f0_p10=float(np.percentile(f, 10)) if len(f) else 0.0, f0_p90=float(np.percentile(f, 90)) if len(f) else 0.0,
                move_st=float(np.std(st)), range_st=float(np.percentile(st, 95) - np.percentile(st, 5)),
                rate=syl / max(dur, 1e-3), syllables=syl,
                dyn_db=float(np.std(20 * np.log10(rms[act] + 1e-6))) if act.any() else 0.0, bright=float(np.median(cen)))


def f0_yin(seg, sr=SR):
    """A second pitch opinion (YIN over two ranges): pYIN and YIN disagree on high voices — then the ear decides."""
    import librosa
    rms = librosa.feature.rms(y=seg, frame_length=1024, hop_length=160)[0]
    out = []
    for lo, hi in ((60, 300), (150, 700)):
        f = librosa.yin(seg, fmin=lo, fmax=hi, sr=sr, frame_length=1024, hop_length=160)
        n = min(len(f), len(rms)); f = f[:n][rms[:n] > 0.2 * rms.max()]
        out.append(float(np.median(f)) if len(f) else 0.0)
    return out


def separate(path, work):
    """Voices only (Demucs two stems); the original audio if Demucs is not installed."""
    try:
        subprocess.run([sys.executable, "-m", "demucs", "--two-stems", "vocals", "-n", "htdemucs", "-o", work, path],
                       check=True, capture_output=True)
        stem = os.path.splitext(os.path.basename(path))[0]
        return os.path.join(work, "htdemucs", stem, "vocals.wav")
    except Exception as e:  # noqa: BLE001
        print(f"demucs unavailable ({e.__class__.__name__}) — measuring the mix as is (music will bias pitch)", file=sys.stderr)
        return path


def speakers(v, lines, same):
    from speechbrain.inference.speaker import EncoderClassifier
    import torch
    enc = EncoderClassifier.from_hparams(source="speechbrain/spkrec-ecapa-voxceleb",
                                         savedir=os.path.expanduser("~/.cache/vlog-shorts/ecapa"), run_opts={"device": "cpu"})
    E = []
    for L in lines:
        seg = v[int(L["a"] * SR):int(L["b"] * SR)]
        e = enc.encode_batch(torch.tensor(seg)[None]).squeeze().numpy(); E.append(e / np.linalg.norm(e))
    E = np.array(E); labels = []; cents = []
    for e in E:  # greedy: join the closest speaker if similar enough, else a new one
        sims = [float(e @ c / np.linalg.norm(c)) for c in cents]
        k = int(np.argmax(sims)) if sims and max(sims) >= same else -1
        if k < 0: cents.append(e.copy()); k = len(cents) - 1
        else: cents[k] = cents[k] + e
        labels.append(k)
    return labels, E


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("src"); ap.add_argument("--out", default="analysis/voices")
    ap.add_argument("--text", help="one clip mode: the words spoken in src")
    ap.add_argument("--same", type=float, default=0.5, help="ECAPA cosine to count two lines as one speaker")
    ap.add_argument("--no-separate", action="store_true"); ap.add_argument("--lang", default="ko")
    a = ap.parse_args()
    if a.text:
        x = load(a.src); f = feats(x, a.text); y = f0_yin(x)
        print(json.dumps(dict(f, f0_yin=y), ensure_ascii=False, indent=1)); return
    os.makedirs(a.out, exist_ok=True); work = tempfile.mkdtemp(prefix="vlog_voices_")
    voc = a.src if a.no_separate else separate(a.src, work)
    v = load(voc)
    from faster_whisper import WhisperModel
    m = WhisperModel("small", device="cpu", compute_type="int8")
    segs, _ = m.transcribe(v, language=a.lang, word_timestamps=True, vad_filter=True)
    lines = [dict(a=round(s.words[0].start, 2), b=round(s.words[-1].end, 2), text=s.text.strip()) for s in segs if s.words]
    labels, _ = speakers(v, lines, a.same)
    for L, k in zip(lines, labels):
        L["speaker"] = "ABCDEFGH"[k] if k < 8 else str(k)
        L.update(feats(v[int(L["a"] * SR):int(L["b"] * SR)], L["text"]))
    prof = {}
    for spk in sorted(set(L["speaker"] for L in lines)):
        g = [L for L in lines if L["speaker"] == spk]
        seg = np.concatenate([v[int(L["a"] * SR):int(L["b"] * SR)] for L in g])
        mean = lambda k: float(np.mean([L[k] for L in g]))
        prof[spk] = dict(lines=len(g), seconds=round(sum(L["b"] - L["a"] for L in g), 1), f0=float(np.median([L["f0"] for L in g])),
                         f0_yin=f0_yin(seg), move_st=mean("move_st"), range_st=mean("range_st"), rate=mean("rate"),
                         dyn_db=mean("dyn_db"), bright=mean("bright"))
    json.dump(dict(src=os.path.basename(a.src), lines=lines, speakers=prof), open(os.path.join(a.out, "profile.json"), "w"),
              ensure_ascii=False, indent=1)
    md = [f"# Voices in {os.path.basename(a.src)} (private: the user's edit)", "",
          "| speaker | lines | f0 (pYIN) | f0 (YIN 60–300 / 150–700) | movement | range | pace | loudness ± | brightness |",
          "|---|---|---|---|---|---|---|---|---|"]
    for s, p in prof.items():
        md.append(f"| {s} | {p['lines']} ({p['seconds']} s) | {p['f0']:.0f} Hz | {p['f0_yin'][0]:.0f} / {p['f0_yin'][1]:.0f} Hz | "
                  f"±{p['move_st']:.1f} st | {p['range_st']:.1f} st | {p['rate']:.1f} syl/s | {p['dyn_db']:.1f} dB | {p['bright']:.0f} Hz |")
    md += ["", "| # | t | speaker | f0 | move | pace | line |", "|---|---|---|---|---|---|---|"]
    md += [f"| {i} | {L['a']:.1f}–{L['b']:.1f} | {L['speaker']} | {L['f0']:.0f} | ±{L['move_st']:.1f} | {L['rate']:.1f} | {L['text']} |"
           for i, L in enumerate(lines)]
    md += ["", "Use as targets for `voice_design.py --target-hz <f0> --target-rate <pace>` — tone and pace only, never a clone."]
    open(os.path.join(a.out, "PROFILE.md"), "w").write("\n".join(md) + "\n")
    print("\n".join(md[:3 + len(prof)])); print(f"wrote {a.out}/PROFILE.md, profile.json")


if __name__ == "__main__":
    main()
