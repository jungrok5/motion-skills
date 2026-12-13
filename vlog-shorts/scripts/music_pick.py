#!/usr/bin/env python3
"""Best of N takes from the local music model (Magenta RT 2), picked by measurement — no ears needed.

    python3 music_pick.py --prompt "acoustic guitar fingerpicking, warm cozy folk pop, light percussion, shaker" \
        --seconds 34 --out music/bgm.wav [--takes 4] [--probe 10] [--seed 1] [--temperature 1.1] [--cfg 2.2]
    python3 music_pick.py --score a.wav b.wav          # just score files

Generates --takes short takes (--probe seconds, seeds seed, seed+1, …), scores each and prints the table. Then, by default,
it loops the best take: finds its tempo and first beat, cuts a whole number of bars (4 if they fit) and repeats them with
an equal-power crossfade to --seconds. The model's groove is tightest in its first ~10 s and loosens later (beat 0.69 →
0.38 in a 34 s take), so a bar-true loop of the best phrase beats one long take. --no-loop generates the best seed at full
length instead (the model streams from the start, so it begins exactly like the probe). Use the WAV as `music.file`.

Score (higher is better): a steady beat, clear harmony, a real low end, an even level, and no clicks. A take with almost no
bass (low < 0.1), a weak beat (< 0.35) or clicks sounds thin and "simple" under a voice — that is what this weeds out.
"""
import argparse, os, subprocess, sys, tempfile
import numpy as np, soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))


def measure(path):
    x, sr = sf.read(path, dtype="float32"); m = x.mean(1) if x.ndim > 1 else x
    n, hop = 2048, 512
    fr = np.lib.stride_tricks.sliding_window_view(m, n)[::hop] * np.hanning(n)
    S = np.abs(np.fft.rfft(fr)); f = np.fft.rfftfreq(n, 1 / sr)
    flux = np.maximum(0, np.diff(np.log1p(S), axis=0)).sum(1); flux -= flux.mean()  # onsets
    ac = np.correlate(flux, flux, "full")[len(flux) - 1:]; ac /= ac[0] + 1e-9
    lag = np.arange(len(ac)) * hop / sr; band = (lag > 0.3) & (lag < 1.5)
    beat = float(ac[band].max())                                                    # beat steadiness
    sel = (f > 80) & (f < 4000); pc = np.round(12 * np.log2(f[sel] / 440)) % 12
    C = np.stack([S[:, sel][:, pc == k].sum(1) for k in range(12)], 1); C /= C.sum(1, keepdims=True) + 1e-9
    tonal = float(np.sort(C, 1)[:, -3:].sum(1).mean())                              # energy in the top 3 pitch classes
    d = np.abs(np.diff(m)); loc = np.convolve(d, np.ones(2048) / 2048, "same") + 1e-6
    clicks = int(((d / loc) > 25).sum())                                            # isolated sample jumps
    k = sr // 2
    r = np.sqrt(np.array([np.mean(m[i:i + k] ** 2) for i in range(0, len(m) - k, k)]) + 1e-12)
    lvl = float(np.std(20 * np.log10(r)))                                           # level wobble, dB
    E = (S ** 2).sum(0); low = float(E[f < 250].sum() / E.sum())
    bpm = 60 / lag[band][ac[band].argmax()]
    score = 2 * beat + 2 * tonal + min(low, 0.4) * 2.5 - 0.15 * lvl - 0.05 * clicks
    return dict(score=score, beat=beat, tonal=tonal, low=low, lvl=lvl, clicks=clicks)


def tempo(m, sr):
    """Beat period (s) and first strong onset (s), from onset autocorrelation at fine hop."""
    n, hop = 2048, 128
    fr = np.lib.stride_tricks.sliding_window_view(m, n)[::hop] * np.hanning(n)
    flux = np.maximum(0, np.diff(np.log1p(np.abs(np.fft.rfft(fr))), axis=0)).sum(1); flux -= flux.mean()
    ac = np.correlate(flux, flux, "full")[len(flux) - 1:]; lag = np.arange(len(ac)) * hop / sr
    b = (lag > 0.33) & (lag < 1.0)                       # one beat: 60–180 bpm
    beat = lag[b][ac[b].argmax()]
    on = np.where((flux[1:-1] > flux[:-2]) & (flux[1:-1] > flux[2:]) & (flux[1:-1] > np.percentile(flux, 90)))[0] + 1
    first = on[0] * hop / sr if len(on) else 0.0
    return beat, first


