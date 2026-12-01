"""A deep sea observatory: through a great riveted window one looks down a trench with rocks,
sponges, sea fans and the wreck of an old ship; the room has instruments, lamps and a chair.

scene.jpg    the room together with the sea behind the glass
aux.png      r: nearness, g: the room (everything inside), b: lamps and screens
sprites.png  sea animals seen from the side: shark, whale, ray in several moments of their stroke
"""
import math
import os
import pathlib
import random
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib
import streetkit as kit
import numpy as np
from mathutils import Matrix, Vector, noise

scene = lib.reset(seed=151)
FRAMES, CELL = 12, (512, 256)


# ------------------------------------------------------------ animals

def skin(name, back, belly, rough=0.42, spots=0.0):
    """Counter shading: dark above, pale below, with faint mottling."""
    mat = lib.material(name, back, rough=rough)
    tree = mat.node_tree
    bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    where, split, level, mix, grain, speck = (tree.nodes.new(t) for t in (
        "ShaderNodeTexCoord", "ShaderNodeSeparateXYZ", "ShaderNodeMapRange", "ShaderNodeMix", "ShaderNodeTexNoise", "ShaderNodeMapRange"))
    tree.links.new(where.outputs["Object"], split.inputs[0])
    level.interpolation_type = "SMOOTHSTEP"
    level.inputs["From Min"].default_value, level.inputs["From Max"].default_value = -0.16, 0.12
    tree.links.new(split.outputs["Z"], level.inputs["Value"])
    mix.data_type = "RGBA"
    tree.links.new(level.outputs[0], mix.inputs[0])
    mix.inputs[6].default_value, mix.inputs[7].default_value = (*belly, 1), (*back, 1)
    grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value = 7.0, 6.0
    tree.links.new(where.outputs["Object"], grain.inputs["Vector"])
    speck.inputs["From Min"].default_value, speck.inputs["From Max"].default_value = 0.35, 0.7
    speck.inputs["To Min"].default_value, speck.inputs["To Max"].default_value = 1.0 - spots, 1.0 + spots
    tree.links.new(grain.outputs["Fac"], speck.inputs["Value"])
    scale = tree.nodes.new("ShaderNodeVectorMath")
    scale.operation = "SCALE"
    tree.links.new(mix.outputs[2], scale.inputs[0])
    tree.links.new(speck.outputs[0], scale.inputs["Scale"])
    tree.links.new(scale.outputs[0], bsdf.inputs["Base Color"])
    return mat


def curve(points):
    def at(t):
        for i, ((a, va), (b, vb)) in enumerate(zip(points, points[1:])):
            if t <= b:
                pa = points[max(i - 1, 0)]
                nb = points[min(i + 2, len(points) - 1)]
                d = b - a
                s = (t - a) / d
                ma = (vb - pa[1]) / (b - pa[0]) * d
                mb = (nb[1] - va) / (nb[0] - a) * d
                s2, s3 = s * s, s * s * s
                return va * (2 * s3 - 3 * s2 + 1) + ma * (s3 - 2 * s2 + s) + vb * (-2 * s3 + 3 * s2) + mb * (s3 - s2)
        return points[-1][1]
    return at


def fin(root_a, root_b, tip, bend, mat, thick=0.012, name="fin"):
    """A curved, thin blade between two points on the body and a tip."""
    a, b, c = Vector(root_a), Vector(root_b), Vector(tip)
    n = 20
    verts, faces = [], []
    for j in range(n + 1):
        v = j / n
        lead = a.lerp(c, v) + Vector(bend) * math.sin(v * math.pi)
        trail = b.lerp(c, v) + Vector(bend) * math.sin(v * math.pi) * 0.25
        for i in range(9):
            u = i / 8
            p = lead.lerp(trail, u)
            side = (b - a).cross(c - a).normalized() * math.sin(u * math.pi) * thick * (1 - v * 0.8)
            verts.append(p + side)
        for i in range(8, -1, -1):
            u = i / 8
            p = lead.lerp(trail, u)
            side = (b - a).cross(c - a).normalized() * math.sin(u * math.pi) * thick * (1 - v * 0.8)
            verts.append(p - side)
    w = 18
    for j in range(n):
        for i in range(w):
            p, q = j * w + i, j * w + (i + 1) % w
            faces.append((p, q, q + w, p + w))
    return lib.mesh(name, verts, faces, mat, smooth=True)


