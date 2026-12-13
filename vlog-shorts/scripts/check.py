#!/usr/bin/env python3
"""Check a rendered Short against its plan. Prints numbers, exits 1 on any FAIL.

Usage: python3 <skill>/scripts/check.py plan.json out/short.mp4 [--no-asr] [--max 60]

  format     size, fps, duration matches the plan's timeline, ≤ --max seconds, audio at 44.1 / 48 kHz
  loudness   integrated -14 LUFS ±1.5, true peak ≤ -1 dBTP (Shorts / Reels normalise to about -14)
  narration  each line transcribed back with Whisper from the finished mix; character error ≤ 0.25
  captions   ≤ 2 lines, ≤ 18 characters a line, reading speed ≤ 14 characters a second
  safe zone  captions, title and stickers clear of the Shorts UI (top bar, bottom title block, right buttons)
  frames     no black frames, no frozen stretch over 1.2 s, no flicker (a frame-to-frame jump away from a cut)
  hook       something to read in the first 2 seconds
  tone       the lines against the plan's tone preset (tone.py, references/TONE.md): not a description, 2–3 s a line,
             slang in range and fresh, varied endings, one register
"""
import argparse, json, os, re, subprocess, sys
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import probe  # noqa: E402

fails, warns = [], []


def FAIL(m): fails.append(m); print("  FAIL", m)
def WARN(m): warns.append(m); print("  warn", m)
def OK(m): print("  ok  ", m)


def norm(t): return re.sub(r"[\s\W_]+", "", t or "")


def cer(ref, hyp):
    r, h = norm(ref), norm(hyp)
    if not r: return 0.0
    d = list(range(len(h) + 1))
    for i in range(1, len(r) + 1):
        p, d[0] = d[0], i
        for j in range(1, len(h) + 1):
            p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (r[i - 1] != h[j - 1]))
    return d[len(h)] / len(r)


