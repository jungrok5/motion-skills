#!/usr/bin/env python3
"""Copies of a render to send and to look at: messenger-safe preview, side-by-side comparison, contact sheet.

  python3 <skill>/scripts/share.py out/short.mp4                         # → out/short-720.mp4 (send this one)
  python3 <skill>/scripts/share.py out/short.mp4 --compare ref.mp4       # → out/short-sbs.mp4: ref | ours, labelled, our audio
  python3 <skill>/scripts/share.py out/short.mp4 --sheet                 # → out/short-sheet.jpg: 1 frame a second, 10 a row

Messenger-safe: H.264 high, yuv420p, AAC 48 kHz stereo, +faststart, 720 px wide. KakaoTalk and other messengers play
AAC above 48 kHz at the wrong rate — a voice slowed into a "monster" (2026-12-13): every copy sent goes out at 48 kHz.
A copy of the user's footage is still theirs: send it, never commit it.
"""
import argparse, json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, "..", "lib", "fonts", "Pretendard-Bold.subset.otf")
AUDIO = ["-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2"]
VIDEO = ["-c:v", "libx264", "-profile:v", "high", "-pix_fmt", "yuv420p", "-crf", "24", "-preset", "medium", "-movflags", "+faststart"]


def probe(p):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration:stream=codec_type,sample_rate,width,height",
                        "-of", "json", p], capture_output=True, text=True, check=True)
    return json.loads(r.stdout)


def run(cmd):
    subprocess.run(["ffmpeg", "-y", "-v", "error"] + cmd, check=True)


def label(t):
    f = FONT if os.path.exists(FONT) else None
    font = f"fontfile='{f}':" if f else ""
    return f"drawtext={font}text='{t}':fontsize=34:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=12:x=(w-tw)/2:y=36"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("src"); ap.add_argument("--width", type=int, default=720)
    ap.add_argument("--compare", help="a reference edit to put on the left"); ap.add_argument("--labels", default="ref,vlog-shorts")
    ap.add_argument("--sheet", action="store_true"); ap.add_argument("-o", "--out")
    a = ap.parse_args()
    stem = os.path.splitext(a.src)[0]; info = probe(a.src); dur = float(info["format"]["duration"])

    if a.sheet:
        out = a.out or stem + "-sheet.jpg"; rows = max(1, int(dur) // 10 + 1)
        run(["-i", a.src, "-vf", f"fps=1,scale=180:-1,tile=10x{rows}", "-frames:v", "1", "-q:v", "4", out])
    elif a.compare:
        out = a.out or stem + "-sbs.mp4"; L, R = a.labels.split(",")
        rd = float(probe(a.compare)["format"]["duration"]); pad = max(0.0, dur - rd)
        fc = (f"[0:v]scale=540:960:force_original_aspect_ratio=decrease,pad=540:960:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,"
              f"tpad=stop_mode=clone:stop_duration={pad:.2f},{label(L)}[a];"
              f"[1:v]scale=540:960:force_original_aspect_ratio=decrease,pad=540:960:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,{label(R)}[b];"
              f"[a][b]hstack,trim=duration={dur:.2f}[v]")
        run(["-i", a.compare, "-i", a.src, "-filter_complex", fc, "-map", "[v]", "-map", "1:a"] + VIDEO + AUDIO + ["-shortest", out])
    else:
        out = a.out or stem + f"-{a.width}.mp4"
        run(["-i", a.src, "-vf", f"scale={a.width}:-2", "-map", "0:v", "-map", "0:a?"] + VIDEO + AUDIO + [out])
    if out.endswith(".mp4"):
        rates = {s.get("sample_rate") for s in probe(out)["streams"] if s["codec_type"] == "audio"}
        if rates - {"48000", None}: sys.exit(f"FAIL {out}: audio at {rates} Hz — messengers would play it at the wrong speed")
    print(f"{out}  ({os.path.getsize(out) / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
