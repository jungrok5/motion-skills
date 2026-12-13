#!/usr/bin/env python3
"""The script, numbered: see every line, change one, hear just that part.

Usage (from the project folder):
  python3 <skill>/scripts/lines.py plan.json                       # the table: # · time · voice · line · caption · notes
  python3 <skill>/scripts/lines.py plan.json set 3 "새 멘트" [--cap "새 캡션\\n[강조]"]
  python3 <skill>/scripts/lines.py plan.json cap 3 "캡션"           # caption only ("" removes it)
  python3 <skill>/scripts/lines.py plan.json voice 3 <preset>       # this line in another voice ("-" = the film's)
  python3 <skill>/scripts/lines.py plan.json take 3                 # another take of the same words (say_seed + 1)
  python3 <skill>/scripts/lines.py plan.json speed 3 1.3            # this line faster / slower ("-" = the film's)
  python3 <skill>/scripts/lines.py plan.json preview 3              # out/line03.mp4: shots 2–4 at half size, real mix
  python3 <skill>/scripts/lines.py plan.json export > script.txt    # every line in one editable file …
  python3 <skill>/scripts/lines.py plan.json import script.txt      # … and back (only changed lines are touched)

Edits go into plan.json in place (its layout kept, one key replaced) and print the before / after; the narration cache
(cache/voice/) means the next render re-speaks only the lines that changed. The numbers are the shot numbers on the
storyboard (render.py --storyboard), the contact sheet and the player (player/?edit=1).
"""
import json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from tone import check_lines, syllables  # noqa: E402

DEC = json.JSONDecoder()


# ------------------------------ in-place JSON edits ------------------------------
def _ws(raw, i):
    while i < len(raw) and raw[i] in " \t\r\n": i += 1
    return i


def members(raw, start):
    """raw[start] == '{' → [(key, key_start, value_start, value_end)], end."""
    i = start + 1; out = []
    while True:
        i = _ws(raw, i)
        if raw[i] == "}": return out, i + 1
        if raw[i] == ",": i += 1; continue
        ks = i; k, i = DEC.raw_decode(raw, i); i = _ws(raw, i); assert raw[i] == ":"; i = _ws(raw, i + 1)
        vs = i; _, i = DEC.raw_decode(raw, i); out.append((k, ks, vs, i))


def shot_spans(raw):
    root, _ = members(raw, _ws(raw, 0))
    vs = next(v for k, _, v, _ in root if k == "shots")
    i = vs + 1; spans = []
    while True:
        i = _ws(raw, i)
        if raw[i] == "]": return spans
        if raw[i] == ",": i += 1; continue
        s = i; _, i = DEC.raw_decode(raw, i); spans.append((s, i))


def set_key(raw, n, key, value):
    """Shot n (0-based): set key to value (None removes it). Returns the new text."""
    s, e = shot_spans(raw)[n]
    mem, _ = members(raw, s)
    hit = next((m for m in mem if m[0] == key), None)
    if hit:
        _, ks, vs, ve = hit
        if value is not None:
            return raw[:vs] + json.dumps(value, ensure_ascii=False) + raw[ve:]
        j = ks - 1
        while raw[j] in " \t\r\n": j -= 1
        if raw[j] == ",": return raw[:j] + raw[ve:]
        k = _ws(raw, ve)
        return raw[:ks] + raw[_ws(raw, k + 1) if raw[k] == "," else ve:]
    if value is None: return raw
    j = e - 1
    while raw[j - 1] in " \t\r\n": j -= 1
    sep = ", " if mem else ""
    return raw[:j] + f'{sep}"{key}": {json.dumps(value, ensure_ascii=False)}' + raw[j:]


# ------------------------------ the table ------------------------------
def load(plan_path):
    raw = open(plan_path, encoding="utf-8").read()
    return raw, json.loads(raw)


def timing(plan_path):
    for name in ("short", "preview"):
        p = os.path.join(os.path.dirname(os.path.abspath(plan_path)), "out", name + ".timing.json")
        if os.path.exists(p) and os.path.getmtime(p) >= os.path.getmtime(plan_path) - 1e9:
            return json.load(open(p)), p
    return None, None