def body(length, top, bottom, width, mat, wave):
    """Lofted body, head towards -x. wave(t) is the sideways or upward bend at position t."""
    nt, na = 90, 44
    verts, faces = [], []
    for j in range(nt + 1):
        t = j / nt
        zt, zb, w = top(t), bottom(t), width(t)
        dy, dz = wave(t)
        for i in range(na):
            a = i / na * math.tau
            verts.append(((t - 0.5) * length, math.sin(a) * w + dy, (zt + zb) / 2 + math.cos(a) * (zt - zb) / 2 + dz))
    for j in range(nt):
        for i in range(na):
            a, b = j * na + i, j * na + (i + 1) % na
            faces.append((a, b, b + na, a + na))
    faces.append(tuple(range(na)))
    return lib.mesh("body", verts, faces, mat, smooth=True)


def shark(phase):
    mat = skin("shark skin", (0.07, 0.095, 0.11), (0.55, 0.57, 0.55), 0.38, 0.15)
    wave = lambda t: (math.sin(phase - t * 4.2) * 0.2 * max(0.0, t - 0.25) ** 1.4, 0.0)
    length = 3.4
    top = curve([(0, 0.0), (0.08, 0.14), (0.25, 0.28), (0.42, 0.31), (0.62, 0.2), (0.85, 0.07), (1, 0.04)])
    bottom = curve([(0, -0.03), (0.08, -0.13), (0.25, -0.23), (0.42, -0.24), (0.62, -0.15), (0.85, -0.055), (1, -0.035)])
    width = curve([(0, 0.015), (0.08, 0.14), (0.25, 0.24), (0.45, 0.22), (0.65, 0.12), (0.86, 0.04), (1, 0.02)])
    body(length, top, bottom, width, mat, wave)
    at = lambda t, z, y=0.0: ((t - 0.5) * length + 0, y + wave(t)[0], z)
    fin(at(0.36, top(0.36) - 0.03), at(0.52, top(0.52) - 0.04), at(0.55, 0.68), (-0.12, 0, 0.05), mat)
    fin(at(0.74, top(0.74) - 0.02), at(0.8, top(0.8) - 0.02), at(0.82, 0.23), (-0.03, 0, 0), mat, 0.006)
    for side in (-1, 1):
        fin(at(0.27, -0.13, side * 0.19), at(0.42, -0.15, side * 0.18), at(0.5, -0.46, side * 0.62), (-0.1, 0, -0.04), mat)
        fin(at(0.68, -0.1, side * 0.08), at(0.74, -0.08, side * 0.06), at(0.77, -0.25, side * 0.2), (-0.02, 0, 0), mat, 0.006)
    tail = wave(1.0)[0]
    x = 0.5 * length
    fin((x - 0.22, tail * 0.9, 0.02), (x - 0.03, tail, -0.02), (x + 0.5, tail + math.cos(phase - 4.4) * 0.1, 0.66), (-0.07, 0, 0.06), mat)
    fin((x - 0.18, tail * 0.9, -0.02), (x - 0.02, tail, 0.0), (x + 0.2, tail + math.cos(phase - 4.4) * 0.05, -0.36), (-0.02, 0, 0), mat, 0.008)
    dark = lib.material("eye", (0.003, 0.003, 0.004), rough=0.05)
    gill = lib.material("gill", (0.02, 0.025, 0.03), rough=0.6)
    for side in (-1, 1):
        lib.sphere(((0.085 - 0.5) * length, side * (width(0.085) + 0.002), 0.045), 0.022, dark, rings=8)
        for k in range(5):
            t = 0.19 + k * 0.016
            lib.tube(((t - 0.5) * length, side * (width(t) + 0.001), 0.1), ((t - 0.48) * length, side * (width(t + 0.02) + 0.002), -0.08), 0.0035, gill, sides=4)
        for k in range(14):  # the line of the mouth
            a, b = 0.03 + k * 0.007, 0.037 + k * 0.007
            lib.tube(((a - 0.5) * length, side * width(a) * 0.9, bottom(a) * 0.45), ((b - 0.5) * length, side * width(b) * 0.9, bottom(b) * 0.45), 0.004, gill, sides=4)


