"""Materials as node recipes. Every recipe reads the mesh attribute `tint` (0..1, set per part by geo/build) so that
no two stones, beams or figures are the same colour, and has noise at the scale of the real surface.

    stone   dressed limestone (Jerusalem 'meleke' by default): per-stone hue and value, fine pitting, dust in the arrises
    rock    weathered bedrock, quarry faces
    terrain ground by slope and height: soil, rock, dry grass (read from the mesh's normal and z)
    wood    cedar / cypress / olive / rough timber by colour, with grain along the part's local x
    metal   bronze, gold, iron: burnished, never mirror (newly worked metal is still hand-finished)
    cloth   undyed wool and linen, or a dyed colour
    plaster, rope, skin, emit (fire, lamps), water, smoke (volume)
"""
import bpy

from .util import col


class G:
    """A tiny node-graph builder: G(name) -> .n(type, **inputs) creates a node and links inputs given as sockets."""

    def __init__(self, name):
        self.m = bpy.data.materials.new(name)
        try:
            self.m.use_nodes = True
        except Exception:
            pass
        self.t = self.m.node_tree
        for n in list(self.t.nodes):
            self.t.nodes.remove(n)
        self.out = self.t.nodes.new('ShaderNodeOutputMaterial')

    def n(self, kind, _out=None, **ins):
        node = self.t.nodes.new(kind)
        for k, v in ins.items():
            if k.startswith('p_'):
                setattr(node, k[2:], v)
                continue
            sock = node.inputs[k.replace('_', ' ')] if k.replace('_', ' ') in node.inputs else node.inputs[k]
            if hasattr(v, 'is_output') or isinstance(v, bpy.types.NodeSocket):
                self.t.links.new(v, sock)
            else:
                try:
                    sock.default_value = v
                except (TypeError, ValueError):
                    sock.default_value = (*v, 1.0) if len(v) == 3 else v
        return node

    def link(self, a, b):
        self.t.links.new(a, b)

    def attr(self, name='tint'):
        return self.n('ShaderNodeAttribute', p_attribute_name=name, p_attribute_type='GEOMETRY').outputs['Fac']

    def noise(self, scale, detail=4.0, rough=0.55, vec=None, dim='3D'):
        kw = dict(Scale=scale, Detail=detail, Roughness=rough)
        if vec is not None:
            kw['Vector'] = vec
        return self.n('ShaderNodeTexNoise', **kw)

    def ramp(self, fac, stops):
        """stops: [(pos, '#hex' or (r,g,b)), ...] -> colour socket"""
        r = self.t.nodes.new('ShaderNodeValToRGB')
        self.link(fac, r.inputs['Fac'])
        el = r.color_ramp.elements
        while len(el) > 1:
            el.remove(el[-1])
        el[0].position = stops[0][0]
        el[0].color = (*col(stops[0][1]), 1)
        for p, c in stops[1:]:
            e = el.new(p)
            e.color = (*col(c), 1)
        return r.outputs['Color']

    def math(self, op, a, b=0.0):
        n = self.t.nodes.new('ShaderNodeMath')
        n.operation = op
        for i, v in enumerate((a, b)):
            if isinstance(v, bpy.types.NodeSocket):
                self.link(v, n.inputs[i])
            else:
                n.inputs[i].default_value = v
        return n.outputs[0]

    def mix(self, fac, a, b):
        n = self.t.nodes.new('ShaderNodeMix')
        n.data_type = 'RGBA'
        fac_s = n.inputs['Factor'] if 'Factor' in n.inputs else n.inputs[0]
        a_s = [s for s in n.inputs if s.name == 'A' and s.type == 'RGBA'][0]
        b_s = [s for s in n.inputs if s.name == 'B' and s.type == 'RGBA'][0]
        for sock, v in ((fac_s, fac), (a_s, a), (b_s, b)):
            if isinstance(v, bpy.types.NodeSocket):
                self.link(v, sock)
            else:
                sock.default_value = (*col(v), 1) if sock.type == 'RGBA' else v
        out = [s for s in n.outputs if s.name == 'Result' and s.type == 'RGBA'][0]
        return out

    def bump(self, height, strength=0.3, distance=0.02, normal=None):
        kw = dict(Strength=strength, Distance=distance, Height=height)
        if normal is not None:
            kw['Normal'] = normal
        return self.n('ShaderNodeBump', **kw).outputs['Normal']

    def bsdf(self, color, rough=0.8, metal=0.0, normal=None, spec=0.5, sss=0.0, coat=0.0, emit=None, emit_k=0.0):
        b = self.n('ShaderNodeBsdfPrincipled')
        self._set(b, 'Base Color', color)
        self._set(b, 'Roughness', rough)
        self._set(b, 'Metallic', metal)
        self._set(b, 'Specular IOR Level', spec)
        if normal is not None:
            self._set(b, 'Normal', normal)
        if sss:
            self._set(b, 'Subsurface Weight', sss)
        if coat:
            self._set(b, 'Coat Weight', coat)
        if emit is not None:
            self._set(b, 'Emission Color', emit)
            self._set(b, 'Emission Strength', emit_k)
        self.link(b.outputs[0], self.out.inputs['Surface'])
        return b

    def _set(self, node, name, v):
        s = node.inputs[name]
        if isinstance(v, bpy.types.NodeSocket):
            self.link(v, s)
        elif s.type == 'RGBA':
            s.default_value = (*col(v), 1)
        else:
            s.default_value = v

    def coords(self, kind='Object'):
        return self.n('ShaderNodeTexCoord').outputs[kind]