def loudness(path):
    r = subprocess.run(["ffmpeg", "-nostats", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True, text=True).stderr
    summ = r[r.rfind("Summary:"):]
    i = float(re.search(r"I:\s+(-?[\d.]+) LUFS", summ).group(1))
    pk = re.search(r"Peak:\s+(-?[\d.]+|-inf) dBFS", summ)
    return i, float(pk.group(1)) if pk else None


def frames_gray(path, width=180):
    w, h = probe(path)[:2]; hh = int(round(width * h / w / 2) * 2)
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vf", f"scale={width}:{hh},format=gray", "-f", "rawvideo", "-"],
                         capture_output=True).stdout
    n = len(raw) // (width * hh)
    return np.frombuffer(raw[: n * width * hh], np.uint8).reshape(n, hh, width).astype(np.float32)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("plan"); ap.add_argument("video")
    ap.add_argument("--no-asr", action="store_true"); ap.add_argument("--max", type=float, default=60)
    ap.add_argument("--asr-model", default="small")
    a = ap.parse_args()
    plan = json.load(open(a.plan)); stem = os.path.splitext(a.video)[0]
    tm = json.load(open(stem + ".timing.json"))
    shots = plan["shots"]; W, H = tm["size"]; fps = tm["fps"]

    print("format")
    w, h, dur, has_audio, vfps = probe(a.video)
    full = plan.get("size", [1080, 1920])
    if [w, h] == full: OK(f"size {w}x{h}")
    elif [w, h] == [full[0] // 2, full[1] // 2] == [W, H]: WARN(f"size {w}x{h}: a --preview render — check the full render before delivering")
    else: FAIL(f"size {w}x{h}")
    (OK if abs(vfps - fps) < 0.01 else FAIL)(f"fps {vfps}")
    (OK if abs(dur - tm["total"]) < 0.15 else FAIL)(f"duration {dur:.2f}s vs timeline {tm['total']:.2f}s")
    (OK if dur <= a.max else FAIL)(f"length {dur:.1f}s ≤ {a.max:.0f}s")
    (OK if has_audio else FAIL)("audio track")
    sr = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries", "stream=sample_rate,codec_name",
                         "-of", "csv=p=0", a.video], capture_output=True, text=True).stdout.strip()
    (OK if sr.split(",")[-1] in ("44100", "48000") else FAIL)(f"audio {sr} Hz (44.1 / 48 kHz: KakaoTalk and others play 96 kHz AAC at half speed — a deep, slowed voice)")

    print("loudness")
    li, pk = loudness(a.video)
    (OK if abs(li + 14) <= 1.5 else FAIL)(f"integrated {li:.1f} LUFS (target -14)")
    if pk is not None: (OK if pk <= -0.9 else FAIL)(f"true peak {pk:.1f} dBTP")

    print("narration")
    if a.no_asr:
        WARN("skipped (--no-asr)")
    else:
        from faster_whisper import WhisperModel
        m = WhisperModel(a.asr_model, device="cpu", compute_type="int8")
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", a.video, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                             capture_output=True).stdout
        audio = np.frombuffer(raw, np.float32)
        for i, (s, (t0, d)) in enumerate(zip(shots, tm["timeline"])):
            if not s.get("say"): continue
            seg = audio[int(t0 * 16000): int((t0 + d + 0.1) * 16000)]
            text = "".join(x.text for x in m.transcribe(seg, language=plan.get("voice", {}).get("lang", "ko"), vad_filter=False)[0])
            e = cer(s["say"], text)
            (OK if e <= 0.25 else FAIL)(f"shot {i + 1}: CER {e:.2f}  “{s['say']}” → “{text.strip()}”")

    print("captions")
    for i, (s, (t0, d)) in enumerate(zip(shots, tm["timeline"])):
        c = s.get("cap")
        if not c: continue
        lines = c.replace("[", "").replace("]", "").split("\n")
        n = max(len(l) for l in lines); chars = sum(len(norm(l)) for l in lines)
        cps = chars / max(0.1, d - tm["lead"])
        msg = f"shot {i + 1}: {len(lines)} line(s), longest {n}, {cps:.1f} chars/s"
        if len(lines) > 2 or n > 18: FAIL(msg)
        elif cps > 14: FAIL(msg + " (too fast to read)")
        elif n > 16: WARN(msg)
        else: OK(msg)

    print("safe zone")
    zone = lambda b: (b[1] >= 0.075 * H and b[3] <= 0.80 * H and b[0] >= 0.03 * W and b[2] <= 0.97 * W
                      and (b[3] <= 0.52 * H or b[2] <= 0.90 * W))
    bx = tm["boxes"]; seen = set()
    items = [("title", bx["title"])] if bx.get("title") else []
    items += [(f"caption shot {c['shot'] + 1}", c["box"]) for c in bx["captions"]]
    union = {}
    for c in bx["stickers"]:  # one line per shot: the union of everywhere its stickers went
        u = union.setdefault(c["shot"], list(c["box"]))
        u[:] = [min(u[0], c["box"][0]), min(u[1], c["box"][1]), max(u[2], c["box"][2]), max(u[3], c["box"][3])]
    items += [(f"stickers shot {k + 1}", u) for k, u in sorted(union.items())]
    for name, b in items:
        if name in seen and not name.startswith("stickers"): continue
        seen.add(name)
        rel = f"[{b[0] / W:.2f},{b[1] / H:.2f} – {b[2] / W:.2f},{b[3] / H:.2f}]"
        if zone(b): OK(f"{name} {rel}")
        elif name.startswith("stickers"): WARN(f"{name} {rel} under the Shorts UI")
        else: FAIL(f"{name} {rel} under the Shorts UI")

    print("frames")
    g = frames_gray(a.video)
    means = g.mean((1, 2))
    blk = np.where(means < 12)[0]
    (OK if len(blk) == 0 else FAIL)(f"black frames: {len(blk)}" + (f" at {blk[:5] / fps}" if len(blk) else ""))
    diff = np.abs(np.diff(g, axis=0)).mean((1, 2))
    cuts = set()
    for c in tm["cut_frames"]:
        for k in range(c - 3, c + int(0.4 * fps)): cuts.add(k)
    still = 0; longest = 0
    for x in diff:
        still = still + 1 if x < 0.12 else 0; longest = max(longest, still)
    (OK if longest / fps <= 1.2 else WARN)(f"longest frozen stretch {longest / fps:.2f}s")
    med = float(np.median(diff)) + 1e-6
    # a flicker goes and comes back: a jump on frame k answered by the opposite jump on k+1
    flick = []
    for k in range(1, len(g) - 1):
        if k in cuts or k + 1 in cuts: continue
        a1 = g[k] - g[k - 1]; a2 = g[k + 1] - g[k]
        back = float(np.mean(np.abs(a1 + a2))); jump = float(np.mean(np.abs(a1)))
        if jump > max(6.0, 6 * med) and back < 0.35 * jump: flick.append(k)
    (OK if not flick else FAIL)(f"flicker frames: {len(flick)}" + (f" at {[round(k / fps, 2) for k in flick[:6]]}" if flick else "")
                                + f" (median change {med:.2f})")

    print("looks")
    from render import FILTERS, look  # every colour look keeps a ramp in order: whites stay white, no wrap-around
    ramp = np.repeat(np.repeat(np.arange(256, dtype=np.uint8)[None, :, None], 3, 2), 2, 0)
    hues = np.array([[[255, 40, 40], [40, 255, 40], [40, 40, 255], [255, 255, 255], [250, 245, 235]]], np.uint8)
    for name in FILTERS:
        for gam in (1.0, 1.8):
            y = look(ramp, name, gam).astype(int).mean(2)[0]; hv = look(hues, name, gam).astype(int)
            bad = np.where(np.diff(y) < -1)[0]
            if len(bad) or hv[0, 3].mean() < 200 or hv[0, 4].mean() < 200:
                FAIL(f"look {name} gamma {gam}: ramp breaks at {bad[:3]} / white → {hv[0, 3]}")
    OK("looks keep order and white") if not any(f.startswith("look") for f in fails) else None

    print("hook")
    first = plan.get("title") or (shots[0].get("cap") and tm["timeline"][0][1] > 0)
    (OK if first else WARN)("words on screen in the first 2 s" if first else "nothing to read in the first 2 s")

    print("tone")
    from tone import check_lines
    res = check_lines(plan, tm.get("voice_secs"))
    for lv, m in res: (FAIL if lv == "fail" else WARN)(m)
    if not res: OK(f"tone {plan.get('tone', 'mz')}")

    print(f"\n{len(fails)} fail, {len(warns)} warn")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