def whale(phase):
    """A humpback: knobbly head, pleated pale throat, very long flippers, slow up and down beat."""
    mat = skin("whale skin", (0.028, 0.042, 0.055), (0.48, 0.5, 0.5), 0.5, 0.35)
    wave = lambda t: (0.0, math.sin(phase - t * 2.6) * 0.16 * max(0.0, t - 0.35) ** 1.3)
    length = 3.7
    top = curve([(0, 0.0), (0.08, 0.15), (0.25, 0.32), (0.45, 0.34), (0.65, 0.2), (0.85, 0.075), (1, 0.03)])
    bottom = curve([(0, -0.06), (0.08, -0.24), (0.25, -0.38), (0.45, -0.32), (0.65, -0.16), (0.85, -0.055), (1, -0.03)])
    width = curve([(0, 0.03), (0.08, 0.2), (0.25, 0.31), (0.45, 0.28), (0.65, 0.15), (0.85, 0.05), (1, 0.03)])
    body(length, top, bottom, width, mat, wave)
    pleat = lib.material("pleat", (0.12, 0.14, 0.15), rough=0.6)
    at = lambda t, z, y=0.0: ((t - 0.5) * length, y, z + wave(t)[1])
    for side in (-1, 1):
        for k in range(7):
            f = 0.5 + k * 0.07
            previous = None
            for i in range(26):
                t = 0.03 + i * 0.017
                zt, zb = top(t), bottom(t)
                a = math.pi * (1 - 0.36 + k * 0.05)
                p = at(t, (zt + zb) / 2 + math.cos(a) * (zt - zb) / 2 * 1.004, side * math.sin(a) * width(t) * 1.004)
                if previous:
                    lib.tube(previous, p, 0.0035, pleat, sides=4)
                previous = p
        flap = math.sin(phase - 0.8) * 0.18
        flipper = skin(f"flipper{side}", (0.3, 0.33, 0.36), (0.62, 0.64, 0.63), 0.45, 0.4)
        fin(at(0.27, -0.22, side * 0.24), at(0.36, -0.24, side * 0.24), at(0.66, -0.7 + flap, side * 0.85), (-0.1, 0, -0.05), flipper, 0.018)
        for k in range(16):
            t = random.uniform(0.02, 0.2)
            lib.sphere(at(t, top(t) * random.uniform(0.55, 0.95), side * width(t) * random.uniform(0.3, 0.9)), random.uniform(0.012, 0.022), mat, rings=5)
        lib.sphere(at(0.19, -0.09, side * (width(0.19) + 0.002)), 0.022, lib.material("eye", (0.003, 0.003, 0.004), rough=0.05), rings=8)
    fin(at(0.66, top(0.66) - 0.02), at(0.74, top(0.74) - 0.02), at(0.77, 0.26), (-0.03, 0, 0), mat, 0.012)
    z = wave(1.0)[1]
    lift = math.cos(phase - 2.8) * 0.12
    for side in (-1, 1):
        fin((0.5 * length - 0.2, 0, z), (0.5 * length - 0.01, 0, z), (0.5 * length + 0.36, side * 0.66, z + lift), (-0.06, side * 0.02, 0), mat, 0.014)


def ray(phase):
    mat = skin("ray skin", (0.04, 0.055, 0.07), (0.6, 0.62, 0.6), 0.4, 0.45)
    na, ns = 40, 36
    verts, faces = [], []
    for face_ in (1, -1):
        for j in range(ns + 1):
            s = j / ns * 2 - 1
            span = abs(s)
            lead = -0.75 + span ** 1.35 * 0.95
            trail = lead + 0.015 + 1.36 * max(0.0, 1 - span ** 1.3)  # pointed wing tips
            for i in range(na + 1):
                u = i / na
                x = lead + (trail - lead) * u
                thick = 0.17 * (1 - span) ** 1.6 * math.sin(math.pi * min(1.0, u * 0.92 + 0.04)) ** 0.7
                flap = math.sin(phase - u * 0.8 - span * 0.9) * 0.46 * span ** 1.6
                verts.append((x, s * 1.55, flap + face_ * thick * (1.0 if face_ > 0 else 0.55) + 0.001 * face_))
    w = na + 1
    for k in range(2):
        base = k * (ns + 1) * w
        for j in range(ns):
            for i in range(na):
                p = base + j * w + i
                faces.append((p, p + 1, p + w + 1, p + w) if k == 0 else (p, p + w, p + w + 1, p + 1))
    lib.mesh("wings", verts, faces, mat, smooth=True)
    lib.tube((0.55, 0, 0.02), (2.0, 0, -0.04 + math.sin(phase - 2.0) * 0.06), 0.035, mat, 0.003, sides=10)
    for side in (-1, 1):
        lib.tube((-0.7, side * 0.16, 0.02), (-0.98, side * 0.2, -0.05), 0.045, mat, 0.012, sides=10)
        lib.sphere((-0.63, side * 0.26, 0.07), 0.025, lib.material("eye", (0.003, 0.003, 0.004), rough=0.05), rings=8)