def _vary(g, base, dark, light, t_amt=1.0, scale=3.0):
    """Base colour varied per part (tint) and across the surface (noise)."""
    t = g.attr('tint')
    c1 = g.ramp(t, [(0.0, dark), (0.5, base), (1.0, light)])
    nz = g.noise(scale, 6, 0.6).outputs['Fac']
    c2 = g.mix(g.math('MULTIPLY', g.math('SUBTRACT', nz, 0.5), 0.6), c1, dark)
    return c2


def stone(name='limestone', base='#d8c6a2', dark='#a98f69', light='#e9dcc0', rough=0.88, pit=0.35, dust='#efe5cf',
          scale=1.0):
    """Dressed limestone. scale: 1 for metre-sized blocks."""
    g = G(name)
    c = _vary(g, base, dark, light, scale=2.5 / scale)
    co = g.coords('Object')
    fine = g.noise(90 / scale, 3, 0.7, co).outputs['Fac']
    pits = g.n('ShaderNodeTexVoronoi', Scale=55 / scale, Vector=co).outputs['Distance']
    h = g.math('ADD', g.math('MULTIPLY', fine, 0.4), g.math('MULTIPLY', g.math('POWER', pits, 0.5), pit))
    c = g.mix(g.math('MULTIPLY', g.math('SUBTRACT', 1.0, fine), 0.25), c, dust)
    g.bsdf(c, rough, normal=g.bump(h, 0.35, 0.01 * scale), spec=0.35)
    return g.m


def rock(name='bedrock', base='#b9a98a', dark='#7d6d55', light='#d7caa9', rough=0.95, scale=1.0):
    g = G(name)
    co = g.coords('Object')
    big = g.noise(0.6 / scale, 8, 0.62, co).outputs['Fac']
    c = g.ramp(big, [(0.3, dark), (0.5, base), (0.7, light)])
    lich = g.noise(3.0 / scale, 4, 0.6, co).outputs['Fac']
    c = g.mix(g.math('GREATER_THAN', lich, 0.68), c, '#6e6a58')
    h = g.noise(6 / scale, 10, 0.7, co).outputs['Fac']
    g.bsdf(c, rough, normal=g.bump(h, 0.6, 0.06 * scale), spec=0.3)
    return g.m