def bar_loop(path, seconds, out, xf=0.6, fade=1.5):
    """Loop a whole number of bars (4/4) of the take to `seconds`, equal-power crossfades, fade at the end."""
    x, sr = sf.read(path, dtype="float32"); m = x.mean(1)
    beat, o = tempo(m, sr); bar = 4 * beat
    room = len(x) / sr - o - xf - 0.3
    bars = max(b for b in (8, 4, 2, 1) if b * bar <= room or b == 1)
    L, K = int(bars * bar * sr), int(xf * sr); s0 = int(o * sr)
    seg = x[s0:s0 + L + K]
    a = np.sqrt(np.linspace(0, 1, K))[:, None]
    body = seg[:L].copy(); body[:K] = seg[L:L + K] * a[::-1] + seg[:K] * a   # the tail flows into the head
    reps = int(np.ceil(seconds * sr / L)) + 1
    y = np.concatenate([seg[:K]] + [body[K:]] + [body] * reps)[: int(seconds * sr)]  # first pass keeps the clean head
    f = int(fade * sr); y[-f:] *= np.linspace(1, 0, f)[:, None]
    sf.write(out, y, sr, subtype="PCM_16")
    print(f"  loop: {60 / beat:.1f} bpm, {bars} bars = {bars * bar:.2f} s from {o:.2f} s, crossfade {xf} s", flush=True)


def show(name, s):
    print(f"  {name:28s} score {s['score']:5.2f}  beat {s['beat']:.2f}  tonal {s['tonal']:.2f}  low {s['low']:.2f}  "
          f"level±{s['lvl']:.1f} dB  clicks {s['clicks']}", flush=True)


def gen(a, seed, secs, out):
    cmd = [sys.executable, os.path.join(HERE, "music_gen.py"), "--prompt", a.prompt, "--seconds", str(secs), "--seed", str(seed),
           "--temperature", str(a.temperature), "--cfg", str(a.cfg), "--out", out]
    if secs < a.seconds: cmd += ["--fade-out", "0.3"]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--prompt"); ap.add_argument("--seconds", type=float, default=30); ap.add_argument("--out")
    ap.add_argument("--takes", type=int, default=4); ap.add_argument("--probe", type=float, default=12)
    ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--temperature", type=float, default=1.1); ap.add_argument("--cfg", type=float, default=2.2)
    ap.add_argument("--no-loop", action="store_true", help="generate the best seed at full length instead of looping bars")
    ap.add_argument("--score", nargs="*")
    a = ap.parse_args()
    if a.score:
        for p in a.score: show(os.path.basename(p), measure(p))
        return
    if not (a.prompt and a.out): ap.error("--prompt and --out are required (or --score files)")
    tmp = tempfile.mkdtemp(prefix="music_pick_"); best = None
    print(f"{a.takes} takes of {a.probe:g} s: {a.prompt}", flush=True)
    for seed in range(a.seed, a.seed + a.takes):
        p = os.path.join(tmp, f"seed{seed}.wav"); gen(a, seed, a.probe, p); s = measure(p); show(f"seed {seed}", s)
        if best is None or s["score"] > best[1]["score"]: best = (seed, s)
    seed = best[0]
    print(f"best: seed {seed} → {a.seconds:g} s", flush=True)
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    if a.no_loop:
        gen(a, seed, a.seconds, a.out)
    else:
        bar_loop(os.path.join(tmp, f"seed{seed}.wav"), a.seconds, a.out)
    show(os.path.basename(a.out), measure(a.out))
    print(f'plan.json: "music": {{"file": "{os.path.relpath(a.out)}", "bpm": <the loop bpm, for beat_sync>}}  '
          f'— from prompt "{a.prompt}", seed {seed}')


if __name__ == "__main__":
    main()