def sprites(target):
    width, height = CELL
    atlas = np.zeros((3 * height, FRAMES * width, 4), np.float32)
    work = pathlib.Path(tempfile.mkdtemp(prefix="woss-sea-"))
    for row, (build, scale, view) in enumerate(((shark, 4.3, (0, -12, 0.9)), (whale, 4.5, (0, -12, -0.3)), (ray, 4.5, (0, -12, 2.7)))):
        for f in range(FRAMES):
            sc = lib.reset(seed=5 + row)
            lib.sky(None, color=(0.015, 0.13, 0.22), strength=0.8)
            build(f / FRAMES * math.tau)
            sun = lib.light("SUN", (-2, -3, 9), 3.6, (0.6, 0.86, 1.0), target=(0, 0, 0))
            sun.data.angle = math.radians(8)
            lib.light("SUN", (3, -6, -3), 0.5, (0.2, 0.5, 0.8), target=(0, 0, 0))
            cam = lib.camera(view, (0.1, 0, 0.0 if row != 1 else -0.08), lens=50)
            cam.data.type, cam.data.ortho_scale = "ORTHO", scale
            sc.render.engine = "CYCLES"
            lib._use_gpu(sc)
            sc.render.film_transparent = True
            sc.render.resolution_x, sc.render.resolution_y = CELL
            sc.cycles.samples = 64
            sc.cycles.use_denoising = True
            sc.view_settings.view_transform = "Standard"
            sc.render.image_settings.file_format = "PNG"
            sc.render.image_settings.color_mode = "RGBA"
            sc.render.filepath = str(work / f"{row}-{f}.png")
            bpy.ops.render.render(write_still=True)
            image = bpy.data.images.load(sc.render.filepath)
            pixels = np.empty(width * height * 4, np.float32)
            image.pixels.foreach_get(pixels)
            top_ = (2 - row) * height  # Blender counts rows from the bottom
            atlas[top_:top_ + height, f * width:(f + 1) * width] = pixels.reshape(height, width, 4)
    # two rows of six per animal keep the picture small enough for every graphics chip
    cols = 6
    packed = np.zeros((6 * height, cols * width, 4), np.float32)
    for row in range(3):
        for f in range(FRAMES):
            src = atlas[(2 - row) * height:(3 - row) * height, f * width:(f + 1) * width]
            r, c = row * 2 + f // cols, f % cols
            packed[(5 - r) * height:(6 - r) * height, c * width:(c + 1) * width] = src
    out = bpy.data.images.new("sea", cols * width, 6 * height, alpha=True)
    out.pixels.foreach_set(packed.ravel())
    out.filepath_raw = str(target / "sprites.png")
    out.file_format = "PNG"
    out.save()
    print("RENDERED animals")


# ------------------------------------------------------------ the sea outside and the room