def table(plan_path):
    raw, plan = load(plan_path); tm, tp = timing(plan_path)
    notes = {}
    for lv, m in check_lines(plan, tm.get("voice_secs") if tm else None):
        g = re.match(r"#(\d+) ", m)
        if g: notes.setdefault(int(g.group(1)), []).append(("✗ " if lv == "fail" else "△ ") + m[len(g.group(0)):].split(" — ")[0])
    film = [m for lv, m in check_lines(plan) if not re.match(r"#\d+ ", m)]
    v = plan.get("voice", {}); vname = v.get("name", "F2")
    print(f"tone {plan.get('tone', 'mz')} · voice {vname} · {len(plan['shots'])} shots" + (f" · times from {os.path.relpath(tp)}" if tp else " · (no render yet: times after the first render)"))
    for i, s in enumerate(plan["shots"]):
        t = f"{tm['timeline'][i][0]:5.1f}s" if tm and i < len(tm["timeline"]) else "   —  "
        if s.get("speech"): who, line = "실제 음성", "(원본 소리)"
        elif s.get("say_file"): who, line = "파일", s["say_file"]
        else: who, line = (s.get("say_voice") if isinstance(s.get("say_voice"), str) else ("·" if s.get("say") else "")), s.get("say") or "—"
        if s.get("say_speed"): who += f" ×{s['say_speed']}"
        cap = (s.get("cap") or "").replace("\n", " / ")
        print(f"{i + 1:2d}  {t}  {who:8s} {line}" + (f"  ({syllables(line)}자)" if s.get("say") else ""))
        if cap: print(f"{'':16s}  캡션  {cap}")
        for n in notes.get(i + 1, []): print(f"{'':16s}  {n}")
    for m in film: print("  △", m)


def show(plan, n):
    s = plan["shots"][n]
    return f"#{n + 1}  {s.get('say') or '—'}" + (f"  | 캡션 {s['cap']!r}" if s.get("cap") else "") + \
        (f"  | voice {s['say_voice']}" if s.get("say_voice") else "") + (f"  | seed {s['say_seed']}" if s.get("say_seed") else "")


def edit(plan_path, n, changes):
    raw, plan = load(plan_path)
    if not 0 <= n < len(plan["shots"]): raise SystemExit(f"no shot {n + 1} (1–{len(plan['shots'])})")
    before = show(plan, n)
    for k, val in changes: raw = set_key(raw, n, k, val)
    plan = json.loads(raw)  # still valid JSON, or nothing is written
    open(plan_path, "w", encoding="utf-8").write(raw)
    print("before", before); print("after ", show(plan, n))
    for lv, m in check_lines(plan):
        if m.startswith(f"#{n + 1} "): print(f"  {'✗' if lv == 'fail' else '△'} {m}")


def main():
    a = sys.argv[1:]
    if not a: print(__doc__); return
    plan_path, cmd = a[0], (a[1] if len(a) > 1 else "table")
    if cmd == "table": return table(plan_path)
    if cmd == "export":
        _, plan = load(plan_path)
        print("# 번호 | 멘트 | 캡션 (줄바꿈은 \\n, 강조는 [단어]) — 고친 줄만 반영돼요")
        for i, s in enumerate(plan["shots"]):
            if s.get("speech"): continue
            print(f"{i + 1} | {s.get('say', '')} | {(s.get('cap') or '').replace(chr(10), chr(92) + 'n')}")
        return
    if cmd == "import":
        _, plan = load(plan_path); n_changed = 0
        for row in open(a[2], encoding="utf-8"):
            if row.startswith("#") or "|" not in row: continue
            num, say, cap = (p.strip() for p in (row.rstrip("\n").split("|") + [""])[:3])
            n = int(num) - 1; s = plan["shots"][n]; cap = cap.replace("\\n", "\n")
            ch = [(k, v or None) for k, v, old in (("say", say, s.get("say") or ""), ("cap", cap, s.get("cap") or "")) if v != old]
            if ch: edit(plan_path, n, ch); n_changed += 1; _, plan = load(plan_path)
        print(f"{n_changed} line(s) changed"); return
    n = int(a[2]) - 1
    if cmd == "set":
        ch = [("say", a[3] or None)]
        if "--cap" in a: ch.append(("cap", a[a.index("--cap") + 1].replace("\\n", "\n") or None))
        return edit(plan_path, n, ch)
    if cmd == "cap": return edit(plan_path, n, [("cap", a[3].replace("\\n", "\n") or None)])
    if cmd == "voice": return edit(plan_path, n, [("say_voice", None if a[3] == "-" else a[3])])
    if cmd == "speed": return edit(plan_path, n, [("say_speed", None if a[3] == "-" else float(a[3]))])
    if cmd == "take":
        _, plan = load(plan_path); return edit(plan_path, n, [("say_seed", plan["shots"][n].get("say_seed", 0) + 1)])
    if cmd == "preview":
        _, plan = load(plan_path); k = len(plan["shots"])
        out = os.path.join(os.path.dirname(os.path.abspath(plan_path)), "out", f"line{n + 1:02d}.mp4")
        subprocess.run([sys.executable, os.path.join(HERE, "render.py"), plan_path, out, "--preview",
                        "--shots", f"{max(1, n)}-{min(k, n + 2)}"], check=True)
        return
    raise SystemExit(f"unknown command {cmd!r}\n{__doc__}")


if __name__ == "__main__":
    main()
