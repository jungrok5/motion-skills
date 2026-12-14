"""Render settings, the sky and the sun.

The sun is where it really was: `sun_position(lat, lon, day_of_year, hour)` (a standard low-precision solar position,
good to about a degree), so a shot set in the month the sources name has that month's light and shadow lengths.

Output is a multilayer EXR per frame with the denoised Combined pass and a Mist pass (linear depth / `MIST_DEPTH`);
`finish.py` turns the mist into aerial haze, so the haze is a choice made after the render, not baked into it.
"""
import math
import os

import bpy

from .util import col

SKY_ROT0 = 90.0           # sky texture: sun_rotation for azimuth 0 (north = +y); checked in LESSONS
MIST_DEPTH = 20000.0       # metres: mist pass value 1.0 = this far

QUALITY = {
    'draft':   dict(spp=8,   scale=0.35, thr=0.2),    # composition
    'preview': dict(spp=16,  scale=0.5,  thr=0.08),   # light and materials
    'final':   dict(spp=24,  scale=1.0,  thr=0.04),   # the film (denoised)
    'hero':    dict(spp=128, scale=1.0,  thr=0.01),   # posters and single stills
}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


def setup(scene, size=(1280, 720), quality='final', spp=None, scale=None, threads=0):
    q = dict(QUALITY[quality])
    if spp:
        q['spp'] = spp
    if scale:
        q['scale'] = scale
    r = scene.render
    r.engine = 'CYCLES'
    r.resolution_x, r.resolution_y = size
    r.resolution_percentage = max(1, round(q['scale'] * 100))
    r.use_motion_blur = False
    r.film_transparent = False
    r.use_persistent_data = True            # keep the BVH of what did not change between frames
    if threads:
        r.threads_mode = 'FIXED'
        r.threads = threads
    c = scene.cycles
    c.device = 'CPU'
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        for kind in ('OPTIX', 'CUDA', 'METAL', 'HIP', 'ONEAPI'):
            try:
                prefs.compute_device_type = kind
                prefs.get_devices()
                if any(d.type == kind for d in prefs.devices):
                    for d in prefs.devices:
                        d.use = d.type == kind
                    c.device = 'GPU'
                    break
            except Exception:
                continue
    except Exception:
        pass
    c.samples = q['spp']
    c.use_adaptive_sampling = True
    c.adaptive_threshold = q['thr']
    c.adaptive_min_samples = max(4, q['spp'] // 3)
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    c.denoising_prefilter = 'ACCURATE'
    c.use_light_tree = True
    c.max_bounces = 6
    c.diffuse_bounces = 2
    c.glossy_bounces = 2
    c.transmission_bounces = 2
    c.volume_bounces = 0
    c.transparent_max_bounces = 32          # mist blobs overlap; too few bounces leave speckles
    c.caustics_reflective = False
    c.caustics_refractive = False
    c.blur_glossy = 1.0
    c.sample_clamp_indirect = 4.0
    c.use_animated_seed = False
    c.volume_step_rate = 4.0
    c.texture_limit_render = '2048'
    vl = scene.view_layers[0]
    vl.use_pass_mist = True
    if 'veil' not in [a.name for a in vl.aovs]:      # how much a mist blob covers each pixel (finish sees past it)
        a = vl.aovs.add()
        a.name, a.type = 'veil', 'VALUE'
    if scene.world is None:
        scene.world = bpy.data.worlds.new('world')
    ms = scene.world.mist_settings
    ms.start, ms.depth, ms.falloff = 0.0, MIST_DEPTH, 'LINEAR'
    im = r.image_settings
    if hasattr(im, 'media_type'):
        im.media_type = 'MULTI_LAYER_IMAGE'
    im.file_format = 'OPEN_EXR_MULTILAYER'
    im.color_depth = '16'
    im.exr_codec = 'ZIP'
    scene.view_settings.view_transform = 'Standard'
    return q


def sun_position(lat, lon, doy, hour, tz=None):
    """Solar elevation and azimuth (degrees; azimuth clockwise from north) at local mean solar time `hour` on day of
    year `doy`. Low precision (about 1°), which is all a film needs; no calendar or time zone arithmetic."""
    g = 2 * math.pi / 365.0 * (doy - 1 + (hour - 12) / 24)
    decl = (0.006918 - 0.399912 * math.cos(g) + 0.070257 * math.sin(g) - 0.006758 * math.cos(2 * g)
            + 0.000907 * math.sin(2 * g) - 0.002697 * math.cos(3 * g) + 0.00148 * math.sin(3 * g))
    ha = math.radians((hour - 12) * 15)
    la = math.radians(lat)
    el = math.asin(math.sin(la) * math.sin(decl) + math.cos(la) * math.cos(decl) * math.cos(ha))
    az = math.atan2(-math.sin(ha), math.tan(decl) * math.cos(la) - math.sin(la) * math.cos(ha))
    return math.degrees(el), (math.degrees(az) + 360) % 360


class Sky:
    """Physical sky (multiple scattering) plus a sun lamp at the same direction for crisp shadows. `set(el, az)`
    each frame. The world's sun disc is off: the lamp is the sun; the sky is the fill. In the scene +y is north,
    +x is east."""

    def __init__(self, scene, strength=0.35, sun_w=4.5, air=1.0, dust=2.5, ozone=1.0, sun_angle=0.53,
                 warm='#fff1dc', altitude=750.0):
        w = scene.world
        try:
            w.use_nodes = True
        except Exception:
            pass
        nt = w.node_tree
        for n in list(nt.nodes):
            nt.nodes.remove(n)
        out = nt.nodes.new('ShaderNodeOutputWorld')
        bg = nt.nodes.new('ShaderNodeBackground')
        sky = nt.nodes.new('ShaderNodeTexSky')
        try:
            sky.sky_type = 'MULTIPLE_SCATTERING'
        except TypeError:
            sky.sky_type = 'NISHITA'           # Blender 4.x
        sky.sun_disc = False
        for k, v in (('air_density', air), ('aerosol_density', dust), ('ozone_density', ozone), ('altitude', altitude)):
            if hasattr(sky, k):
                setattr(sky, k, v)
        nt.links.new(sky.outputs[0], bg.inputs['Color'])
        bg.inputs['Strength'].default_value = strength
        nt.links.new(bg.outputs[0], out.inputs['Surface'])
        self.sky, self.bg = sky, bg
        ld = bpy.data.lights.new('sun', 'SUN')
        ld.angle = math.radians(sun_angle)
        ld.color = col(warm)
        self.sun_w = sun_w
        ld.energy = sun_w
        self.lamp = bpy.data.objects.new('sun', ld)
        scene.collection.objects.link(self.lamp)
        self.strength = strength

    def set(self, el, az, strength=None, sun=None):
        """Elevation and azimuth in degrees (azimuth from north, clockwise). Low sun: warmer, weaker lamp."""
        self.sky.sun_elevation = math.radians(el)
        self.sky.sun_rotation = math.radians(SKY_ROT0 - az)
        a = math.radians(az)
        e = math.radians(max(el, -2))
        d = (math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e))   # towards the sun (x east, y north)
        self.lamp.rotation_mode = 'QUATERNION'
        from mathutils import Vector
        self.lamp.rotation_quaternion = (-Vector(d)).to_track_quat('-Z', 'Y')
        k = max(0.0, min(1.0, (el + 1.5) / 12))
        self.lamp.data.energy = (self.sun_w if sun is None else sun) * k
        warm = max(0.0, min(1.0, 1 - el / 25))
        self.lamp.data.color = (1.0, 0.93 - 0.25 * warm, 0.82 - 0.42 * warm)
        self.bg.inputs['Strength'].default_value = self.strength if strength is None else strength


def link(ob, collection=None):
    (collection or bpy.context.scene.collection).objects.link(ob)
    return ob


def render(scene, path, seed=0, frame=1):
    """Render one frame to a multilayer EXR, through a temp name so a killed render never leaves half a file."""
    scene.cycles.seed = (seed * 7919 + frame * 104729) % 2147483647
    tmp = path[:-4] + '.part.exr'
    scene.render.filepath = tmp
    bpy.ops.render.render(write_still=True)
    os.replace(tmp, path)
    return path