def terrain(name='terrain', soil='#b08d68', rock_c='#cfc2a6', grass='#b9a275', green='#8a8658', slope=0.82,
            green_amt=0.25, scale=1.0):
    """Ground by slope (the shading normal) and noise: terra rossa soil, pale limestone on steep ground and in
    scattered sheets, dry spring grass, darker scrub in patches (`green_amt` of the area)."""
    g = G(name)
    geo_n = g.n('ShaderNodeNewGeometry')
    nz = g.n('ShaderNodeSeparateXYZ', Vector=geo_n.outputs['Normal']).outputs['Z']
    co = g.coords('Object')
    n_big = g.noise(0.012 / scale, 5, 0.6, co).outputs['Fac']
    n_mid = g.noise(0.08 / scale, 6, 0.62, co).outputs['Fac']
    n_fine = g.noise(1.2 / scale, 6, 0.6, co).outputs['Fac']
    c = g.ramp(n_mid, [(0.3, soil), (0.5, grass), (0.7, soil)])
    scrub = g.math('GREATER_THAN', g.math('ADD', n_big, g.math('MULTIPLY', n_fine, 0.35)), 1.0 - green_amt * 0.5 + 0.2)
    c = g.mix(g.math('MULTIPLY', scrub, 0.85), c, green)
    rock_mask = g.math('ADD', g.math('LESS_THAN', nz, slope), g.math('GREATER_THAN', n_fine, 0.66))
    c = g.mix(g.math('MINIMUM', rock_mask, 1.0), c, rock_c)
    c = g.mix(g.math('MULTIPLY', g.math('SUBTRACT', n_fine, 0.5), 0.25), c, '#6f5a42')
    h = g.noise(2.0 / scale, 8, 0.65, co).outputs['Fac']
    g.bsdf(c, 0.96, normal=g.bump(h, 0.45, 0.2), spec=0.25)
    return g.m


def earth(name='earth', base='#b49470', dark='#9c7e5c', light='#c6ab86'):
    """Packed earth and rubble (construction ramps, fills, threshing floors)."""
    g = G(name)
    co = g.coords('Object')
    n = g.noise(0.6, 6, 0.6, co).outputs['Fac']
    c = g.ramp(n, [(0.3, dark), (0.5, base), (0.75, light)])
    pebbles = g.n('ShaderNodeTexVoronoi', Scale=9.0, Vector=co).outputs['Distance']
    c = g.mix(g.math('MULTIPLY', g.math('LESS_THAN', pebbles, 0.08), 0.5), c, '#d2c6ac')
    g.bsdf(c, 0.97, normal=g.bump(g.math('ADD', n, g.math('MULTIPLY', pebbles, 0.5)), 0.5, 0.05), spec=0.2)
    return g.m


def wood(name='cedar', base='#8c5f42', dark='#5c3c28', light='#ab7c58', rough=0.62, grain=18.0, gold=None):
    """Wood with grain along the part's local x (beams are laid along x in build.py). Cedar by default;
    cypress '#b08a5a', olive '#9c8a5c', rough scaffold timber '#8b7a62'."""
    g = G(name)
    co = g.coords('Object')
    t = g.attr('tint')
    warp = g.noise(0.8, 3, 0.5, co).outputs['Fac']
    w = g.n('ShaderNodeTexWave', Vector=co, Scale=grain, Distortion=6.0, Detail=3.0, p_wave_type='BANDS',
            p_bands_direction='X').outputs['Fac']
    f = g.math('ADD', g.math('MULTIPLY', w, 0.6), g.math('MULTIPLY', warp, 0.4))
    c = g.ramp(f, [(0.2, dark), (0.55, base), (0.9, light)])
    c = g.mix(g.math('MULTIPLY', g.math('SUBTRACT', t, 0.5), 0.8), c, light)
    g.bsdf(c, rough, normal=g.bump(w, 0.12, 0.004), spec=0.4)
    return g.m