def observatory():
    scene = kit.start(152, sky_color=(0.0006, 0.006, 0.014))
    M = kit.M

    def floor(x, y):
        trench = -4.2 * math.exp(-((x - 2.5 - math.sin(y * 0.09) * 4) / 6.5) ** 2) * min(1.0, y / 14)
        walls = max(0.0, abs(x) - 9) * 0.55
        return (noise.noise(Vector((x * 0.09, y * 0.09, 2))) * 2.4 + noise.noise(Vector((x * 0.45, y * 0.45, 5))) * 0.55
                + noise.noise(Vector((x * 1.8, y * 1.8, 1))) * 0.1 + trench + walls - 2.6)

    sand = lib.pbr("coral_gravel", scale=0.28, tint=(0.35, 0.44, 0.46), relief=0.06)
    nx, ny = 360, 420
    verts = []
    for j in range(ny + 1):
        y = 4 + 90 * (j / ny) ** 1.5
        for i in range(nx + 1):
            x = (i / nx - 0.5) * (50 + y * 1.1)
            verts.append((x, y, floor(x, y)))
    w = nx + 1
    lib.mesh("seabed", verts, [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for j in range(ny) for i in range(nx)], sand, smooth=True)
    rocks = ("rock_moss_set_01", "rock_moss_set_02")
    for _ in range(520):
        y = 5 + random.random() ** 1.3 * 55
        x = random.choice((-1, 1)) * abs(random.gauss(7, 6))
        lib.model(random.choice(rocks), (x, y, floor(x, y) - 0.25), rotation_z=random.uniform(0, 6),
                  scale=random.uniform(0.3, 1.9) * (1 + max(0, abs(x) - 8) * 0.12), only=random.randrange(6))
    for x, y, s, r in ((-14, 17, 1.0, 0.4), (15, 22, 1.25, 2.2), (-10, 38, 1.5, 1.3), (13, 44, 1.7, 4.0), (-22, 55, 2.4, 2.0), (20, 62, 2.6, 5.0)):
        lib.model("coast_rocks_03", (x, y, floor(x, y) - 1.4), rotation_z=r, scale=s * 0.42)

    # life on the floor: sea fans, tube sponges and glowing stalks
    def growth(name, colour, glow=0.0):
        return lib.material(name, colour, rough=0.65, emission=colour, strength=glow)

    corals = [growth(f"coral{i}", c) for i, c in enumerate(((0.45, 0.07, 0.06), (0.5, 0.22, 0.05), (0.25, 0.08, 0.3), (0.4, 0.34, 0.2), (0.08, 0.25, 0.14)))]
    lights = [growth("glow cyan", (0.05, 0.85, 0.75), 6), growth("glow violet", (0.55, 0.15, 1.0), 6), growth("glow orange", (1.0, 0.35, 0.05), 5)]

    def tube_path(points, radius, mat, taper=0.4, sides=7):
        vs = []
        for i, p in enumerate(points):
            ahead = points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]
            turn = ahead.to_track_quat("Z", "Y")
            r = radius * (1.0 - (1.0 - taper) * i / (len(points) - 1))
            for k in range(sides):
                a = k / sides * math.tau
                vs.append(p + turn @ Vector((math.cos(a) * r, math.sin(a) * r, 0)))
        fs = [(j * sides + i, j * sides + (i + 1) % sides, (j + 1) * sides + (i + 1) % sides, (j + 1) * sides + i)
              for j in range(len(points) - 1) for i in range(sides)]
        lib.mesh("growth", vs, fs, mat, smooth=True)

    def fan(base, size, mat):
        def vein(start, angle, length, radius, depth):
            points, a = [start], angle
            for _ in range(5):
                a += random.uniform(-0.18, 0.18)
                points.append(points[-1] + Vector((math.sin(a), random.uniform(-0.03, 0.03), math.cos(a))) * length / 5)
            tube_path(points, radius, mat, 0.6, 5)
            if depth:
                for i in (1, 2, 3, 4):
                    vein(points[i], a + random.choice((-1, 1)) * random.uniform(0.35, 0.9), length * 0.56, radius * 0.6, depth - 1)
        for angle in (-0.6, -0.18, 0.22, 0.62):
            vein(base, angle, size * 0.5, size * 0.022, 3)

    def sponges(base, size, mat):
        for _ in range(random.randint(3, 8)):
            start = base + Vector((random.gauss(0, 0.3), random.gauss(0, 0.3), -0.1)) * size
            high = size * random.uniform(0.45, 1.3)
            lean = Vector((random.uniform(-0.3, 0.3), random.uniform(-0.3, 0.3), 1)).normalized()
            pts = [start + lean * high * t + Vector((math.sin(t * 3) * 0.05, 0, 0)) * size for t in (0, 0.25, 0.5, 0.75, 1.0)]
            tube_path(pts, size * random.uniform(0.08, 0.14), mat, 1.25, 14)

    def stalk(base, size):
        mat = random.choice(lights)
        for _ in range(random.randint(3, 9)):
            p = [base + Vector((random.gauss(0, 0.2), random.gauss(0, 0.2), 0)) * size]
            d = Vector((random.uniform(-0.3, 0.3), random.uniform(-0.3, 0.3), 1)).normalized()
            for _ in range(5):
                d = (d + Vector((random.uniform(-0.25, 0.25), random.uniform(-0.25, 0.25), 0.1))).normalized()
                p.append(p[-1] + d * size * 0.16)
            tube_path(p, size * 0.012, corals[4], 0.6, 5)
            lib.sphere(p[-1], size * 0.028, mat, mask=(0, 1), rings=7)

    for _ in range(170):
        y = 5 + random.random() ** 1.2 * 36
        x = random.choice((-1, 1)) * abs(random.gauss(7, 5))
        base = Vector((x, y, floor(x, y) + 0.1))
        kind = random.random()
        if kind < 0.35:
            fan(base, random.uniform(0.8, 2.2), random.choice(corals))
        elif kind < 0.7:
            sponges(base, random.uniform(0.6, 1.5), random.choice(corals))
        elif kind < 0.82 and y < 28:
            stalk(base, random.uniform(0.7, 1.4))
        else:
            lib.model("grass_medium_01", base, rotation_z=random.uniform(0, 6), scale=random.uniform(1.5, 3.5), only=random.randrange(12))
    # the wreck, half sunk and tilted in the trench
    wreck_at = (3.2, 22.0, floor(3.2, 22.0) + 0.2)
    lib.model("dutch_ship_medium", wreck_at, scale=1.0, height=10.0, rotation=(math.radians(9), math.radians(-17), math.radians(58)))
    for x, y, power in ((0.5, 20, 9000), (7.5, 23, 5000)):
        lib.light("SPOT", (x - 5, y - 9, 12), power, (0.55, 0.85, 1.0), size=0.4, target=(x, y, wreck_at[2] + 3), angle=0.55)
    for x, y, z, colour, power in ((1.5, 18, 1.5, (0.3, 0.9, 1.0), 600), (-8, 14, 0.5, (0.05, 0.9, 0.8), 120), (9, 13, 1.0, (0.6, 0.2, 1.0), 130),
                                   (-6, 28, 0.0, (0.9, 0.4, 0.2), 90)):
        lib.light("POINT", (x, y, z), power, colour, size=0.5).visible_camera = False
    # shafts of light from far above and the station's own lamps on the ground
    for x, y, power in ((-9, 18, 18000), (3, 28, 30000), (12, 34, 22000), (-4, 50, 40000)):
        lib.light("SPOT", (x * 0.6 - 4, y - 5, 30), power, (0.2, 0.62, 0.95), size=1.4, target=(x, y, -3), angle=0.38)
    for x in (-7.5, 7.5):
        lib.light("SPOT", (x * 0.7, 2.5, 3.8), 7000, (0.75, 0.9, 1.0), size=0.25, target=(x * 0.9, 13, -3), angle=0.8)
    lib.light("AREA", (0, 30, 24), 11000, (0.14, 0.45, 0.75), size=30, target=(0, 28, 0))
    lib.haze((90, 90, 34), (0, 50, 10), 0.0125, color=(0.1, 0.46, 0.74), anisotropy=0.5)

    # ---- the room: a great window of three panes with rounded corners
    hull = lib.pbr("metal_plate", scale=0.8, tint=(0.14, 0.17, 0.19), rough_scale=0.8, relief=0.008)
    brass = lib.material("old brass", (0.5, 0.33, 0.12), rough=0.34, metal=1.0)
    steel = lib.material("dark steel", (0.07, 0.08, 0.09), rough=0.3, metal=0.9)
    rubber = lib.material("seal", (0.006, 0.006, 0.007), rough=0.7)
    inside = []

    def mine(obj):
        inside.append(obj)
        return obj

    before = set(scene.collection.objects)
    WIDE, LOW, HIGH, R = 3.55, 0.62, 3.05, 0.75

    def outline(t, grow=0.0):
        """Point on the rounded rectangle, t in 0..1 anticlockwise."""
        a, b, r = WIDE + grow, (HIGH - LOW) / 2 + grow, R + grow
        straight_x, straight_z = 2 * (a - r), 2 * (b - r)
        length = 2 * (straight_x + straight_z) + math.tau * r
        s = t * length
        cz = (HIGH + LOW) / 2
        for kind, size in (("bottom", straight_x), ("c0", math.pi / 2 * r), ("right", straight_z), ("c1", math.pi / 2 * r),
                           ("top", straight_x), ("c2", math.pi / 2 * r), ("left", straight_z), ("c3", math.pi / 2 * r)):
            if s <= size:
                u = s / size if size else 0
                if kind == "bottom":
                    return Vector((-a + r + s, 0, cz - b))
                if kind == "right":
                    return Vector((a, 0, cz - b + r + s))
                if kind == "top":
                    return Vector((a - r - s, 0, cz + b))
                if kind == "left":
                    return Vector((-a, 0, cz + b - r - s))
                centre = {"c0": (a - r, -b + r, -0.5), "c1": (a - r, b - r, 0.0), "c2": (-a + r, b - r, 0.5), "c3": (-a + r, -b + r, 1.0)}[kind]
                angle = (centre[2] + u * 0.5) * math.pi
                return Vector((centre[0] + math.cos(angle) * r, 0, cz + centre[1] + math.sin(angle) * r))
            s -= size
        return Vector((-a + r, 0, cz - b))

    n = 260
    for grow0, grow1, y0, y1, mat in ((0.0, 0.16, -0.16, -0.02, steel), (0.16, 0.34, -0.1, -0.1, brass), (0.34, 3.6, -0.04, -0.04, hull), (-0.04, 0.0, -0.02, 0.06, rubber)):
        verts, faces = [], []
        for i in range(n):
            a, b = outline(i / n, grow0), outline(i / n, grow1)
            verts += [(a.x, y0, a.z), (b.x, y1, b.z)]
        for i in range(n):
            j = (i + 1) % n
            faces.append((2 * i, 2 * j, 2 * j + 1, 2 * i + 1))
        lib.mesh("window ring", verts, faces, mat, smooth=False)
    for grow, y, size, count in ((0.08, -0.17, 0.03, 90), (0.26, -0.115, 0.022, 130), (0.46, -0.06, 0.028, 80)):
        for i in range(count):
            p = outline((i + 0.5) / count, grow)
            lib.sphere((p.x, y, p.z), size, brass if grow > 0.1 else steel, scale=(1, 0.55, 1), rings=7)
    for x in (-1.32, 1.32):  # mullions
        lib.box((0.13, 0.14, HIGH - LOW + 0.04), (x, -0.07, (HIGH + LOW) / 2), steel, bevel=0.03)
        for k in range(14):
            lib.sphere((x, -0.15, LOW + 0.12 + k * 0.17), 0.019, brass, scale=(1, 0.5, 1), rings=6)
    # floor, side walls, pipes, cables
    lib.box((11, 5, 0.12), (0, -2.6, -0.2), lib.pbr("metal_plate", scale=1.4, tint=(0.11, 0.12, 0.13), rough_scale=0.5, relief=0.01))
    for side in (-1, 1):
        lib.box((0.2, 5, 4.2), (side * 4.75, -2.5, 1.8), hull)
        for z, r, mat in ((3.4, 0.09, steel), (3.15, 0.05, brass), (0.18, 0.12, steel)):
            lib.tube((side * 4.55, -5, z), (side * 4.55, -0.15, z), r, mat, sides=20)
            for y in (-4.0, -2.6, -1.2):
                lib.tube((side * 4.55, y - 0.06, z), (side * 4.55, y + 0.06, z), r * 1.35, brass, sides=20)
        for k in range(3):
            lib.tube((side * (4.1 - k * 0.16), -0.2, -0.1), (side * (4.1 - k * 0.16), -0.2, 3.9), 0.035 + k * 0.008, steel, sides=14)
        for z in (1.35, 2.35):  # gauges
            cx = side * 4.12
            lib.tube((cx, -0.22, z), (cx, -0.3, z), 0.17, brass, sides=40)
            lib.tube((cx, -0.3, z), (cx, -0.31, z), 0.14, lib.material("dial", (0.55, 0.5, 0.36), rough=0.35, emission=(0.5, 0.4, 0.2), strength=0.25), sides=40)
            for i in range(11):
                a = -2.2 + i * 0.44
                lib.box((0.008, 0.004, 0.028), (cx + math.sin(a) * 0.11, -0.316, z + math.cos(a) * 0.11), rubber, rotation=(0, a, 0))
            a = random.uniform(-1.2, 1.2)
            lib.box((0.01, 0.004, 0.11), (cx + math.sin(a) * 0.045, -0.32, z + math.cos(a) * 0.045), rubber, rotation=(0, a, 0))
    # console desk below the window with screens, keys and lamps
    lib.box((6.4, 0.75, 0.09), (0, -0.55, 0.4), steel, rotation=(math.radians(9), 0, 0), bevel=0.025)
    lib.box((6.2, 0.5, 0.5), (0, -0.4, 0.12), hull, bevel=0.04)
    screen_mats = [lib.material(f"screen{i}", c, emission=c, strength=0.9) for i, c in enumerate(((0.01, 0.2, 0.16), (0.02, 0.12, 0.28), (0.25, 0.13, 0.01)))]
    for k, x in enumerate((-2.35, -1.45, 1.55, 2.45)):
        lib.box((0.7, 0.05, 0.4), (x, -0.34, 0.69), steel, rotation=(math.radians(-14), 0, 0), bevel=0.02)
        lib.box((0.62, 0.012, 0.33), (x, -0.372, 0.688), screen_mats[k % 3], rotation=(math.radians(-14), 0, 0), mask=(0, 1))
        trace = lib.material(f"trace{k}", (0.4, 1.0, 0.8), emission=(0.3, 1.0, 0.75), strength=4)
        previous = None
        for i in range(30):
            px = x - 0.28 + i * 0.019
            pz = 0.69 + math.sin(i * 0.8 + k * 2) * 0.05 * noise.noise(Vector((i * 0.3, k, 0))) * 2 + (0.05 if k % 2 else -0.03)
            p = (px, -0.385 - (pz - 0.69) * -0.25, pz)
            if previous:
                lib.tube(previous, p, 0.0035, trace, sides=4)
            previous = p
    for i in range(150):
        x = random.uniform(-3.0, 3.0)
        if abs(x) < 0.75 or random.random() < 0.55:
            c = random.choice(((0.9, 0.25, 0.04), (0.05, 0.8, 0.3), (0.1, 0.45, 1.0), (0.6, 0.55, 0.4)))
            row = random.randrange(4)
            y, z = -0.82 + row * 0.12, 0.405 + row * 0.019
            if random.random() < 0.3:
                lib.sphere((x, y, z + 0.03), 0.015, lib.material(f"key{i}", c, emission=c, strength=5), mask=(0, 1), rings=6)
            else:
                lib.tube((x, y, z), (x, y, z + 0.035), 0.017, random.choice((brass, rubber, steel)), sides=12)
    # a chair, a mug, a chart and a desk lamp
    lib.model("desk_lamp_arm_01", (-3.05, -0.72, 0.45), rotation_z=math.radians(30), height=0.62)
    kit.lamp((-2.8, -0.82, 0.88), 12, (1.0, 0.62, 0.3), seen=False)
    lib.model("brass_goblets", (0.85, -0.78, 0.45), height=0.14, only=0)
    lib.model("vintage_binocular", (-0.7, -0.76, 0.45), rotation_z=0.5, height=0.09)
    lib.model("seadogs_compass", (0.3, -0.8, 0.45), height=0.04)
    lib.box((0.62, 0.42, 0.004), (-0.15, -0.72, 0.452), lib.material("chart", (0.5, 0.4, 0.22), rough=0.8), rotation=(math.radians(9), 0, 0.12))
    lib.model("ArmChair_01", (3.45, -1.75, -0.14), rotation_z=math.radians(-146), height=1.12)
    for x in (-2.9, 0.0, 2.9):
        lib.tube((x, -0.75, 3.72), (x, -0.75, 3.55), 0.14, steel, 0.2, sides=28)
        lib.sphere((x, -0.75, 3.54), 0.07, kit.glow("ceiling lamp", (1.0, 0.7, 0.4), 9), scale=(1.6, 1.6, 0.4), mask=(0, 1), rings=8)
    lib.box((11, 0.9, 0.6), (0, -0.55, 4.15), hull, bevel=0.1)
    for obj in set(scene.collection.objects) - before:
        if obj.type == "MESH":
            obj["mask_g"] = 1.0
    for x, y, z, p, c in ((-3.8, -2.5, 3.0, 85, (1.0, 0.62, 0.32)), (3.8, -2.3, 2.8, 65, (1.0, 0.55, 0.26)), (0, -0.9, 3.35, 40, (1.0, 0.72, 0.45)),
                          (-3.4, -1.0, 1.5, 14, (1.0, 0.6, 0.3)), (3.4, -1.0, 1.5, 14, (1.0, 0.6, 0.3))):
        obj = lib.light("POINT", (x, y, z), p, c, size=0.25)
        obj.visible_camera = obj.visible_glossy = obj.visible_transmission = False
    spill = lib.light("AREA", (0, 0.25, 2.0), 55, (0.18, 0.62, 0.95), size=5.0, target=(0, -3, 0.6))
    spill.visible_camera = spill.visible_glossy = False
    cam = lib.camera((0.1, -4.55, 1.78), (0.0, 0.0, 1.72), lens=22, focus=12.0, aperture=4.0)
    cam.data.clip_end = 2000.0
    lib.render("ocean-observatory", samples=384, exposure=1.25, depth_range=(3.0, 60.0))
    lib.bloom("ocean-observatory", amount=0.45, threshold=0.75, radius=14)


target = lib.out_dir("ocean-observatory")
if lib.DRAFT:
    target = pathlib.Path(os.environ.get("TMPDIR", "/tmp")) / "scene-drafts" / "ocean-observatory"
    target.mkdir(parents=True, exist_ok=True)
if "--scene-only" not in sys.argv:
    sprites(target)
if "--sprites-only" not in sys.argv:
    observatory()
