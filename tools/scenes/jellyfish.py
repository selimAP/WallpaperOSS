"""Night reef for the jellyfish wallpaper: a sandy gully between two coral walls, more reef fading
into the blue behind it. The jellyfish themselves are computed live by the shader.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib
from mathutils import Vector, noise

scene = lib.reset(seed=8)
lib.sky(None, color=(0.0015, 0.018, 0.05))


def floor(x, y):
    gully = max(0.0, abs(x - math.sin(y * 0.17) * 2.0) - 3.5)
    return (noise.noise(Vector((x * 0.16, y * 0.16, 2))) * 0.9 + noise.noise(Vector((x * 0.8, y * 0.8, 5))) * 0.16
            + gully * 0.34 + math.sin(y * 3.2 + noise.noise(Vector((x * 0.7, y * 0.3, 1))) * 4) * 0.025)


lib.grid(70, 80, 350, 400, lambda x, y: floor(x, y + 20), lib.pbr("coral_gravel", scale=0.3, tint=(0.42, 0.5, 0.52)),
         (0, 20, 0))


def living(name, color, rough=0.6, glow=0.0):
    """Coral skin: mottled, with fine bumps."""
    mat = lib.material(name, color, rough=rough, emission=color, strength=glow)
    tree = mat.node_tree
    bsdf = [n for n in tree.nodes if n.type == "BSDF_PRINCIPLED"][0]
    where, grain, spots, mix, bump = (tree.nodes.new(t) for t in (
        "ShaderNodeNewGeometry", "ShaderNodeTexNoise", "ShaderNodeTexVoronoi", "ShaderNodeMix", "ShaderNodeBump"))
    grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value = 5.0, 5.0
    spots.inputs["Scale"].default_value = 16.0
    mix.data_type = "RGBA"
    mix.inputs[6].default_value = (*(c * 0.3 for c in color), 1)
    mix.inputs[7].default_value = (*(min(1.0, c * 1.35) for c in color), 1)
    tree.links.new(where.outputs["Position"], grain.inputs["Vector"])
    tree.links.new(where.outputs["Position"], spots.inputs["Vector"])
    tree.links.new(grain.outputs["Fac"], mix.inputs[0])
    tree.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.6, 0.05
    tree.links.new(spots.outputs["Distance"], bump.inputs["Height"])
    tree.links.new(bump.outputs[0], bsdf.inputs["Normal"])
    return mat


corals = [living(f"coral{i}", c) for i, c in enumerate(
    ((0.5, 0.09, 0.07), (0.55, 0.24, 0.05), (0.32, 0.1, 0.34), (0.5, 0.42, 0.24), (0.1, 0.3, 0.16), (0.55, 0.16, 0.26)))]
tips = living("tips", (0.15, 0.75, 0.65), glow=0.5)


def tube_path(points, radius, mat, taper=0.35, sides=9):
    """One smooth tapering tube along a path."""
    verts = []
    for i, p in enumerate(points):
        ahead = points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]
        turn = ahead.to_track_quat("Z", "Y")
        r = radius * (1.0 - (1.0 - taper) * i / (len(points) - 1))
        for k in range(sides):
            a = k / sides * math.tau
            verts.append(p + turn @ Vector((math.cos(a) * r, math.sin(a) * r, 0)))
    faces = [(j * sides + i, j * sides + (i + 1) % sides, (j + 1) * sides + (i + 1) % sides, (j + 1) * sides + i)
             for j in range(len(points) - 1) for i in range(sides)]
    faces.append(tuple((len(points) - 1) * sides + i for i in range(sides)))
    lib.mesh("coral", verts, faces, mat, smooth=True)


def branching(base, size, mat, glow):
    """Staghorn coral: forking twigs reaching upwards."""
    def twig(start, direction, length, radius, depth):
        points = [start]
        d = direction.normalized()
        for _ in range(5):
            d = (d + Vector((random.uniform(-0.22, 0.22), random.uniform(-0.22, 0.22), 0.12))).normalized()
            points.append(points[-1] + d * length / 5)
        tube_path(points, radius, mat, 0.7)
        if depth == 0:
            lib.sphere(points[-1], radius * 0.72, tips if glow else mat, rings=6)
            return
        for _ in range(random.randint(2, 3)):
            side = Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(0.2, 1.1))).normalized()
            twig(points[random.randint(2, 5)], d * 0.4 + side, length * 0.72, radius * 0.66, depth - 1)

    for _ in range(random.randint(3, 5)):
        twig(base, Vector((random.uniform(-0.7, 0.7), random.uniform(-0.7, 0.7), 1)), size * 0.5, size * 0.055, 3)


def mound(base, size, mat):
    """Brain coral: a dome covered with winding ridges."""
    sides, rows, verts = 96, 40, []
    seed = random.uniform(0, 100)
    for j in range(rows + 1):
        b = j / rows * math.pi * 0.62
        for i in range(sides):
            a = i / sides * math.tau
            d = Vector((math.sin(b) * math.cos(a), math.sin(b) * math.sin(a), math.cos(b)))
            ridge = abs(noise.noise(d * 4.5 + Vector((seed, 0, 0))))
            r = size * (1 + noise.noise(d * 1.4 + Vector((0, seed, 0))) * 0.25 + min(ridge, 0.18) * 0.55)
            verts.append(base + Vector((d.x * r, d.y * r, d.z * r * 0.78)))
    faces = [(j * sides + i, (j + 1) * sides + i, (j + 1) * sides + (i + 1) % sides, j * sides + (i + 1) % sides)
             for j in range(rows) for i in range(sides)]
    lib.mesh("mound", verts, faces, mat, smooth=True)


def fan(base, size, mat):
    """Sea fan: a flat lattice of fine branches facing the viewer."""
    turn = random.uniform(-0.6, 0.6)
    across = Vector((math.cos(turn), math.sin(turn), 0))

    def vein(start, angle, length, radius, depth):
        points, a = [start], angle
        for _ in range(5):
            a += random.uniform(-0.18, 0.18)
            points.append(points[-1] + (across * math.sin(a) + Vector((0, 0, math.cos(a)))) * length / 5)
        tube_path(points, radius, mat, 0.6, sides=5)
        if depth:
            for i in (1, 2, 3, 4):
                vein(points[i], a + random.choice((-1, 1)) * random.uniform(0.35, 0.9), length * 0.58, radius * 0.6, depth - 1)
            vein(points[-1], a, length * 0.62, radius * 0.7, depth - 1)

    for angle in (-0.55, -0.15, 0.2, 0.6):
        vein(base, angle, size * 0.5, size * 0.022, 3)


def sponges(base, size, mat):
    for _ in range(random.randint(3, 8)):
        start = base + Vector((random.gauss(0, 0.3), random.gauss(0, 0.3), -0.1)) * size
        height = size * random.uniform(0.45, 1.2)
        lean = Vector((random.uniform(-0.3, 0.3), random.uniform(-0.3, 0.3), 1)).normalized()
        radius, sides, verts = size * random.uniform(0.09, 0.15), 18, []
        profile = ((0.0, 0.75), (0.3, 0.95), (0.65, 1.05), (0.9, 1.12), (1.0, 1.25), (1.0, 0.92), (0.86, 0.8), (0.6, 0.68))
        turn = lean.to_track_quat("Z", "Y")
        for t, r in profile:
            for k in range(sides):
                a = k / sides * math.tau
                wobble = 1 + 0.12 * noise.noise(Vector((math.cos(a) * 2, math.sin(a) * 2, t * 5 + start.x)))
                verts.append(start + turn @ Vector((math.cos(a) * radius * r * wobble, math.sin(a) * radius * r * wobble, t * height)))
        faces = [(j * sides + i, j * sides + (i + 1) % sides, (j + 1) * sides + (i + 1) % sides, (j + 1) * sides + i)
                 for j in range(len(profile) - 1) for i in range(sides)]
        lib.mesh("sponge", verts, faces, mat, smooth=True)


def garden(x, y, z, scale):
    kind = random.random()
    base = Vector((x, y, z))
    mat = random.choice(corals)
    if kind < 0.34:
        branching(base, scale * random.uniform(0.9, 1.5), mat, random.random() < 0.3)
    elif kind < 0.56:
        mound(base + Vector((0, 0, 0.05)), scale * random.uniform(0.3, 0.75), mat)
    elif kind < 0.76:
        fan(base, scale * random.uniform(1.0, 1.9), mat)
    else:
        sponges(base, scale * random.uniform(0.7, 1.2), mat)


rocks = ("rock_moss_set_01", "rock_moss_set_02")
# two reef walls at the sides, stacked rocks overgrown with coral
for side in (-1, 1):
    for y, reach, high in ((1.5, 6.4, 1.6), (5.5, 7.6, 3.1), (10.5, 8.6, 2.4), (16, 7.6, 3.8), (24, 9.5, 3.0), (33, 8.5, 5.0)):
        for _ in range(46):
            x = side * (reach + random.gauss(0, 1.3)) + math.sin(y * 0.17) * 2.0
            yy = y + random.gauss(0, 1.6)
            lift = max(0.0, 1 - abs(abs(x - math.sin(y * 0.17) * 2.0) - reach - 0.8) / 2.6) * high * random.random()
            z = floor(x, yy) + lift - 0.2
            scale = random.uniform(0.7, 1.7)
            lib.model(random.choice(rocks), (x, yy, z - 0.2), rotation_z=random.uniform(0, 6), scale=scale, only=random.randrange(6))
            if random.random() < 0.78:
                garden(x - side * random.uniform(0.0, 0.7), yy - random.uniform(0.0, 0.8), z + scale * 0.4, random.uniform(0.55, 1.1))
# loose stones and small growth in the gully
for _ in range(260):
    x, y = random.uniform(-9, 9), random.uniform(-2, 34)
    lib.model(random.choice(rocks), (x, y, floor(x, y) - 0.12), rotation_z=random.uniform(0, 6),
              scale=random.uniform(0.06, 0.4), only=random.randrange(6))
    if random.random() < 0.22 and (abs(x) > 2.6 or y > 14):
        garden(x, y, floor(x, y), random.uniform(0.25, 0.55))
for _ in range(500):
    x, y = random.uniform(-10, 10), random.uniform(0, 20)
    if abs(x) < 2.0 and y < 10:
        continue
    lib.model("grass_medium_01", (x, y, floor(x, y) - 0.04), rotation_z=random.uniform(0, 6),
              scale=random.uniform(0.7, 1.7), only=random.randrange(0, 12))
# pinnacles far back, only shapes in the blue
for x, y, high in ((-13, 46, 9), (6, 56, 13), (17, 44, 7), (-4, 68, 15), (14, 70, 11)):
    z = floor(x, y)
    for k in range(7):
        t = k / 7
        lib.model(random.choice(rocks), (x + random.gauss(0, 0.9), y + random.gauss(0, 0.9), z + t * high), ground=False,
                  rotation=(random.uniform(-0.5, 0.5), random.uniform(-0.5, 0.5), random.uniform(0, 6)),
                  scale=random.uniform(2.6, 3.6) * (1 - t * 0.72), only=random.randrange(6))
for x, y, power, color in ((-6, 5, 2600, (0.5, 0.85, 1.0)), (6.5, 11, 3600, (0.35, 0.75, 1.0)), (-4, 20, 4200, (0.3, 0.8, 0.95)),
                           (3, 34, 7000, (0.2, 0.55, 1.0))):
    lib.light("SPOT", (x * 0.4, y - 3, 17), power * 3.2, color, size=0.9, target=(x, y, 0), angle=0.65)
# faint coloured light from hidden growth
for x, y, z, color in ((-5.5, 6, 1.0, (0.1, 1.0, 0.7)), (6.5, 9, 1.4, (0.8, 0.2, 1.0)), (-7, 17, 2.0, (0.9, 0.35, 0.5))):
    lib.light("POINT", (x, y, z), 60, color, size=0.3).visible_camera = False
lib.light("AREA", (0, 6, 15), 900, (0.15, 0.45, 0.75), size=12, target=(0, 12, 0))
lib.haze((80, 90, 24), (0, 28, 9), 0.026, color=(0.12, 0.5, 0.78), anisotropy=0.55)
lib.camera((0.2, -8.5, 3.6), (0, 10, 3.5), lens=26, focus=15.0, aperture=1.8)
lib.render("jellyfish", samples=256, exposure=0.9, depth_range=(5.0, 45.0))