def metal(name='bronze', base='#c08a4e', rough=0.32, var=0.18, patina=None, scale=1.0):
    """Burnished bronze by default; gold '#e8b85c' (rough 0.22); iron '#5e5b57'. Never a mirror: hand-finished metal
    has a roughness that wanders across the surface."""
    g = G(name)
    co = g.coords('Object')
    n = g.noise(4.0 / scale, 6, 0.6, co).outputs['Fac']
    c = g.mix(g.math('MULTIPLY', n, var), base, '#5a3d22' if patina is None else patina)
    r = g.math('ADD', rough, g.math('MULTIPLY', g.math('SUBTRACT', n, 0.5), 0.2))
    scratch = g.noise(60 / scale, 2, 0.4, co).outputs['Fac']
    g.bsdf(c, r, metal=1.0, normal=g.bump(scratch, 0.05, 0.002))
    return g.m


def cloth(name='wool', base='#b9a88a', dark='#6f6250', light='#d8cdb5'):
    g = G(name)
    t = g.attr('tint')
    c = g.ramp(t, [(0.0, dark), (0.5, base), (1.0, light)])
    co = g.coords('Object')
    weave = g.noise(400, 2, 0.5, co).outputs['Fac']
    g.bsdf(c, 0.95, normal=g.bump(weave, 0.1, 0.001), spec=0.2, sss=0.0)
    return g.m


def plaster(name='plaster', base='#e8e0cf'):
    g = G(name)
    co = g.coords('Object')
    n = g.noise(1.5, 6, 0.6, co).outputs['Fac']
    c = g.mix(g.math('MULTIPLY', n, 0.3), base, '#bdb099')
    g.bsdf(c, 0.9, normal=g.bump(g.noise(30, 4, 0.6, co).outputs['Fac'], 0.15, 0.01))
    return g.m


def skin(name='skin', base='#9a6a48'):
    g = G(name)
    t = g.attr('tint')
    c = g.ramp(t, [(0, '#6e4a31'), (0.5, base), (1, '#b88a63')])
    g.bsdf(c, 0.6, sss=0.15, spec=0.4)
    return g.m


def rope(name='rope', base='#a08a62'):
    g = G(name)
    co = g.coords('Object')
    w = g.n('ShaderNodeTexWave', Vector=co, Scale=60, Distortion=2, p_wave_type='RINGS').outputs['Fac']
    c = g.ramp(w, [(0.3, '#6e5c3e'), (0.8, base)])
    g.bsdf(c, 0.95, normal=g.bump(w, 0.3, 0.003))
    return g.m


def emit(name='fire', color='#ff8a2a', strength=12.0, flicker_attr=False):
    g = G(name)
    e = g.n('ShaderNodeEmission', Color=(*col(color), 1), Strength=strength)
    g.link(e.outputs[0], g.out.inputs['Surface'])
    return g.m


def glow_metal(name='molten', color='#ffb347', strength=20.0):
    """Metal at casting heat: emission scaled by the mesh's tint (1 = just poured, 0 = cold dark crust)."""
    g = G(name)
    t = g.attr('tint')
    k = g.math('POWER', t, 1.6)
    c = g.ramp(t, [(0.0, '#3a2a20'), (0.35, '#8a2a0a'), (0.7, '#ff6a10'), (1.0, color)])
    co = g.coords('Object')
    crust = g.noise(8, 4, 0.6, co).outputs['Fac']
    b = g.bsdf('#2a221c', 0.7, metal=0.5, emit=c, emit_k=g.math('MULTIPLY', g.math('MULTIPLY', k, strength),
                                                                    g.math('ADD', 0.4, crust)))
    return g.m


def water(name='water', color='#2d4a52'):
    g = G(name)
    co = g.coords('Object')
    w = g.noise(0.4, 6, 0.6, co).outputs['Fac']
    g.bsdf(color, 0.06, normal=g.bump(w, 0.25, 0.3), spec=0.5)
    return g.m


