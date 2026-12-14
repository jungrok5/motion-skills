"""The evidence audit: is every number in the dossier sourced, and does the built model measure what it says?

    python3 <skill>/scripts/audit.py            # table to stdout, research/AUDIT.md written; exit 1 on a failure

Checks
  dossier   every source has id, kind, title, url; every measurement has value, unit, src (a known source id), ref
            and grade (text | derived | parallel | interpretation | estimate); interpretation and estimate carry a
            note or alt; every timeline event and phase has a grade
  model     model.audit(M) returns (name, measured m, expected m): each within 1 % or 3 cm
  coverage  the share of measurements by grade (how much of the building is text, how much is reading)
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _boot  # noqa: E402

GRADES = ('text', 'derived', 'parallel', 'interpretation', 'estimate')


def check_dossier(root):
    bad, rows = [], []
    src = json.load(open(os.path.join(root, 'research', 'sources.json')))
    ids = set()
    for s in src['sources']:
        for k in ('id', 'kind', 'title', 'url'):
            if not s.get(k):
                bad.append(f'source {s.get("id", "?")}: no {k}')
        ids.add(s['id'])
    me = json.load(open(os.path.join(root, 'research', 'measurements.json')))
    if 'cubit_m' not in me.get('unit', {}) and 'unit' in me:
        pass
    for key, it in me['items'].items():
        for k in ('value', 'unit', 'src', 'ref', 'grade'):
            if k not in it:
                bad.append(f'measurement {key}: no {k}')
        if it.get('src') not in ids:
            bad.append(f'measurement {key}: source {it.get("src")} not in sources.json')
        g = it.get('grade', '')
        if g not in GRADES:
            bad.append(f'measurement {key}: grade "{g}" not one of {GRADES}')
        if g in ('interpretation', 'estimate') and not (it.get('note') or it.get('alt')):
            bad.append(f'measurement {key}: {g} without a note or alt (say what else it could be)')
        rows.append((key, it.get('value'), it.get('unit'), it.get('ref'), g))
    tl_path = os.path.join(root, 'research', 'timeline.json')
    if os.path.exists(tl_path):
        tl = json.load(open(tl_path))
        for e in tl.get('events', []):
            if not e.get('grade') or not e.get('ref'):
                bad.append(f'event {e.get("what", "?")}: no grade or ref')
        for p in tl.get('phases', []):
            if not p.get('grade'):
                bad.append(f'phase {p.get("name")}: no grade')
    return bad, rows


def main():
    p = _boot.parser(__doc__)
    a = p.parse_args()
    chron = _boot.boot(a.project)
    root = chron.root
    bad, rows = check_dossier(root)
    from cc.film import Shot
    s = Shot(chron, dict(chron.shots[0]), 'draft')
    import importlib.util
    spec = importlib.util.spec_from_file_location('model', os.path.join(root, 'model.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    M = mod.build(s, what=tuple(getattr(mod, 'AUDIT_WHAT', ('house', 'bronzes', 'court'))))
    M.update(1e6)
    meas = mod.audit(M) if hasattr(mod, 'audit') else []
    lines = ['# Audit', '', 'Written by `scripts/audit.py`. Model sizes are measured from the built geometry.', '',
             '| what | measured (m) | dossier (m) | diff | |', '|---|---|---|---|---|']
    for name, got, want in meas:
        d = got - want
        ok = abs(d) <= max(0.03, 0.01 * abs(want))
        if not ok:
            bad.append(f'model {name}: measured {got:.3f} m, dossier {want:.3f} m')
        lines.append(f'| {name} | {got:.3f} | {want:.3f} | {d:+.3f} | {"ok" if ok else "FAIL"} |')
    from collections import Counter
    cnt = Counter(r[4] for r in rows)
    lines += ['', '## Evidence', '', '| grade | measurements |', '|---|---|']
    for g in GRADES:
        lines.append(f'| {g} | {cnt.get(g, 0)} |')
    lines += ['', '| key | value | unit | reference | grade |', '|---|---|---|---|---|']
    lines += [f'| {k} | {v} | {u} | {r} | {g} |' for k, v, u, r, g in rows]
    if bad:
        lines += ['', '## Failures', ''] + [f'- {b}' for b in bad]
    open(os.path.join(root, 'research', 'AUDIT.md'), 'w').write('\n'.join(lines) + '\n')
    for l in lines[4:4 + len(meas) + 2]:
        print(l)
    print('evidence:', dict(cnt))
    if bad:
        print('\n'.join('FAIL ' + b for b in bad))
        sys.exit(1)
    print('audit ok')


if __name__ == '__main__':
    main()
