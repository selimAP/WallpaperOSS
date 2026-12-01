"""The view from a space station: maps of the Earth made from noise, and the station itself.

  Blender -b --factory-startup --python tools/scenes/orbit.py [-- maps|station] [--draft]

scene.jpg    ground colours, repeating without a seam in both directions
aux.png      r: clouds, g: open sea (for the sun's glint), b: lights of towns; repeating as well
sprites.png  solar arrays, truss and a module in front of black space, with transparency
"""
import math
import os
import pathlib
import random
import struct
import subprocess
import sys
import tempfile
import zlib

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib
import numpy as np
from mathutils import Vector

SIZE = 2048
OUT = lib.out_dir("orbital-view")
rng = np.random.default_rng(31)


def write_png(path, pixels):
    data = np.clip(pixels * 255 + 0.5, 0, 255).astype(np.uint8)
    height, width, _ = data.shape
    rows = b"".join(b"\x00" + data[y].tobytes() for y in range(height))

    def chunk(kind, body):
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body))

    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
                     + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))


# ---------------------------------------------------------------- repeating noise

def field(beta, low=1.0, stretch=(1.0, 1.0)):
    """Fractal noise which repeats exactly: random waves, weaker the finer they are."""
    kx = np.fft.rfftfreq(SIZE, 1.0 / SIZE)[None, :] * stretch[0]
    ky = np.fft.fftfreq(SIZE, 1.0 / SIZE)[:, None] * stretch[1]
    k = np.sqrt(kx * kx + ky * ky)
    amplitude = np.where(k >= low, np.maximum(k, 1.0) ** -beta, 0.0)
    spectrum = amplitude * (rng.standard_normal(k.shape) + 1j * rng.standard_normal(k.shape))
    values = np.fft.irfft2(spectrum, s=(SIZE, SIZE))
    return ((values - values.mean()) / values.std()).astype(np.float32)


def sample(values, x, y):
    x0, y0 = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
    fx, fy = (x - x0).astype(np.float32), (y - y0).astype(np.float32)
    x0 %= SIZE
    y0 %= SIZE
    x1, y1 = (x0 + 1) % SIZE, (y0 + 1) % SIZE
    top = values[y0, x0] * (1 - fx) + values[y0, x1] * fx
    bottom = values[y1, x0] * (1 - fx) + values[y1, x1] * fx
    return top * (1 - fy) + bottom * fy


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a * (1 - t[..., None]) + np.asarray(b, np.float32) * t[..., None]


