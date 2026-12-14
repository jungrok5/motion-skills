"""Start a chronicle project: a copy of the skill's starter (a placeholder tower that renders offline) with the
building's title, place, years and site filled in, and a BRIEF.md form to write first.

    python3 <skill>/scripts/new_chronicle.py my-building --title "THE FIRST TEMPLE" --place JERUSALEM \\
        --span "c. 966 – 959 BCE" --lat 31.778 --lon 35.235 --owner "your name"

Then, in the new folder: write BRIEF.md (references/BRIEF.md), the dossier in research/ (references/RESEARCH.md),
fetch the site (scripts/fetch_site.py), and replace model.py and shots/ with the building's own."""
import argparse
import os
import shutil
import sys

SKILL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('dest')
    p.add_argument('--title', default='THE TOWER')
    p.add_argument('--place', default='A HILLTOP')
    p.add_argument('--span', default='YEAR 1')
    p.add_argument('--lat', type=float, default=31.78)
    p.add_argument('--lon', type=float, default=35.23)
    p.add_argument('--owner', default='YOUR NAME')
    a = p.parse_args()
    if os.path.exists(a.dest):
        sys.exit(f'{a.dest} exists; pick a new folder')
    shutil.copytree(os.path.join(SKILL, 'starter'), a.dest, ignore=shutil.ignore_patterns('out', 'cache', '__pycache__'))
    subs = {"'A HILLTOP · YEAR 1'": repr(f'{a.place.upper()} · {a.span}'), "'THE TOWER'": repr(a.title.upper()), "'A HILLTOP'": repr(a.place.upper()), "'YEAR 1'": repr(a.span),
            'lat=31.78': f'lat={a.lat}', 'lon=35.23': f'lon={a.lon}', 'YOUR NAME': a.owner,
            'THE TOWER · ': '', '"THE TOWER"': f'"{a.title}"'}
    for rel in ('chronicle.py', os.path.join('research', 'sources.json')):
        path = os.path.join(a.dest, rel)
        s = open(path).read()
        for k, v in subs.items():
            s = s.replace(k, v)
        open(path, 'w').write(s)
    brief = open(os.path.join(SKILL, 'references', 'BRIEF.md')).read()
    form = brief.split('<!-- form -->', 1)[-1].strip() if '<!-- form -->' in brief else brief
    open(os.path.join(a.dest, 'BRIEF.md'), 'w').write(f'# {a.title} — brief\n\n' + form.replace('{TITLE}', a.title) + '\n')
    open(os.path.join(a.dest, '.gitignore'), 'w').write('out/\ncache/\n__pycache__/\n')
    print(f'{a.dest}: started from the starter. Next: write {a.dest}/BRIEF.md, then the dossier in research/.')
    print(f'  try it now:  cd {a.dest} && python3 {SKILL}/scripts/render.py --still s01:0.5 --q draft')


if __name__ == '__main__':
    main()
