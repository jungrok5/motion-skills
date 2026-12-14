"""Shared start-up: find the project (cwd or --project, the folder with chronicle.py) and the cc library (the
project's own copy first, then the skill's lib/)."""
import argparse
import os
import sys

SKILL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def parser(desc):
    p = argparse.ArgumentParser(description=desc)
    p.add_argument('--project', default='.', help='project folder (has chronicle.py); default: current directory')
    return p


def boot(project, need_bpy=True):
    root = os.path.abspath(project)
    if not os.path.exists(os.path.join(root, 'chronicle.py')):
        sys.exit(f'{root}: no chronicle.py here. Run from a project folder or pass --project <dir> '
                 f'(start one with: python3 {os.path.join(SKILL, "scripts", "new_chronicle.py")} my-building)')
    lib = root if os.path.isdir(os.path.join(root, 'cc')) else os.path.join(SKILL, 'lib')
    for p in (lib, root):
        if p not in sys.path:
            sys.path.insert(0, p)
    if need_bpy:
        try:
            import bpy  # noqa: F401
        except ImportError:
            sys.exit("Blender's Python module is missing. Install it for this Python:  pip install bpy\n"
                     '(bpy 5.x needs Python 3.13). Or run inside Blender:  blender -b -P <script> -- <args>')
    from cc.film import Chronicle
    return Chronicle(root)


def parse_frame(chron, spec):
    """'s03:40' -> local frame 40; 's03:0.5' -> the middle; 's03' -> the middle."""
    sid, _, fr = spec.partition(':')
    s = chron.shot(sid)
    if not fr:
        f = (s['frames'] + 1) // 2
    elif '.' in fr:
        f = 1 + round(float(fr) * (s['frames'] - 1))
    else:
        f = int(fr)
    return s, max(1, min(s['frames'], f))