def maps():
    y, x = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
    # ---- ground
    wx, wy = x + field(2.2, 3) * 22, y + field(2.2, 3) * 22
    height = sample(field(1.85, 2), wx, wy) + sample(field(1.35, 20), wx, wy) * 0.22
    land = smooth(0.34, 0.37, height)
    coast = smooth(0.12, 0.35, height) * (1 - land)
    wet = sample(field(2.0, 2), wx * 1.0 + 700, wy + 300)
    fine = sample(field(1.15, 40), wx, wy)
    rough = np.abs(sample(field(1.55, 12), wx, wy))
    sea = np.zeros((SIZE, SIZE, 3), np.float32) + np.array((0.012, 0.055, 0.135), np.float32)
    sea = mix(sea, (0.018, 0.085, 0.17), smooth(-0.8, 1.2, field(2.1, 3)))
    sea = mix(sea, (0.03, 0.2, 0.25), coast ** 2 * 0.7)
    ground = np.zeros_like(sea) + np.array((0.17, 0.19, 0.085), np.float32)
    ground = mix(ground, (0.055, 0.115, 0.05), smooth(-0.1, 0.7, wet + fine * 0.35))
    ground = mix(ground, (0.45, 0.33, 0.19), smooth(0.15, 0.9, -wet + fine * 0.25))
    mountains = smooth(0.8, 1.7, height) * smooth(0.2, 1.4, rough + 0.3)
    ground = mix(ground, (0.27, 0.2, 0.15), mountains)
    # slopes lit from one side, and valleys between them
    relief = sample(field(1.75, 10), wx, wy)
    slope = relief - np.roll(relief, (3, 3), axis=(0, 1))
    ground = np.clip(ground * (1.0 + (slope * 0.9 * (0.35 + mountains) + fine * 0.12))[..., None], 0, 1)
    ground = mix(ground, (0.75, 0.77, 0.8), smooth(2.5, 3.1, height + rough * 0.5) * 0.9)
    colour = sea * (1 - land[..., None]) + ground * land[..., None]
    write_png(OUT / "ground.png", colour)

    # ---- clouds: warped noise, wound up around a few low pressure systems
    cx, cy = x + field(2.2, 4) * 34 + field(1.8, 24) * 7, y + field(2.2, 4) * 34 + field(1.8, 24) * 7
    storms = ((380, 520, 330, 4.2), (1500, 1350, 420, -4.8), (1720, 260, 210, 3.4), (760, 1700, 250, -3.2), (1080, 860, 160, 2.8))
    eye = np.zeros((SIZE, SIZE), np.float32)
    for sx, sy, radius, twist in storms:
        dx = (cx - sx + SIZE / 2) % SIZE - SIZE / 2
        dy = (cy - sy + SIZE / 2) % SIZE - SIZE / 2
        r = np.sqrt(dx * dx + dy * dy)
        angle = twist * np.exp(-(r / radius) ** 1.3)
        c, s = np.cos(angle), np.sin(angle)
        cx = cx + (c * dx - s * dy) - dx
        cy = cy + (s * dx + c * dy) - dy
        # spiral arms
        arms = np.cos(2 * (np.arctan2(dy, dx) - 3.2 * np.sign(twist) * np.log(r / radius + 0.08)))
        eye = np.maximum(eye, np.exp(-(r / radius) ** 2) * (0.5 + 0.8 * arms) - np.exp(-(r / 16.0) ** 2) * 2.0)
    body = sample(field(1.8, 2), cx, cy)
    billow = sample(field(1.3, 14), cx, cy)
    grain = sample(field(0.95, 90), cx, cy)
    thick = body + billow * 0.34 + grain * 0.12 + eye * 1.7
    cloud = smooth(0.2, 1.9, thick) * (0.82 + 0.18 * smooth(-1.0, 1.5, billow + grain * 0.5))
    # fields of small fair weather clouds
    cells = smooth(0.7, 2.0, sample(field(0.75, 120), cx, cy) + sample(field(1.6, 30), cx, cy) * 0.5)
    cells *= smooth(0.3, 1.2, field(2.2, 4)) * (1 - cloud)
    cirrus = smooth(0.5, 2.6, sample(field(1.7, 3, (1.0, 5.0)), cx, cy) + grain * 0.1) * 0.3
    cloud = np.clip(cloud + cells * 0.65 + cirrus * (1 - cloud), 0, 1)

    # ---- towns gather on flat land, most of them near coasts
    near_coast = smooth(0.8, 0.38, height) * land
    where = smooth(0.4, 1.6, field(1.6, 6)) * (near_coast + land * 0.15) * (1 - mountains)
    dots = smooth(1.25, 3.2, field(0.45, 200) + field(1.1, 40) * 0.9)
    roads = smooth(0.12, 0.0, np.abs(sample(field(1.9, 8), wx, wy))) * smooth(0.2, 1.0, field(0.6, 150))
    lights = np.clip((dots * 1.6 + roads * 0.35) * where * 1.4 + smooth(2.4, 3.6, dots * 2 + where * 2.5) * 0.5 * where, 0, 1)
    write_png(OUT / "aux.png", np.stack((cloud, 1 - land, lights), axis=-1))
    ffmpeg = "/opt/homebrew/bin/ffmpeg" if os.path.exists("/opt/homebrew/bin/ffmpeg") else "ffmpeg"
    subprocess.run([ffmpeg, "-v", "error", "-y", "-i", str(OUT / "ground.png"), "-q:v", "3", "-update", "1",
                    str(OUT / "scene.jpg")], check=True, stdin=subprocess.DEVNULL)
    (OUT / "ground.png").unlink()
    print("RENDERED maps")


# ---------------------------------------------------------------- the station

