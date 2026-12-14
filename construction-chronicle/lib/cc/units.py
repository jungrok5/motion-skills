"""Units of the sources -> metres. Every chronicle names its unit in measurements.json (`unit`), with the value it
chose and the alternatives it rejected; the model is written in the source's unit and converted here, so changing the
cubit rebuilds the whole building consistently.

    U = Units.from_measurements(project)      # or Units(cubit=0.525)
    U.c(60)          # 60 cubits in metres
    U.m('house.length')   # a named measurement, in metres
"""
import json
import os


class Units:
    def __init__(self, cubit=0.525, foot=0.3048, measurements=None):
        self.cubit = cubit
        self.palm = cubit / 6 if cubit < 0.5 else cubit / 7     # royal cubit = 7 palms, common = 6
        self.finger = self.palm / 4
        self.foot = foot
        self.meas = measurements or {}

    @classmethod
    def from_measurements(cls, root):
        p = os.path.join(root, 'research', 'measurements.json')
        if not os.path.exists(p):
            return cls()
        d = json.load(open(p))
        u = d.get('unit', {})
        return cls(cubit=u.get('cubit_m', 0.525), foot=u.get('foot_m', 0.3048), measurements=d.get('items', {}))

    def c(self, n):
        """cubits -> metres"""
        return n * self.cubit

    def m(self, key):
        """A named measurement from measurements.json, in metres (or its plain value when it has no length unit)."""
        it = self.meas[key]
        v, unit = it['value'], it.get('unit', 'cubit')
        return {'cubit': self.cubit, 'm': 1.0, 'palm': self.palm, 'finger': self.finger, 'foot': self.foot,
                'count': 1.0, 'deg': 1.0}[unit] * v
