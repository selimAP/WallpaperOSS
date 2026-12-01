# Atlas of modelled fish for the aquarium: one row per species, seen from the side (facing left) to
# head on (facing the viewer) in steps of 15 degrees, so that they can really turn in the shader.
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pathlib
import tempfile

import bpy
import lib
import numpy as np
from mathutils import Matrix, Vector, noise

def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def curve(points):
    """Smooth interpolation through (t, value) pairs."""
    def slope(i):
        a, b = points[max(i - 1, 0)], points[min(i + 1, len(points) - 1)]
        return (b[1] - a[1]) / (b[0] - a[0])

    def at(t):
        for i, ((a, va), (b, vb)) in enumerate(zip(points, points[1:])):
            if t <= b:
                s, d = (t - a) / (b - a), b - a
                return (va * (2 * s ** 3 - 3 * s * s + 1) + slope(i) * d * (s ** 3 - 2 * s * s + s)
                        + vb * (-2 * s ** 3 + 3 * s * s) + slope(i + 1) * d * (s ** 3 - s * s))
        return points[-1][1]
    return at


def colored(name, rough, metal, alpha=1.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    bsdf = tree.nodes["Principled BSDF"]
    attribute = tree.nodes.new("ShaderNodeAttribute")
    attribute.attribute_name = "color"
    tree.links.new(attribute.outputs["Color"], bsdf.inputs["Base Color"])
    tree.links.new(attribute.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 0.08
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Alpha"].default_value = alpha
    if metal > 0:
        voronoi, bump = tree.nodes.new("ShaderNodeTexVoronoi"), tree.nodes.new("ShaderNodeBump")
        coords = tree.nodes.new("ShaderNodeTexCoord")
        voronoi.inputs["Scale"].default_value = 34
        bump.inputs["Strength"].default_value = 0.16
        bump.inputs["Distance"].default_value = 0.025
        tree.links.new(coords.outputs["Object"], voronoi.inputs["Vector"])
        tree.links.new(voronoi.outputs["Distance"], bump.inputs["Height"])
        tree.links.new(bump.outputs[0], bsdf.inputs["Normal"])
    return mat


def paint(obj, colors):
    layer = obj.data.color_attributes.new("color", "FLOAT_COLOR", "POINT")
    for item, color in zip(layer.data, colors):
        item.color = (*color, 1)


def fish(centre, top, bottom, body_color, fin_color, fins, eye_t=0.11, thick=0.34, eye=0.052):
    nt, na = 240, 160
    verts, colors, faces = [], [], []
    for j in range(nt + 1):
        t = j / nt
        z_top, z_bottom = top(t), bottom(t)
        mid, half = (z_top + z_bottom) / 2, (z_top - z_bottom) / 2
        for i in range(na):
            a = i / na * math.tau
            y = math.sin(a) * half * thick * 2 * (1 - 0.5 * t)
            z = mid + math.cos(a) * half
            verts.append((centre[0] + t * 1.5 - 0.85, y, centre[1] + z))
            grain = noise.noise(Vector((t * 60, math.cos(a) * 22, centre[0]))) * 0.5 + 0.5
            color = body_color(t, math.cos(a))
            gill = math.exp(-((t - 0.24 + 0.05 * math.cos(a) ** 2) * 90) ** 2) * (abs(math.cos(a)) < 0.75)
            colors.append(tuple(c * (0.84 + 0.3 * grain) * (1 - 0.4 * gill) for c in color))
    for j in range(nt):
        for i in range(na):
            a, b = j * na + i, j * na + (i + 1) % na
            faces.append((a, b, b + na, a + na))
    body = lib.mesh("fish", verts, faces, colored("skin", 0.38, 0.3), smooth=True)
    paint(body, colors)

    membrane = colored("fin", 0.5, 0.0, 0.78)
    sides = []
    for root, tip, y in fins:
        sides.append((root, tip, y, y))
        if y:  # paired fins: one on each flank, spread a little outwards
            sides.append((root, tip, y, -y))
    for outline_root, outline_tip, _, y in sides:
        steps, spans = 60, 24
        verts, colors, faces = [], [], []
        for j in range(spans + 1):
            v = j / spans
            for i in range(steps + 1):
                u = i / steps
                a, b = outline_root(u), outline_tip(u)
                x, z = a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v
                ray = abs(math.sin(u * math.pi * 17))
                wave = math.sin(u * 28) * 0.012 * v
                x -= (x - a[0]) * 0.05 * ray * v ** 6
                z -= (z - a[1]) * 0.05 * ray * v ** 6
                flare = math.copysign(0.22 * v, y) if y else 0.0
                verts.append((centre[0] + x * 1.5 - 0.85, y + flare + wave, centre[1] + z))
                colors.append(tuple(c * (0.55 + 0.75 * ray) for c in fin_color(u, v)))
        w = steps + 1
        faces = [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i)
                 for j in range(spans) for i in range(steps)]
        fin = lib.mesh("fin", verts, faces, membrane, smooth=True)
        paint(fin, colors)

    t = eye_t
    z = (top(t) + bottom(t)) / 2 + (top(t) - bottom(t)) * 0.12
    half = (top(t) - bottom(t)) / 2
    radius = eye
    for side in (-1, 1):
        y = side * half * thick * 2 * (1 - 0.5 * t) * 0.93
        at = (centre[0] + t * 1.5 - 0.85, y, centre[1] + z)
        lib.sphere(at, radius, lib.material("iris", (0.75, 0.5, 0.12), rough=0.15, metal=0.6), scale=(1, 0.55, 1))
        lib.sphere((at[0], at[1] + side * radius * 0.42, at[2]), radius * 0.6,
                   lib.material("pupil", (0.002, 0.002, 0.003), rough=0.03), scale=(1, 0.5, 1))


def line(*points):
    fx = curve([(i / (len(points) - 1), p[0]) for i, p in enumerate(points)])
    fz = curve([(i / (len(points) - 1), p[1]) for i, p in enumerate(points)])
    return lambda u: (fx(u), fz(u))


def standard_fins(top, bottom, dorsal, anal, tail):
    return [
        (lambda u: (0.36 + u * 0.4, top(0.36 + u * 0.4) - 0.02), line(*dorsal), 0.0),
        (lambda u: (0.55 + u * 0.28, bottom(0.55 + u * 0.28) + 0.02), line(*anal), 0.0),
        (lambda u: (0.97, top(0.97) - u * (top(0.97) - bottom(0.97))), line(*tail), 0.0),
        (lambda u: (0.27 + u * 0.03, -0.02 - u * 0.1), line((0.46, 0.0), (0.5, -0.1), (0.42, -0.2)), -0.17),
    ]


SPECIES = []

# 0: neon tetra
top = curve([(0, 0.0), (0.08, 0.12), (0.3, 0.24), (0.55, 0.2), (0.85, 0.07), (1, 0.07)])
bottom = curve([(0, -0.03), (0.08, -0.12), (0.3, -0.22), (0.55, -0.18), (0.85, -0.07), (1, -0.08)])


def tetra(t, v):
    color = mix((0.5, 0.55, 0.55), (0.04, 0.07, 0.045), smooth(0.35, 0.8, v))
    stripe = math.exp(-((v - 0.18 + 0.16 * t) * 6) ** 2) * smooth(0.04, 0.1, t) * (1 - smooth(0.78, 0.9, t))
    red = smooth(0.38, 0.52, t) * smooth(0.05, -0.25, v)
    color = mix(color, (0.85, 0.015, 0.008), red)
    return mix(color, (0.0, 0.55, 1.25), stripe)


def species0(top=top, bottom=bottom):
    fish((0, 0), top, bottom, tetra, lambda u, v: (0.5, 0.55, 0.55),
         standard_fins(top, bottom, [(0.48, 0.34), (0.62, 0.42), (0.72, 0.2)], [(0.62, -0.32), (0.74, -0.28), (0.82, -0.13)],
                       [(1.22, 0.3), (1.08, 0.0), (1.22, -0.3)]))


SPECIES.append(species0)

# 1: angelfish
top = curve([(0, 0.0), (0.1, 0.18), (0.4, 0.5), (0.62, 0.42), (0.85, 0.1), (1, 0.1)])
bottom = curve([(0, -0.03), (0.1, -0.14), (0.4, -0.44), (0.62, -0.36), (0.85, -0.1), (1, -0.1)])


def angel(t, v):
    color = mix((0.68, 0.7, 0.66), (0.5, 0.36, 0.12), smooth(0.45, 0.95, v))
    bars = max(math.exp(-((t - c) / w) ** 2) for c, w in ((0.11, 0.025), (0.42, 0.055), (0.74, 0.045), (0.95, 0.02)))
    return mix(color, (0.012, 0.01, 0.008), min(1, bars * 1.25))


def species1(top=top, bottom=bottom):
    fish((0, 0), top, bottom, angel,
         lambda u, v: mix((0.35, 0.36, 0.33), (0.03, 0.028, 0.02), math.exp(-((u - 0.4) * 5) ** 2)),
         standard_fins(top, bottom, [(0.58, 0.72), (0.98, 1.08), (0.84, 0.18)], [(0.7, -0.7), (1.04, -1.06), (0.86, -0.18)],
                       [(1.3, 0.36), (1.18, 0.0), (1.3, -0.36)]), eye_t=0.14, thick=0.16)


SPECIES.append(species1)

# 2: orange fantail
top = curve([(0, 0.02), (0.1, 0.22), (0.35, 0.4), (0.6, 0.32), (0.85, 0.11), (1, 0.1)])
bottom = curve([(0, -0.05), (0.1, -0.19), (0.35, -0.34), (0.6, -0.26), (0.85, -0.09), (1, -0.1)])


def gold(t, v):
    patch = noise.noise(Vector((t * 4.0, v * 2.5, 7.0)))
    color = mix((1.0, 0.2, 0.004), (0.85, 0.05, 0.002), smooth(0.1, 0.9, v))
    color = mix(color, (1.0, 0.55, 0.1), smooth(-0.1, -0.7, v))
    return mix(color, (0.92, 0.8, 0.66), smooth(0.18, 0.42, patch) * smooth(0.25, 0.5, t))


def species2(top=top, bottom=bottom):
    fish((0, 0), top, bottom, gold, lambda u, v: mix((0.95, 0.2, 0.01), (1.0, 0.72, 0.5), v),
         standard_fins(top, bottom, [(0.48, 0.62), (0.8, 0.68), (0.8, 0.24)], [(0.66, -0.48), (0.95, -0.5), (0.84, -0.14)],
                       [(1.5, 0.52), (1.22, -0.05), (1.46, -0.55)]))


SPECIES.append(species2)

# 3: turquoise discus
top = curve([(0, 0.0), (0.08, 0.24), (0.35, 0.58), (0.65, 0.5), (0.86, 0.12), (1, 0.12)])
bottom = curve([(0, -0.05), (0.08, -0.24), (0.35, -0.52), (0.65, -0.46), (0.86, -0.12), (1, -0.12)])


def discus(t, v):
    swirl = noise.noise(Vector((t * 5.0, v * 5.0, 1.0)))
    lines = abs(math.sin((v * 5.5 + swirl * 2.4 + t * 1.5) * math.pi))
    color = mix((0.55, 0.14, 0.015), (0.01, 0.46, 0.55), smooth(0.45, 0.85, lines))
    return mix(color, (0.02, 0.06, 0.09), 0.45 * math.exp(-((t - 0.45) * 22) ** 2))


def species3(top=top, bottom=bottom):
    fish((0, 0), top, bottom, discus, lambda u, v: mix((0.05, 0.3, 0.38), (0.6, 0.1, 0.02), v),
         standard_fins(top, bottom, [(0.52, 0.74), (0.86, 0.66), (0.86, 0.2)], [(0.66, -0.68), (0.9, -0.6), (0.87, -0.2)],
                       [(1.2, 0.24), (1.22, 0.0), (1.2, -0.24)]), eye_t=0.13, thick=0.15)


SPECIES.append(species3)


# 4: zebra danio
top = curve([(0, 0.0), (0.1, 0.09), (0.35, 0.17), (0.65, 0.13), (0.86, 0.065), (1, 0.07)])
bottom = curve([(0, -0.03), (0.1, -0.1), (0.35, -0.17), (0.65, -0.12), (0.86, -0.065), (1, -0.07)])


def danio(t, v):
    stripes = smooth(0.45, 0.75, abs(math.sin((v * 2.6 + 0.25) * math.pi))) * smooth(0.16, 0.26, t)
    color = mix((0.82, 0.66, 0.3), (0.015, 0.05, 0.22), stripes)
    return mix(color, (0.16, 0.14, 0.05), smooth(0.55, 0.95, v))


def species4(top=top, bottom=bottom):
    fish((0, 0), top, bottom, danio, lambda u, v: mix((0.5, 0.42, 0.2), (0.02, 0.06, 0.2), abs(math.sin(v * 9))),
         standard_fins(top, bottom, [(0.5, 0.26), (0.66, 0.3), (0.72, 0.14)], [(0.62, -0.26), (0.8, -0.24), (0.84, -0.1)],
                       [(1.22, 0.22), (1.1, 0.0), (1.22, -0.22)]), eye=0.042)


SPECIES.append(species4)

# 5: harlequin rasbora
top = curve([(0, 0.0), (0.09, 0.13), (0.33, 0.28), (0.6, 0.22), (0.86, 0.08), (1, 0.08)])
bottom = curve([(0, -0.04), (0.09, -0.13), (0.33, -0.25), (0.6, -0.18), (0.86, -0.075), (1, -0.08)])


def rasbora(t, v):
    color = mix((0.85, 0.38, 0.2), (0.35, 0.13, 0.05), smooth(0.3, 0.9, v))
    color = mix(color, (0.9, 0.75, 0.62), smooth(-0.35, -0.85, v))
    wedge = smooth(0.4, 0.46, t) * (1 - smooth(0.9, 0.97, t)) * (1 - smooth(0.0, 0.14, abs(v + 0.02) - 0.62 * (1 - (t - 0.42) / 0.55)))
    return mix(color, (0.012, 0.01, 0.025), wedge)


def species5(top=top, bottom=bottom):
    fish((0, 0), top, bottom, rasbora, lambda u, v: mix((0.8, 0.16, 0.05), (0.75, 0.6, 0.45), v),
         standard_fins(top, bottom, [(0.46, 0.46), (0.64, 0.46), (0.72, 0.2)], [(0.62, -0.38), (0.78, -0.34), (0.83, -0.12)],
                       [(1.24, 0.3), (1.08, 0.0), (1.24, -0.3)]), eye=0.058)


SPECIES.append(species5)

# 6: guppy
top = curve([(0, 0.02), (0.1, 0.1), (0.3, 0.17), (0.55, 0.13), (0.85, 0.075), (1, 0.085)])
bottom = curve([(0, -0.03), (0.1, -0.1), (0.3, -0.16), (0.55, -0.11), (0.85, -0.075), (1, -0.085)])


def guppy(t, v):
    spot = noise.noise(Vector((t * 5.5, v * 2.2, 3.0)))
    color = mix((0.34, 0.4, 0.34), (0.05, 0.3, 0.55), smooth(0.35, 0.8, t))
    return mix(color, (0.9, 0.25, 0.02), smooth(0.1, 0.4, spot) * smooth(0.25, 0.5, t))


def guppy_fin(u, v):
    spot = noise.noise(Vector((u * 7.0, v * 6.0, 9.0)))
    color = mix((0.04, 0.2, 0.75), (1.0, 0.22, 0.01), smooth(0.25, 0.75, v))
    return mix(color, (0.015, 0.01, 0.05), smooth(0.18, 0.45, spot) * smooth(0.3, 0.6, v))


def species6(top=top, bottom=bottom):
    fish((0, 0), top, bottom, guppy, guppy_fin,
         standard_fins(top, bottom, [(0.62, 0.36), (1.12, 0.4), (0.94, 0.12)], [(0.64, -0.2), (0.74, -0.2), (0.82, -0.1)],
                       [(1.46, 0.55), (1.54, 0.0), (1.46, -0.55)]), eye=0.046)


SPECIES.append(species6)

# 7: spotted corydoras
top = curve([(0, -0.08), (0.08, 0.08), (0.28, 0.3), (0.55, 0.2), (0.84, 0.08), (1, 0.09)])
bottom = curve([(0, -0.14), (0.08, -0.19), (0.3, -0.21), (0.6, -0.17), (0.85, -0.09), (1, -0.09)])


def cory(t, v):
    plate = abs(math.sin(t * 38)) * smooth(0.25, 0.4, t)
    spot = noise.noise(Vector((t * 17.0, v * 8.0, 1.0)))
    color = mix((0.55, 0.45, 0.3), (0.2, 0.18, 0.1), smooth(0.0, 0.8, v))
    color = mix(color, (0.9, 0.82, 0.68), smooth(-0.35, -0.8, v))
    color = mix(color, (0.025, 0.022, 0.015), smooth(0.12, 0.34, spot))
    return tuple(c * (0.85 + 0.25 * plate) for c in color)


def species7(top=top, bottom=bottom):
    fish((0, 0), top, bottom, cory, lambda u, v: mix((0.35, 0.3, 0.2), (0.12, 0.1, 0.07), abs(math.sin(v * 12))),
         standard_fins(top, bottom, [(0.42, 0.55), (0.56, 0.48), (0.68, 0.2)], [(0.66, -0.3), (0.8, -0.28), (0.84, -0.12)],
                       [(1.26, 0.28), (1.1, 0.0), (1.24, -0.24)]), eye_t=0.13, eye=0.056)


SPECIES.append(species7)


VIEWS, CELL = 7, 288
atlas = np.zeros((len(SPECIES) * CELL, VIEWS * CELL, 4), np.float32)
work = pathlib.Path(tempfile.mkdtemp(prefix="woss-fish-"))
for row, build in enumerate(SPECIES):
    for view in range(VIEWS):
        scene = lib.reset(seed=3)
        lib.sky(None, color=(0.35, 0.55, 0.65), strength=0.55)
        build()
        # the middle of the whole fish, tail included, turns on the middle of the cell
        turner = lib.link_object("turn", None)
        for obj in list(scene.collection.objects):
            if obj is not turner:
                obj.parent = turner
                obj.matrix_parent_inverse = Matrix.Translation((-0.25, 0, 0))
        turner.rotation_euler = (0, 0, math.radians(15 * view))
        lib.light("SUN", (-1, -3, 5), 3.2, (0.85, 0.97, 1.0), target=(0, 0, 0))
        lib.light("SUN", (4, -4, -1), 0.8, (0.4, 0.75, 1.0), target=(0, 0, 0))
        cam = lib.camera((0, -12, 0), (0, 0, 0))
        cam.data.type, cam.data.ortho_scale = "ORTHO", 2.7
        scene.render.engine = "CYCLES"
        lib._use_gpu(scene)
        scene.render.resolution_x = scene.render.resolution_y = CELL
        scene.cycles.samples = 64
        scene.render.film_transparent = True
        scene.view_settings.view_transform = "Standard"
        scene.render.image_settings.file_format = "PNG"
        scene.render.image_settings.color_mode = "RGBA"
        scene.render.filepath = str(work / f"{row}-{view}.png")
        bpy.ops.render.render(write_still=True)
        image = bpy.data.images.load(scene.render.filepath)
        pixels = np.empty(CELL * CELL * 4, np.float32)
        image.pixels.foreach_get(pixels)
        top_ = (len(SPECIES) - 1 - row) * CELL  # Blender images start at the bottom
        atlas[top_:top_ + CELL, view * CELL:(view + 1) * CELL] = pixels.reshape(CELL, CELL, 4)
out_image = bpy.data.images.new("atlas", VIEWS * CELL, len(SPECIES) * CELL, alpha=True)
out_image.pixels.foreach_set(atlas.ravel())
out_image.filepath_raw = str(lib.out_dir("aquarium") / "sprites.png")
out_image.file_format = "PNG"
out_image.save()
print("RENDERED fish")