def station():
    scene = lib.reset(seed=7)
    lib.sky(None, color=(0.0, 0.0, 0.0))

    def metal(name, colour, rough, metallic=0.9, bumps=0.0, scale=6.0):
        mat = lib.material(name, colour, rough=rough, metal=metallic)
        if bumps:
            tree = mat.node_tree
            bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
            where, grain, bump = (tree.nodes.new(t) for t in ("ShaderNodeNewGeometry", "ShaderNodeTexNoise", "ShaderNodeBump"))
            grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value = scale, 5.0
            bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = bumps, 0.08
            tree.links.new(where.outputs["Position"], grain.inputs["Vector"])
            tree.links.new(grain.outputs["Fac"], bump.inputs["Height"])
            tree.links.new(bump.outputs[0], bsdf.inputs["Normal"])
        return mat

    alloy = metal("alloy", (0.55, 0.56, 0.58), 0.34, bumps=0.25, scale=3.0)
    dark = metal("dark", (0.05, 0.05, 0.055), 0.45)
    white = metal("white", (0.72, 0.72, 0.7), 0.55, 0.1, bumps=0.2, scale=9.0)
    blanket = metal("blanket", (0.5, 0.48, 0.44), 0.6, 0.2, bumps=0.85, scale=1.6)
    gold = metal("gold foil", (0.85, 0.55, 0.18), 0.28, 1.0, bumps=0.9, scale=3.5)
    cells = [metal(f"cell{i}", c, 0.24, 0.75) for i, c in enumerate(
        ((0.23, 0.1, 0.025), (0.2, 0.085, 0.02), (0.27, 0.125, 0.03), (0.18, 0.08, 0.025)))]
    backing = metal("backing", (0.42, 0.24, 0.07), 0.5, 0.5, bumps=0.3)

    def strut(a, b, r, mat=alloy, sides=10):
        lib.tube(a, b, r, mat, sides=sides)

    def truss(start, end, half, bays, r):
        """Square lattice girder with diagonals."""
        start, end = Vector(start), Vector(end)
        turn = (end - start).to_track_quat("Z", "Y")
        corners = [turn @ Vector((sx * half, sy * half, 0)) for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
        for i in range(bays):
            a, b = start.lerp(end, i / bays), start.lerp(end, (i + 1) / bays)
            for k in range(4):
                n = (k + 1) % 4
                strut(a + corners[k], b + corners[k], r)
                strut(a + corners[k], a + corners[n], r * 0.6, sides=6)
                strut(a + corners[k], b + corners[n], r * 0.4, sides=5)
                lib.sphere(a + corners[k], r * 1.5, dark, rings=6)
            if i % 3 == 1:
                lib.box((half * 1.1, half * 0.9, half * 0.8), a.lerp(b, 0.5), random.choice((white, blanket, dark, gold)),
                        rotation=turn.to_euler(), bevel=0.08)
        for k in (0, 2):  # cable runs
            strut(start + corners[k] * 1.12, end + corners[k] * 1.12, r * 0.35, dark, 6)

    def wing(root, along, across, length, width):
        """One blanket of solar cells held between two booms."""
        root, along, across = Vector(root), Vector(along).normalized(), Vector(across).normalized()
        normal = along.cross(across).normalized()
        rows, columns = int(length / 0.36), 8
        quads = [[] for _ in cells]
        gap = 0.018
        for j in range(rows):
            if j % 13 == 12:
                continue
            for i in range(columns):
                low = root + along * (j * length / rows) + across * ((i / columns - 0.5) * width)
                a, b = along * (length / rows - gap), across * (width / columns - gap)
                wobble = normal * random.uniform(-0.004, 0.004)
                quads[random.randrange(len(cells))].append((low + wobble, low + a, low + a + b - wobble, low + b))
        for mat, group in zip(cells, quads):
            verts = [v for quad in group for v in quad]
            lib.mesh("cells", verts, [(k, k + 1, k + 2, k + 3) for k in range(0, len(verts), 4)], mat)
        behind = normal * 0.03
        corners = [root + across * (-width / 2 - 0.05), root + across * (width / 2 + 0.05)]
        lib.mesh("backing", [corners[0] + behind, corners[1] + behind, corners[1] + along * length + behind,
                             corners[0] + along * length + behind], [(0, 1, 2, 3)], backing)
        for side in (-1, 1):
            edge = across * side * (width / 2 + 0.09)
            strut(root + edge, root + edge + along * length, 0.045)
        for j in range(0, rows + 1, 13):
            at = root + along * (j * length / rows) - normal * 0.02
            strut(at - across * (width / 2 + 0.09), at + across * (width / 2 + 0.09), 0.03)
        strut(root - along * 1.4, root + along * length * 0.02, 0.2, dark, 16)
        lib.box((width * 1.15, 0.5, 0.4), root - along * 0.1, white,
                rotation=across.to_track_quat("X", "Z").to_euler(), bevel=0.08)

    # girder rising from the lower right towards the upper right corner
    truss((4.4, 25.0, -8.8), (12.6, 21.0, 3.4), 0.75, 11, 0.085)
    truss((12.6, 21.0, 3.4), (16.5, 19.5, 5.2), 0.55, 4, 0.07)
    wing((8.8, 22.8, -0.2), (-0.62, 0.28, 0.74), (0.74, 0.06, 0.62), 11.5, 2.7)
    wing((13.2, 21.4, 1.2), (-0.62, 0.28, 0.74), (0.74, 0.06, 0.62), 10.0, 2.7)
    wing((9.6, 22.2, -3.6), (0.66, -0.2, -0.72), (0.72, 0.08, 0.64), 7.0, 2.4)
    # white radiator panels hanging below the girder
    for k in range(3):
        origin = Vector((6.7 + k * 1.25, 24.8 - k * 0.55, -4.2 + k * 1.5))
        for i in range(5):
            at = origin + Vector((i * 0.62, i * 0.05, -i * 0.78))
            lib.box((0.86, 0.05, 0.9), at, white, rotation=(0.1, math.radians(38), -0.12), bevel=0.012)
        strut(origin + Vector((-0.4, 0, 0.5)), origin + Vector((2.9, 0.2, -3.6)), 0.04)

    # a pressurised module in the lower right corner, wrapped in blankets
    a, b = Vector((4.7, 17.5, -5.3)), Vector((12.2, 15.5, -1.9))
    axis = (b - a).normalized()
    turn = axis.to_track_quat("Z", "Y")
    lib.tube(a, b, 1.55, blanket, sides=64)
    for t in (0.0, 0.2, 0.47, 0.74, 1.0):
        at = a.lerp(b, t)
        lib.tube(at - axis * 0.09, at + axis * 0.09, 1.68, alloy, sides=64)
        for k in range(24):
            angle = k / 24 * math.tau
            lib.sphere(at + turn @ Vector((math.cos(angle) * 1.7, math.sin(angle) * 1.7, 0)), 0.05, dark, rings=5)
    lib.tube(a - axis * 1.1, a, 0.75, white, 1.5, sides=48)
    lib.tube(a - axis * 1.55, a - axis * 1.1, 0.78, dark, sides=48)
    lib.tube(a - axis * 1.62, a - axis * 1.55, 0.62, alloy, sides=48)
    for angle in (1.9, 2.5, 3.1, 4.4):  # handrails and conduits along the hull
        offset = turn @ Vector((math.cos(angle), math.sin(angle), 0))
        for t in (0.06, 0.3, 0.56, 0.8):
            p, q = a.lerp(b, t) + offset * 1.78, a.lerp(b, t + 0.13) + offset * 1.78
            strut(p, q, 0.028, gold if angle > 3 else alloy, 8)
            for end in (p, q):
                strut(end, end - offset * 0.24, 0.022)
    for t, angle, size in ((0.32, 2.2, 0.55), (0.62, 3.4, 0.42), (0.86, 2.0, 0.35)):  # round windows
        offset = turn @ Vector((math.cos(angle), math.sin(angle), 0))
        at = a.lerp(b, t) + offset * 1.54
        lib.tube(at, at + offset * 0.16, size, alloy, sides=40)
        lib.tube(at + offset * 0.1, at + offset * 0.18, size * 0.72,
                 lib.material("glass", (0.01, 0.015, 0.025), rough=0.03), sides=40)
    # dish antenna on a boom
    base = Vector((9.3, 18.2, -1.0))
    strut(base, base + Vector((-1.5, 0.6, 1.9)), 0.07)
    at = base + Vector((-1.5, 0.6, 1.9))
    facing = Vector((-0.6, -0.5, 0.45)).normalized()
    spin = facing.to_track_quat("Z", "Y")
    rings, around, verts = 10, 40, []
    for j in range(rings + 1):
        r = j / rings * 0.85
        for i in range(around):
            angle = i / around * math.tau
            verts.append(at + spin @ Vector((math.cos(angle) * r, math.sin(angle) * r, r * r * 0.45)))
    faces = [(j * around + i, j * around + (i + 1) % around, (j + 1) * around + (i + 1) % around, (j + 1) * around + i)
             for j in range(rings) for i in range(around)]
    lib.mesh("dish", verts, faces, white, smooth=True)
    strut(at, at + facing * 0.75, 0.025)
    lib.sphere(at + facing * 0.78, 0.08, gold, rings=8)

    sun = lib.light("SUN", (-20, -6, 12), 4.6, (1.0, 0.95, 0.86), target=(8, 20, -2))
    sun.data.angle = math.radians(0.5)
    # light thrown back by the Earth, from below
    lib.light("AREA", (-4, 14, -22), 5200, (0.34, 0.55, 1.0), size=22, target=(9, 21, -2))
    lib.light("AREA", (2, -4, 2), 240, (0.7, 0.75, 0.9), size=6, target=(9, 21, 0))
    cam = lib.camera((0, 0, 0), (0, 20, 0), lens=35)
    scene.render.engine = "CYCLES"
    lib._use_gpu(scene)
    scene.render.resolution_x, scene.render.resolution_y = (960, 540) if lib.DRAFT else (2560, 1440)
    scene.cycles.samples = 48 if lib.DRAFT else 256
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = 0.1
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.filepath = str(OUT / "sprites.png")
    bpy.ops.render.render(write_still=True)
    print("RENDERED station")


argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
wanted = [a for a in argv if a in ("maps", "station")] or ["maps", "station"]
for job in wanted:
    {"maps": maps, "station": station}[job]()
