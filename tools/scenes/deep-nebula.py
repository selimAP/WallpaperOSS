"""A star forming nebula as real gas in space: three volumes at different distances.

scene.jpg    the far glowing clouds
sprites.png  top half: dark dust pillars with glowing rims; bottom half: thin veils close by
The wallpaper moves the layers against each other and puts stars between them.
"""
import math
import os
import pathlib
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib
import numpy as np
from mathutils import Vector

DRAFT = lib.DRAFT
WIDTH, HEIGHT = (960, 540) if DRAFT else (1920, 1080)


class Graph:
    """Small helper to write volume shaders as expressions."""

    def __init__(self, tree):
        self.new, self.link = tree.nodes.new, tree.links.new

    def math(self, operation, a, b=None, clamp=False):
        node = self.new("ShaderNodeMath")
        node.operation, node.use_clamp = operation, clamp
        for index, value in enumerate((a, b)):
            if value is None:
                continue
            if isinstance(value, (int, float)):
                node.inputs[index].default_value = value
            else:
                self.link(value, node.inputs[index])
        return node.outputs[0]

    def vector(self, operation, a, b=None):
        node = self.new("ShaderNodeVectorMath")
        node.operation = operation
        for index, value in enumerate((a, b)):
            if value is None:
                continue
            if isinstance(value, (tuple, list, Vector)):
                node.inputs[index].default_value = value
            else:
                self.link(value, node.inputs[index])
        return node.outputs["Value" if operation in ("LENGTH", "DOT_PRODUCT", "DISTANCE") else "Vector"]

    def noise(self, point, scale, detail=9.0, rough=0.62, distortion=0.0, offset=0.0):
        node = self.new("ShaderNodeTexNoise")
        node.inputs["Scale"].default_value = scale
        node.inputs["Detail"].default_value = detail
        node.inputs["Roughness"].default_value = rough
        node.inputs["Distortion"].default_value = distortion
        self.link(self.vector("ADD", point, (offset, offset * 0.37, -offset * 0.61)), node.inputs["Vector"])
        return node.outputs["Fac"]

    def ramp(self, value, low, high):
        t = self.math("DIVIDE", self.math("SUBTRACT", value, low), high - low, clamp=True)
        return self.math("MULTIPLY", self.math("MULTIPLY", t, t), self.math("SUBTRACT", 3.0, self.math("MULTIPLY", t, 2.0)))

    def mix(self, factor, a, b):
        node = self.new("ShaderNodeMix")
        node.data_type = "RGBA"
        self.link(factor, node.inputs[0])
        for index, value in ((6, a), (7, b)):
            if isinstance(value, tuple):
                node.inputs[index].default_value = (*value, 1)
            else:
                self.link(value, node.inputs[index])
        return node.outputs[2]


def volume(name, size, build):
    mat = bpy.data.materials.new(name)
    tree, new, link = lib._nodes(mat)
    graph = Graph(tree)
    out = new("ShaderNodeOutputMaterial")
    where = new("ShaderNodeNewGeometry").outputs["Position"]
    emission_color, emission, absorption = build(graph, where)
    glow, dust, add = new("ShaderNodeEmission"), new("ShaderNodeVolumeAbsorption"), new("ShaderNodeAddShader")
    link(emission_color, glow.inputs["Color"])
    link(emission, glow.inputs["Strength"])
    dust.inputs["Color"].default_value = (0.0, 0.0, 0.0, 1)
    link(absorption, dust.inputs["Density"])
    link(glow.outputs[0], add.inputs[0])
    link(dust.outputs[0], add.inputs[1])
    link(add.outputs[0], out.inputs["Volume"])
    lib.box(size, (0, 0, 0), mat, name=name)


def envelope(g, p, centre, radius):
    """1 inside a soft ellipsoid, falling to 0 at its surface."""
    d = g.vector("LENGTH", g.vector("DIVIDE", g.vector("SUBTRACT", p, centre), radius))
    return g.math("SUBTRACT", 1.0, g.ramp(d, 0.25, 1.0))


def lamp(g, p, at, reach):
    """Brightness of gas lit by a young star at `at`."""
    d = g.vector("DISTANCE", p, at)
    return g.math("DIVIDE", 1.0, g.math("ADD", 1.0, g.math("POWER", g.math("DIVIDE", d, reach), 2.4)))


