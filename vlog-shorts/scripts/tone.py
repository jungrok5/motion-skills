#!/usr/bin/env python3
"""Tone check for a plan's narration (the tone presets and slang lists are in lib/presets.json; rules in references/TONE.md).

Usage: python3 <skill>/scripts/tone.py plan.json        (check.py runs the same check)

Per line: reads as a description of the screen ("여기는 …입니다"), too long for 2–3 s (> 24 syllables) or too short,
a dated or demeaning slang word. Per film: slang count inside the tone's range, the same slang twice, the same ending in
more than half the lines, the plan's polite / casual register mixed.
"""
import json, os, re, sys
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
PRESETS = json.load(open(os.path.join(HERE, "..", "lib", "presets.json")))

DESCRIBE_END = re.compile(r"(입니다|있습니다|보입니다|됩니다|하고 있어요|하고 있습니다)[.!?…]*$")
DESCRIBE_START = re.compile(r"^(여기는|이곳은|이것은|이건 바로|지금 보시는|화면에|보시다시피)")
REACT = re.compile(r"([!?~]|ㅋ|ㅎㅎ|^(와|헐|아니|진짜|완전|대박|오|역시|근데|솔직히|결론)|잖아|거든|는데|더라|했지|인 줄|줄 알|몰랐|각|이지|ㄹㅇ|그 잡채|미쳤|레전드|반칙|어쩌|뭐야|왜|좋아|좋더라|행복|설레|기분|고생|완벽)")
POLITE = re.compile(r"(요|니다|세요|죠)[.!?…~]*$")


def syllables(t): return len(re.findall(r"[가-힣]", t or ""))


def hits(text, words):
    """Words found in text; overlapping matches ("폼 미쳤" and "미쳤다" in "폼 미쳤다") count once, as the longer word."""
    t = text or ""; spans = []
    for w in sorted(words, key=len, reverse=True):
        for m in re.finditer(re.escape(w), t):
            if not any(m.start() < b and a < m.end() for a, b, _ in spans): spans.append((m.start(), m.end(), w))
    return [w for _, _, w in sorted(spans)]


def check_lines(plan, voice_secs=None):
    """→ list of (level, message); level is 'fail' or 'warn'."""
    tone_id = plan.get("tone", "mz")
    tone = PRESETS["tones"].get(tone_id)
    out = []
    if tone is None:
        return [("fail", f"tone {tone_id!r} is not a preset ({', '.join(PRESETS['tones'])})")]
    sl = PRESETS["slang"]
    lines = [(i, s.get("say")) for i, s in enumerate(plan["shots"]) if s.get("say")]
    used = Counter()
    for i, line in lines:
        n = i + 1
        if DESCRIBE_START.search(line) or (DESCRIBE_END.search(line) and tone_id != "review"):
            out.append(("warn", f"#{n} reads like a description of the screen — say a reaction, a thought, a twist: “{line}”"))
        syl = syllables(line)
        secs = voice_secs[i] if voice_secs and i < len(voice_secs) and voice_secs[i] else None
        if syl > 24 or (secs and secs > 3.4):
            out.append(("warn", f"#{n} too long for one 2–3 s beat ({syl} syllables{f', {secs:.1f}s' if secs else ''}) — cut it or split the shot: “{line}”"))
        for w in hits(line, sl["banned"]):
            out.append(("fail", f"#{n} demeaning word “{w}” — never: “{line}”"))
        for w in [w for w in hits(line, sl["stale"] + sl["fresh"]) if w in sl["stale"]]:  # "실화냐" stale, "실화" fresh
            out.append(("warn", f"#{n} “{w}” sounds dated — see TONE.md for a fresh one: “{line}”"))
        used.update(w for w in hits(line, sl["stale"] + sl["fresh"]) if w in sl["fresh"])
    if tone_id in ("mz", "sitcom", "warm") and len(lines) >= 3:
        flat = [n + 1 for n, l in lines if not REACT.search(l)]
        if len(flat) > len(lines) / 2:
            out.append(("warn", f"{len(flat)} of {len(lines)} lines just state what's on screen (#{', #'.join(map(str, flat))}) — add a reaction, a thought, a twist"))
    lo, hi = tone["slang"]
    k = sum(used.values())
    if not lo <= k <= hi:
        out.append(("warn", f"tone {tone['label']}: {k} slang words ({', '.join(used) or '—'}), the preset wants {lo}–{hi}"))
    for w, c in used.items():
        if c > 1: out.append(("warn", f"“{w}” used {c}× — once lands, twice is a tic"))
    if len(lines) >= 4:
        ends = Counter(re.sub(r"[^가-힣]", "", l)[-2:] for _, l in lines)
        e, c = ends.most_common(1)[0]
        if c > len(lines) / 2:
            out.append(("warn", f"{c} of {len(lines)} lines end in “…{e}” — vary the endings"))
        polite = sum(bool(POLITE.search(l.strip())) for _, l in lines)
        want = tone["polite"]
        if (want and polite < len(lines) * 0.6) or (not want and polite > len(lines) * 0.4):
            out.append(("warn", f"register: {polite}/{len(lines)} lines polite (존댓말); tone {tone['label']} is {'존댓말' if want else '반말'}"))
    return out


if __name__ == "__main__":
    plan = json.load(open(sys.argv[1]))
    res = check_lines(plan)
    t = PRESETS["tones"].get(plan.get("tone", "mz"), {})
    print(f"tone: {plan.get('tone', 'mz')} ({t.get('label', '?')})")
    for lv, m in res: print(f"  {lv:4s} {m}")
    print(f"{sum(l == 'fail' for l, _ in res)} fail, {sum(l == 'warn' for l, _ in res)} warn")
    sys.exit(1 if any(l == "fail" for l, _ in res) else 0)
