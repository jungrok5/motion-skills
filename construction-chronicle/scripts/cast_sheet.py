"""The crew's cast sheet and body check: every pose from the front, the back, the left and the right, rendered on a
ground plane, plus the joint-limit and ground-contact numbers. Run it after changing crew.py or adding a pose.

    python3 <skill>/scripts/cast_sheet.py [--out cast.jpg] [--check-only]

Checks (exit 1 on a failure):
  joints    every angle of every pose inside crew.LIMITS (knees back only, elbows forward only, neck <= 90° / 45°)
  ground    the lowest foot (or knee, kneeling) within 1.5 cm of the ground: planted, not floating, not sunk
  facing    head, chest and toes face the same way (the toes are ahead of the heels along the figure's +y)
  bones     limb lengths equal the rig's (no stretch)
"""
import argparse
import math
import os
import sys

import numpy as np

SKILL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(SKILL, 'lib'))


def body_check():
    from cc import crew
    bad, rows = [], []
    for name, p in crew.POSES.items():
        errs = crew.check_pose(p)
        V, F, sm, tint, J, dz = crew.figure(name)
        low = crew.ground_drop(J, p.get('kneel', False)) - dz
        if abs(low) > 0.015:
            errs.append(f'ground {low:+.3f} m')
        for side in ('L', 'R'):
            if J[side + '_toe'][1] <= J[side + '_heel'][1]:
                errs.append(f'{side} foot faces backwards')
            for a, b, k in (('_sh', '_el', 'upper'), ('_el', '_wr', 'fore'), ('_hip', '_knee', 'thigh'), ('_knee', '_ankle', 'shin')):
                L = np.linalg.norm(J[side + b] - J[side + a])
                if abs(L - J['_B'][k]) > 1e-6:
                    errs.append(f'{side}{a}->{b} length {L:.3f} != {J["_B"][k]:.3f}')
        fwd = J['_torso'] @ np.array([0, 1.0, 0])
        if fwd[1] < 0.2:
            errs.append('chest does not face forward')
        rows.append((name, low, errs))
        bad += [f'{name}: {e}' for e in errs]
    return bad, rows


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--out', default='out/cast.jpg')
    ap.add_argument('--check-only', action='store_true')
    a = ap.parse_args()
    bad, rows = body_check()
    for name, low, errs in rows:
        print(f'{name:16s} ground {low:+.3f} m  {"ok" if not errs else "; ".join(errs)}')
    if not a.check_only:
        import bpy
        from cc import scene as S, crew, geo, mat
        sc = S.reset()
        S.setup(sc, (1600, 900), 'preview', spp=24, scale=1.0)
        sky = S.Sky(sc, strength=0.25)
        sky.set(40, 135)
        m_crew = crew.crew_material()
        g = geo.Mesh()
        g.add(geo.box(60, 30, 0.1), at=(0, 0, -0.05))
        g.to_object('ground', mat.earth())
        names = list(crew.POSES)
        views = [(0, 'front'), (math.pi, 'back'), (math.pi / 2, 'left'), (-math.pi / 2, 'right')]
        m = geo.Mesh()
        for i, n in enumerate(names):
            for j, (rz, _) in enumerate(views):
                V, F, sm, tint, J, dz = crew.figure(n, cloth=0.6, seed=i)
                m.add((V, F, True, tint), at=(i * 2.3 - len(names) * 1.15, j * 3.2 - 4.8, 0), rz=rz + math.pi)
        ob = m.to_object('cast', m_crew)
        geo.write(ob.data, *m.arrays(), extra={'alpha': np.ones(m.nv, np.float32)})
        cd = bpy.data.cameras.new('cam')
        cd.lens = 35
        cam = bpy.data.objects.new('cam', cd)
        sc.collection.objects.link(cam)
        sc.camera = cam
        cam.location = (0, -30, 17)
        from mathutils import Vector
        cam.rotation_mode = 'QUATERNION'
        cam.rotation_quaternion = (Vector((0, 0, 0.8)) - Vector(cam.location)).to_track_quat('-Z', 'Y')
        os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
        exr = os.path.abspath(a.out)[:-4] + '.exr'
        S.render(sc, exr)
        from cc import exr as E, finish
        rgb, mist = E.layers(exr)
        img = finish.look(rgb, None, dict(exposure=-2.6, grain=0, vignette=0, haze_amount=0), out_size=(1600, 900))
        from PIL import ImageDraw
        d = ImageDraw.Draw(img)
        d.text((10, 10), 'rows: front, back, left, right   columns: ' + ', '.join(names), fill=(255, 255, 255))
        img.save(a.out, quality=90)
        os.remove(exr)
        print(a.out)
    if bad:
        print('\n'.join('FAIL ' + b for b in bad))
        sys.exit(1)
    print('body check ok')


if __name__ == '__main__':
    main()