def warp(g, p, scale, amount, offset):
    shifts = []
    for k in range(3):
        shifts.append(g.math("MULTIPLY", g.math("SUBTRACT", g.noise(p, scale, 3.0, 0.5, 0.0, offset + k * 7.3), 0.5), amount))
    combine = g.new("ShaderNodeCombineXYZ")
    for k, value in enumerate(shifts):
        g.link(value, combine.inputs[k])
    return g.vector("ADD", p, combine.outputs[0])


def far_clouds(g, p):
    q = warp(g, p, 0.23, 4.2, 3.0)
    shape = envelope(g, p, (0.0, 0.0, 0.0), (12.0, 3.2, 6.8))
    body = g.noise(q, 0.27, 11.0, 0.64, 0.35)
    ridge = g.math("SUBTRACT", 1.0, g.math("ABSOLUTE", g.math("MULTIPLY", g.math("SUBTRACT", g.noise(q, 0.55, 10.0, 0.62, 0.2, 11.0), 0.5), 5.0)), clamp=True)
    gas = g.math("MULTIPLY", g.math("ADD", g.math("MULTIPLY", g.ramp(body, 0.5, 0.68), 0.75),
                                  g.math("MULTIPLY", g.math("POWER", ridge, 6.0), g.math("MULTIPLY", g.ramp(body, 0.44, 0.58), 2.2))), shape)
    core = lamp(g, p, (-2.6, 0.4, 0.9), 1.7)
    second = lamp(g, p, (4.8, -0.2, -1.2), 1.4)
    hue = g.ramp(g.noise(q, 0.19, 4.0, 0.55, 0.0, 29.0), 0.4, 0.62)
    colour = g.mix(hue, (0.55, 0.035, 0.12), (0.025, 0.16, 0.34))
    colour = g.mix(g.ramp(core, 0.12, 0.75), colour, (1.0, 0.62, 0.34))
    colour = g.mix(g.ramp(second, 0.2, 0.8), colour, (0.3, 0.75, 0.95))
    power = g.math("MULTIPLY", gas, g.math("ADD", 0.14, g.math("ADD", g.math("MULTIPLY", core, 2.6), g.math("MULTIPLY", second, 1.5))))
    dust_noise = g.noise(q, 0.42, 10.0, 0.66, 0.5, 47.0)
    dust = g.math("MULTIPLY", g.math("MULTIPLY", g.ramp(dust_noise, 0.53, 0.6), shape), 5.5)
    return colour, g.math("MULTIPLY", power, 1.25), dust


def pillars(g, p):
    """Dense columns of dust rising from below, their edges set aglow."""
    q = warp(g, p, 0.5, 1.7, 61.0)
    dense = None
    for (x, base, tip, wide) in ((-8.2, -6.5, 1.6, 1.9), (-5.6, -6.5, -0.9, 1.2), (-3.6, -6.5, -3.3, 0.7), (6.9, -6.5, -0.2, 2.1), (9.6, -6.5, 2.9, 1.5),
                                  (4.6, -6.5, -2.9, 0.65)):
        split = g.new("ShaderNodeSeparateXYZ")
        g.link(q, split.inputs[0])
        x_, y_, z_ = split.outputs["X"], split.outputs["Y"], split.outputs["Z"]
        height = g.math("DIVIDE", g.math("SUBTRACT", z_, base), tip - base)
        lean = g.math("SUBTRACT", x_, g.math("ADD", x, g.math("MULTIPLY", height, 1.1 if x < 0 else -1.2)))
        radius = g.math("MULTIPLY", wide, g.math("SUBTRACT", 1.15, g.math("MULTIPLY", g.math("MINIMUM", g.math("MAXIMUM", height, 0.0), 1.0), 0.72)))
        around = g.math("SQRT", g.math("ADD", g.math("POWER", g.math("DIVIDE", lean, radius), 2.0), g.math("POWER", g.math("DIVIDE", y_, 1.1), 2.0)))
        cap = g.math("SUBTRACT", 1.0, g.ramp(height, 0.86, 1.08))
        column = g.math("MULTIPLY", g.math("SUBTRACT", 1.0, g.ramp(around, 0.45, 1.25)), cap)
        dense = column if dense is None else g.math("MAXIMUM", dense, column)
    grain = g.noise(q, 1.15, 12.0, 0.68, 0.45, 83.0)
    carved = g.math("SUBTRACT", g.math("ADD", dense, g.math("MULTIPLY", g.math("SUBTRACT", grain, 0.5), 2.3)), 0.42)
    solid = g.math("MULTIPLY", g.ramp(carved, 0.0, 0.22), g.ramp(dense, 0.02, 0.2))
    skin = g.math("MULTIPLY", g.math("MULTIPLY", g.ramp(carved, -0.16, 0.0), g.math("SUBTRACT", 1.0, g.ramp(carved, 0.0, 0.14))),
                  g.ramp(dense, 0.01, 0.15))
    light = g.math("ADD", lamp(g, p, (-2.6, -1.0, 2.5), 4.2), g.math("MULTIPLY", lamp(g, p, (3.0, -1.0, 3.2), 3.0), 0.8))
    colour = g.mix(g.ramp(light, 0.2, 0.55), (0.35, 0.05, 0.03), (1.0, 0.5, 0.2))
    glow = g.math("MULTIPLY", g.math("MULTIPLY", skin, g.math("POWER", light, 2.0)), 7.0)
    return colour, glow, g.math("MULTIPLY", solid, 7.0)