def smoke(name='smoke', density=0.08, color='#d8d2c8', aniso=0.3, soft=1.6, billow=2.5):
    """A volume for smoke and cloud with soft edges: the density falls from the middle of the object's bounding
    box to nothing at its sides (`soft` is the falloff power) and billows with noise (`billow`: noise scale), so a
    lathe or a sphere reads as smoke, not as a lamp shade. The node named 'Principled Volume' takes the density
    (animate its input or the `density` value node 'amount'). Volumes are the slowest thing to render: keep them
    small in frame."""
    g = G(name)
    gen = g.coords('Generated')
    d = g.n('ShaderNodeVectorMath', p_operation='SUBTRACT')
    g.link(gen, d.inputs[0])
    d.inputs[1].default_value = (0.5, 0.5, 0.5)
    ln = g.n('ShaderNodeVectorMath', p_operation='LENGTH')
    g.link(d.outputs[0], ln.inputs[0])
    r = g.math('MULTIPLY', ln.outputs['Value'], 2.0)
    fall = g.math('POWER', g.math('MAXIMUM', g.math('SUBTRACT', 1.0, r), 0.0), soft)
    n = g.noise(billow, 6, 0.62, g.coords('Object')).outputs['Fac']
    lumps = g.math('MAXIMUM', g.math('SUBTRACT', g.math('MULTIPLY', n, 1.8), 0.55), 0.0)
    amt = g.n('ShaderNodeValue')
    amt.name = 'amount'
    amt.outputs[0].default_value = density
    dens = g.math('MULTIPLY', g.math('MULTIPLY', fall, lumps), amt.outputs[0])
    v = g.n('ShaderNodeVolumePrincipled', Color=(*col(color), 1), Anisotropy=aniso)
    v.name = 'Principled Volume'
    g.link(dens, v.inputs['Density'])
    g.link(v.outputs[0], g.out.inputs['Volume'])
    return g.m


def flat(name, color, rough=0.8, metal=0.0):
    g = G(name)
    g.bsdf(color, rough, metal=metal)
    return g.m


def mist_blob(name='cloud', color='#efebe3', amount=0.6, glow=1.5, power=3.0):
    """A soft cloud puff without a volume and without stochastic transparency (which speckles at film samples): a
    sphere that dims what is behind it (a grey transparent filter) and adds its own light, both by how squarely it
    faces the camera (layer weight), so it fades to nothing at its silhouette. Clusters of these read as smoke or a
    luminous cloud. `glow` is the light it adds at full amount. Animate the value node 'amount' (0 = invisible)."""
    g = G(name)
    lw = g.n('ShaderNodeLayerWeight', Blend=0.5)
    face = g.math('POWER', g.math('SUBTRACT', 1.0, lw.outputs['Facing']), power)
    n = g.noise(0.25, 5, 0.6, g.coords('Object')).outputs['Fac']
    amt = g.n('ShaderNodeValue')
    amt.name = 'amount'
    amt.outputs[0].default_value = amount
    a = g.math('MINIMUM', g.math('MULTIPLY', g.math('MULTIPLY', face, g.math('ADD', 0.4, n)), amt.outputs[0]), 0.95)
    keep = g.math('SUBTRACT', 1.0, g.math('MULTIPLY', a, 0.85))
    tcol = g.n('ShaderNodeCombineColor')
    for i in range(3):
        g.link(keep, tcol.inputs[i])
    tr = g.n('ShaderNodeBsdfTransparent')
    g.link(tcol.outputs[0], tr.inputs['Color'])
    em = g.n('ShaderNodeEmission', Color=(*col(color), 1))
    g.link(g.math('MULTIPLY', a, glow), em.inputs['Strength'])
    add_ = g.n('ShaderNodeAddShader')
    g.link(tr.outputs[0], add_.inputs[0])
    g.link(em.outputs[0], add_.inputs[1])
    g.link(add_.outputs[0], g.out.inputs['Surface'])
    aov = g.n('ShaderNodeOutputAOV')          # its cover, so finish can take the haze depth from behind it
    aov.aov_name = 'veil'
    g.link(g.math('MULTIPLY', a, 0.85), aov.inputs['Value'])
    try:
        g.m.cycles.emission_sampling = 'NONE'    # its light is seen, not cast: no light-sampling noise
    except AttributeError:
        pass
    return g.m
