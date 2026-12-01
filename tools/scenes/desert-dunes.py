import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib
import numpy as np
from mathutils import Vector, noise

scene = lib.reset(seed=5)

# turn the photographed sky so the low sun grazes the dunes from the right
image = bpy.data.images.load(str(lib.CACHE / "hdris" / "qwantani_sunset_puresky" / "sky.hdr"))
width, height = image.size
pixels = np.empty(width * height * 4, np.float32)
image.pixels.foreach_get(pixels)
row, column = np.unravel_index(np.argmax(pixels.reshape(height, width, 4)[..., :3].sum(axis=2)), (height, width))
sun_azimuth = (0.5 - column / width) * math.tau
bpy.data.images.remove(image)
wanted = math.pi / 2 - math.radians(52)
lib.sky("qwantani_sunset_puresky", strength=0.32, camera_strength=0.8, rotation=sun_azimuth - wanted,
        tint=(1.05, 0.82, 0.68))


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def dune_row(x, y, angle, spacing, high, seed):
    """Parallel dunes with a gentle windward side, a sharp crest and a steep slip face."""
    u = x * math.cos(angle) + y * math.sin(angle)
    v = -x * math.sin(angle) + y * math.cos(angle)
    u += noise.noise(Vector((v * 0.011, u * 0.004, seed))) * spacing * 0.75 \
        + noise.noise(Vector((v * 0.037, seed, u * 0.01))) * spacing * 0.17
    phase = (u / spacing) % 1.0
    crest = 0.76
    shape = (phase / crest) ** 1.55 if phase < crest else (1 - (phase - crest) / (1 - crest)) ** 1.25
    size = 0.65 + 0.7 * noise.noise(Vector((v * 0.014, math.floor(u / spacing) * 3.7, seed)))
    return shape * high * max(0.15, size)


def ground(x, y):
    d = math.hypot(x, y)
    h = dune_row(x, y, 0.38, 62.0, 9.0 * smooth(8, 60, d) + 1.6, 1.0)
    h += dune_row(x, y, -0.22, 23.0, 1.5 * smooth(2, 24, d) + 0.35, 7.0)
    h += noise.noise(Vector((x * 0.06, y * 0.06, 3))) * 0.8 * smooth(3, 30, d)
    h += smooth(240, 900, d) * (10 + 16 * noise.noise(Vector((x * 0.004, y * 0.004, 9))))
    return h


# rings of vertices: dense close to the camera, coarse far away
radii = [0.6 * (1.0105 ** i) for i in range(830)]
columns = 900
spread = math.radians(130)
verts = []
for r in radii:
    for i in range(columns + 1):
        a = math.pi / 2 + (i / columns - 0.5) * spread
        x, y = math.cos(a) * r, math.sin(a) * r
        verts.append((x, y, ground(x, y)))
w = columns + 1
faces = [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i)
         for j in range(len(radii) - 1) for i in range(columns)]

sand = lib.material("sand", (0.52, 0.25, 0.085), rough=0.92)
tree = sand.node_tree
new, link = tree.nodes.new, tree.links.new
bsdf = [n for n in tree.nodes if n.type == "BSDF_PRINCIPLED"][0]
coords = new("ShaderNodeNewGeometry")


def texture(kind, scale, **inputs):
    mapping, node = new("ShaderNodeMapping"), new(kind)
    mapping.inputs["Scale"].default_value = scale
    link(coords.outputs["Position"], mapping.inputs[0])
    link(mapping.outputs[0], node.inputs["Vector"])
    for key, value in inputs.items():
        node.inputs[key].default_value = value
    return node


ripples = texture("ShaderNodeTexWave", (1.0, 0.36, 1.0), Scale=1.25, Distortion=9.0, Detail=3.0)
ripples.inputs["Detail Scale"].default_value = 0.55
grain = texture("ShaderNodeTexNoise", (1, 1, 1), Scale=38.0, Detail=3.0)
tone = texture("ShaderNodeTexNoise", (1, 1, 1), Scale=0.09, Detail=6.0)
colors = new("ShaderNodeValToRGB")
colors.color_ramp.elements[0].position, colors.color_ramp.elements[1].position = 0.34, 0.68
colors.color_ramp.elements[0].color = (0.40, 0.165, 0.052, 1)
colors.color_ramp.elements[1].color = (0.62, 0.34, 0.13, 1)
link(tone.outputs["Fac"], colors.inputs[0])
link(colors.outputs[0], bsdf.inputs["Base Color"])
first, second = new("ShaderNodeBump"), new("ShaderNodeBump")
first.inputs["Strength"].default_value, first.inputs["Distance"].default_value = 0.55, 0.048
second.inputs["Strength"].default_value, second.inputs["Distance"].default_value = 0.45, 0.012
link(ripples.outputs["Fac"], first.inputs["Height"])
link(grain.outputs["Fac"], second.inputs["Height"])
link(first.outputs[0], second.inputs["Normal"])
link(second.outputs[0], bsdf.inputs["Normal"])
lib.mesh("dunes", verts, faces, sand, smooth=True)

cam_at = Vector((0.0, -1.0, ground(0, -1.0) + 4.2))
cam = lib.camera(cam_at, (-2.0, 40.0, cam_at.z - 3.1), lens=26)
cam.data.clip_end = 9000.0
lib.light("SUN", (30, 14, 10), 5.2, (1.0, 0.54, 0.22), target=(0, 0, 4.5)).data.angle = math.radians(0.6)
lib.haze((7000, 4200, 70), (0, 1900, 12), 0.00038, color=(1.0, 0.72, 0.5), anisotropy=0.65)

lib.render("desert-dunes", samples=192, exposure=-0.35, depth_range=(3.0, 400.0))