def veils(g, p):
    q = warp(g, p, 0.35, 3.0, 101.0)
    shape = g.math("MAXIMUM", envelope(g, p, (-9.0, 0.0, 4.2), (8.0, 1.6, 4.5)), envelope(g, p, (9.5, 0.0, -4.0), (8.0, 1.6, 4.0)))
    thread = g.math("SUBTRACT", 1.0, g.math("ABSOLUTE", g.math("MULTIPLY", g.math("SUBTRACT", g.noise(q, 0.62, 9.0, 0.6, 0.25, 117.0), 0.5), 6.0)), clamp=True)
    gas = g.math("MULTIPLY", g.math("MULTIPLY", g.math("POWER", thread, 3.0), g.ramp(g.noise(q, 0.3, 5.0, 0.6, 0.0, 131.0), 0.45, 0.68)), shape)
    colour = g.mix(g.ramp(g.noise(q, 0.2, 3.0, 0.5, 0.0, 149.0), 0.42, 0.6), (0.06, 0.32, 0.55), (0.5, 0.08, 0.3))
    return colour, g.math("MULTIPLY", gas, 2.4), g.math("MULTIPLY", gas, 1.4)


def shoot(path, build, size, transparent):
    scene = lib.reset(seed=4)
    lib.sky(None, color=(0.0016, 0.0022, 0.006))
    volume("gas", size, build)
    cam = lib.camera((0, -30, 0), (0, 0, 0), lens=70)
    scene.render.engine = "CYCLES"
    lib._use_gpu(scene)
    scene.render.resolution_x, scene.render.resolution_y = WIDTH, HEIGHT
    scene.cycles.samples = 24 if DRAFT else 320
    scene.cycles.use_denoising = False
    scene.cycles.volume_step_rate = 0.5 if DRAFT else 0.2
    scene.cycles.volume_max_steps = 512
    scene.cycles.volume_bounces = 0
    scene.render.film_transparent = transparent
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = 0.35
    settings = scene.render.image_settings
    settings.file_format, settings.color_mode = ("PNG", "RGBA") if transparent else ("JPEG", "RGB")
    settings.quality = 93
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def pixels(path):
    image = bpy.data.images.load(str(path))
    data = np.empty(WIDTH * HEIGHT * 4, np.float32)
    image.pixels.foreach_get(data)
    return data.reshape(HEIGHT, WIDTH, 4)


target = lib.out_dir("nebula")
if DRAFT:
    target = pathlib.Path(os.environ.get("TMPDIR", "/tmp")) / "scene-drafts" / "nebula"
    target.mkdir(parents=True, exist_ok=True)
work = pathlib.Path(tempfile.mkdtemp(prefix="woss-nebula-"))
shoot(target / "scene.jpg", far_clouds, (28, 10, 16), False)
shoot(work / "mid.png", pillars, (28, 4, 16), True)
shoot(work / "near.png", veils, (30, 3.6, 17), True)
atlas = bpy.data.images.new("atlas", WIDTH, HEIGHT * 2, alpha=True)
atlas.pixels.foreach_set(np.concatenate((pixels(work / "near.png"), pixels(work / "mid.png")), axis=0).ravel())
atlas.filepath_raw = str(target / "sprites.png")
atlas.file_format = "PNG"
atlas.save()
print("RENDERED", target)
