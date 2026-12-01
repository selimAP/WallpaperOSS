"""The view from a star ship: maps of a distant world made from noise, and the flight deck itself.

  Blender -b --factory-startup --python tools/scenes/interstellar.py [-- maps|deck] [--draft]

scene.jpg    ground colours, repeating in both directions
aux.png      r: clouds, g: open sea, b: lights of cities; repeating as well
sprites.png  the flight deck with its window frames, transparent where one looks outside
"""
import math
import os
import pathlib
import random
import struct
import subprocess
import sys
import zlib

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib
import numpy as np
from mathutils import Vector

SIZE = 2048
OUT = lib.out_dir("interstellar-voyage")
rng = np.random.default_rng(77)


def write_png(path, pixels):
    data = np.clip(pixels * 255 + 0.5, 0, 255).astype(np.uint8)
    height, width, _ = data.shape
    rows = b"".join(b"\x00" + data[y].tobytes() for y in range(height))

    def chunk(kind, body):
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body))

    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
                     + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))


def field(beta, low=1.0, stretch=(1.0, 1.0)):
    """Fractal noise which repeats exactly: random waves, weaker the finer they are."""
    kx = np.fft.rfftfreq(SIZE, 1.0 / SIZE)[None, :] * stretch[0]
    ky = np.fft.fftfreq(SIZE, 1.0 / SIZE)[:, None] * stretch[1]
    k = np.sqrt(kx * kx + ky * ky)
    amplitude = np.where(k >= low, np.maximum(k, 1.0) ** -beta, 0.0)
    values = np.fft.irfft2(amplitude * (rng.standard_normal(k.shape) + 1j * rng.standard_normal(k.shape)), s=(SIZE, SIZE))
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
    wx = x + field(2.2, 3) * 30 + field(1.7, 20) * 5
    wy = y + field(2.2, 3) * 30 + field(1.7, 20) * 5
    height = sample(field(1.8, 2), wx, wy) + sample(field(1.3, 24), wx, wy) * 0.2
    land = smooth(0.45, 0.48, height)
    coast = smooth(0.15, 0.46, height) * (1 - land)
    wet = sample(field(2.0, 2), wx + 400, wy + 900)
    fine = sample(field(1.1, 40), wx, wy)
    relief = sample(field(1.7, 10), wx, wy)
    ridges = np.abs(sample(field(1.55, 12), wx, wy))
    sea = np.zeros((SIZE, SIZE, 3), np.float32) + np.array((0.008, 0.045, 0.09), np.float32)
    sea = mix(sea, (0.012, 0.09, 0.14), smooth(-0.8, 1.2, field(2.1, 3)))
    sea = mix(sea, (0.02, 0.24, 0.24), coast ** 2 * 0.75)
    ground = np.zeros_like(sea) + np.array((0.2, 0.15, 0.09), np.float32)
    ground = mix(ground, (0.05, 0.1, 0.055), smooth(0.0, 0.8, wet + fine * 0.35))
    ground = mix(ground, (0.5, 0.27, 0.14), smooth(0.1, 0.9, -wet + fine * 0.25))
    mountains = smooth(0.9, 1.8, height) * smooth(0.2, 1.3, ridges + 0.3)
    ground = mix(ground, (0.25, 0.17, 0.14), mountains)
    slope = relief - np.roll(relief, (3, 3), axis=(0, 1))
    ground = np.clip(ground * (1.0 + (slope * 1.1 * (0.35 + mountains) + fine * 0.12))[..., None], 0, 1)
    ground = mix(ground, (0.8, 0.82, 0.86), smooth(2.1, 2.8, height + ridges * 0.5))
    write_png(OUT / "ground.png", sea * (1 - land[..., None]) + ground * land[..., None])

    cx = x + field(2.15, 4) * 40 + field(1.75, 26) * 8
    cy = y + field(2.15, 4) * 40 + field(1.75, 26) * 8
    eye = np.zeros((SIZE, SIZE), np.float32)
    for sx, sy, radius, twist in ((560, 900, 420, 5.0), (1450, 500, 300, -4.2), (1700, 1500, 360, 3.8), (300, 1750, 220, -3.4), (1050, 1250, 170, 3.0)):
        dx = (cx - sx + SIZE / 2) % SIZE - SIZE / 2
        dy = (cy - sy + SIZE / 2) % SIZE - SIZE / 2
        r = np.sqrt(dx * dx + dy * dy)
        angle = twist * np.exp(-(r / radius) ** 1.25)
        c, s = np.cos(angle), np.sin(angle)
        cx, cy = cx + (c * dx - s * dy) - dx, cy + (s * dx + c * dy) - dy
        arms = np.cos(2 * (np.arctan2(dy, dx) - 3.0 * np.sign(twist) * np.log(r / radius + 0.08)))
        eye = np.maximum(eye, np.exp(-(r / radius) ** 2) * (0.5 + 0.85 * arms) - np.exp(-(r / 18.0) ** 2) * 2.2)
    bands = np.sin((cy / SIZE) * math.tau * 3.0) * 0.35
    body = sample(field(1.85, 2, (1.0, 1.9)), cx, cy)
    billow = sample(field(1.35, 14), cx, cy)
    grain = sample(field(1.0, 90), cx, cy)
    thick = body * 0.9 + billow * 0.32 + grain * 0.1 + eye * 1.8 + bands
    cloud = smooth(0.25, 2.0, thick) * (0.85 + 0.15 * smooth(-1.0, 1.5, billow + grain * 0.5))
    cells = smooth(0.8, 2.1, sample(field(0.8, 110), cx, cy) + sample(field(1.6, 30), cx, cy) * 0.5) * smooth(0.4, 1.3, field(2.2, 4)) * (1 - cloud)
    cirrus = smooth(0.6, 2.7, sample(field(1.7, 3, (1.0, 4.0)), cx, cy) + grain * 0.1) * 0.3
    cloud = np.clip(cloud + cells * 0.55 + cirrus * (1 - cloud), 0, 1)

    near_coast = smooth(0.95, 0.5, height) * land
    where = smooth(0.5, 1.7, field(1.6, 6)) * (near_coast + land * 0.12) * (1 - mountains)
    dots = smooth(1.3, 3.2, field(0.45, 200) + field(1.1, 40) * 0.9)
    roads = smooth(0.1, 0.0, np.abs(sample(field(1.9, 8), wx, wy))) * smooth(0.2, 1.0, field(0.6, 150))
    lights = np.clip((dots * 1.6 + roads * 0.4) * where * 1.4 + smooth(2.4, 3.6, dots * 2 + where * 2.5) * 0.5 * where, 0, 1)
    write_png(OUT / "aux.png", np.stack((cloud, 1 - land, lights), axis=-1))
    ffmpeg = "/opt/homebrew/bin/ffmpeg" if os.path.exists("/opt/homebrew/bin/ffmpeg") else "ffmpeg"
    subprocess.run([ffmpeg, "-v", "error", "-y", "-i", str(OUT / "ground.png"), "-q:v", "3", "-update", "1", str(OUT / "scene.jpg")],
                   check=True, stdin=subprocess.DEVNULL)
    (OUT / "ground.png").unlink()
    print("RENDERED maps")


def deck():
    scene = lib.reset(seed=9)
    lib.sky(None, color=(0.0, 0.0, 0.0))

    def metal(name, colour, rough, metallic=0.85, bumps=0.15, scale=14.0):
        mat = lib.material(name, colour, rough=rough, metal=metallic)
        tree = mat.node_tree
        bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
        where, grain, bump = (tree.nodes.new(t) for t in ("ShaderNodeNewGeometry", "ShaderNodeTexNoise", "ShaderNodeBump"))
        grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value = scale, 5.0
        bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = bumps, 0.02
        tree.links.new(where.outputs["Position"], grain.inputs["Vector"])
        tree.links.new(grain.outputs["Fac"], bump.inputs["Height"])
        tree.links.new(bump.outputs[0], bsdf.inputs["Normal"])
        return mat

    hull = metal("hull", (0.11, 0.12, 0.14), 0.42)
    panel = metal("panel", (0.045, 0.05, 0.06), 0.35)
    trim = metal("trim", (0.35, 0.37, 0.4), 0.22, 1.0)
    rubber = metal("grip", (0.008, 0.008, 0.01), 0.65, 0.0)
    leather = metal("leather", (0.03, 0.024, 0.022), 0.45, 0.0, 0.5, 60.0)

    def glow(name, colour, strength):
        return lib.material(name, colour, emission=colour, strength=strength)

    cyan, amber, red, white = (glow(n, c, s) for n, c, s in (("cyan", (0.05, 0.75, 1.0), 5), ("amber", (1.0, 0.42, 0.04), 5),
                                                              ("red", (1.0, 0.05, 0.02), 5), ("white", (0.8, 0.9, 1.0), 4)))

    def beam(points, width, depth, mat=hull, bevel=0.05):
        """A strut of the canopy along a path in the plane y = depth."""
        for (x0, z0), (x1, z1) in zip(points, points[1:]):
            length = math.hypot(x1 - x0, z1 - z0)
            angle = math.atan2(z1 - z0, x1 - x0)
            lib.box((length + width * 0.55, 0.32, width), ((x0 + x1) / 2, depth, (z0 + z1) / 2), mat, rotation=(0, -angle, 0), bevel=bevel)
            lib.box((length * 0.86, 0.05, width * 0.34), ((x0 + x1) / 2, depth - 0.18, (z0 + z1) / 2), panel, rotation=(0, -angle, 0), bevel=0.02)
            for k in range(int(length / 0.28)):
                t = (k + 0.5) / int(length / 0.28)
                for side in (-1, 1):
                    off = Vector((-math.sin(angle), 0, math.cos(angle))) * side * width * 0.36
                    lib.sphere(Vector((x0 + (x1 - x0) * t, depth - 0.17, z0 + (z1 - z0) * t)) + off, 0.014, trim, scale=(1, 0.5, 1), rings=5)
            lib.box((length * 0.7, 0.012, 0.012), ((x0 + x1) / 2, depth - 0.21, (z0 + z1) / 2), cyan if width > 0.3 else amber,
                    rotation=(0, -angle, 0))

    Y = 4.2
    # the outer frame and two slanted struts: a wide centre pane with side panes
    beam(((-4.9, 0.2), (-5.35, 1.9), (-3.9, 3.62), (3.9, 3.62), (5.35, 1.9), (4.9, 0.2)), 0.62, Y)
    for side in (-1, 1):
        beam(((side * 3.35, -0.05), (side * 2.45, 3.55)), 0.19, Y - 0.05)
        lib.box((2.6, 0.5, 6.0), (side * 6.6, Y, 1.4), hull, bevel=0.1)
    lib.box((16, 0.5, 1.6), (0, Y + 0.02, 4.68), hull, bevel=0.12)
    for x in range(-5, 6):
        lib.box((0.5, 0.04, 0.12), (x * 0.78, Y - 0.27, 4.06), panel, bevel=0.015)
        lib.sphere((x * 0.78 + 0.18, Y - 0.3, 4.06), 0.018, random.choice((cyan, amber, white)), rings=6)
    # dashboard: a sloped console with a raised hood in the middle
    lib.box((12.0, 1.5, 0.2), (0, 3.45, -0.12), panel, rotation=(math.radians(17), 0, 0), bevel=0.07)
    lib.box((12.5, 0.8, 1.4), (0, 4.0, -0.85), hull, bevel=0.1)
    lib.box((3.1, 0.55, 0.16), (0, 3.85, 0.18), hull, rotation=(math.radians(8), 0, 0), bevel=0.07)
    for k, (x, w) in enumerate(((-4.1, 1.15), (-2.55, 1.35), (0.0, 2.0), (2.55, 1.35), (4.1, 1.15))):
        z = 0.2 if x == 0 else 0.07
        tilt = math.radians(-40)
        y = 3.2 if x else 3.45
        lib.box((w + 0.1, 0.06, 0.5), (x, y, z), trim, rotation=(tilt, 0, 0), bevel=0.025)
        glass = lib.material(f"display{k}", (0.004, 0.012, 0.018), rough=0.08, emission=(0.0, 0.05, 0.09), strength=1.0)
        lib.box((w, 0.012, 0.42), (x, y - 0.032, z + 0.018), glass, rotation=(tilt, 0, 0))

        def on_screen(u, v):
            return Vector((x + u * w / 2, y - 0.045 + v * 0.21 * math.sin(-tilt) * -1 * -1, z + 0.026 + v * 0.21 * math.cos(tilt)))

        def at(u, v):
            h = v * 0.2
            return Vector((x + u * w * 0.46, y - 0.047 + h * math.sin(-tilt), z + 0.027 + h * math.cos(tilt)))

        if k == 2:  # a navigation plot with orbits
            for radius in (0.28, 0.55, 0.85):
                previous = None
                for i in range(49):
                    a = i / 48 * math.tau
                    p = at(math.cos(a) * radius * 0.55, math.sin(a) * radius)
                    if previous:
                        lib.tube(previous, p, 0.0035, cyan, sides=4)
                    previous = p
            for u, v, m in ((0.0, 0.0, amber), (0.23, 0.35, white), (-0.38, -0.5, white), (0.47, -0.18, red)):
                lib.sphere(at(u, v), 0.016, m, rings=6)
        elif k % 2:  # bars
            for i in range(14):
                h = random.uniform(0.12, 0.85)
                u = -0.88 + i * 0.135
                lib.tube(at(u, -0.8), at(u, -0.8 + h * 1.6), 0.016, amber if h > 0.65 else cyan, sides=6)
        else:  # curves and rows of marks
            previous = None
            for i in range(40):
                u = -0.9 + i * 0.046
                p = at(u, math.sin(i * 0.45 + k) * 0.28 + random.uniform(-0.07, 0.07) + 0.35)
                if previous:
                    lib.tube(previous, p, 0.0035, cyan, sides=4)
                previous = p
            for row in range(4):
                u = -0.9
                while u < 0.75:
                    word = random.uniform(0.06, 0.28)
                    lib.tube(at(u, -0.15 - row * 0.2), at(u + word, -0.15 - row * 0.2), 0.004, random.choice((cyan, cyan, white, amber)), sides=4)
                    u += word + 0.07
    for i in range(520):
        x = random.uniform(-5.8, 5.8)
        row = random.randrange(5)
        y, z = 2.75 + row * 0.085, -0.255 + row * 0.027 + 0.095
        if abs(x) < 0.2:
            continue
        kind = random.random()
        if kind < 0.14:
            lib.sphere((x, y, z + 0.012), 0.012, random.choice((cyan, amber, red, white, cyan)), rings=5)
        elif kind < 0.5:
            lib.box((0.045, 0.036, 0.022), (x, y, z), random.choice((rubber, trim, panel)), rotation=(math.radians(17), 0, 0), bevel=0.006)
        elif kind < 0.6:
            lib.tube((x, y, z), (x, y - 0.012, z + 0.06), 0.008, trim, sides=8)
        elif kind < 0.66:
            lib.tube((x, y, z - 0.01), (x, y, z + 0.035), 0.028, rubber, sides=14)
    for side in (-1, 1):  # throttle levers and grips
        for dx in (0.0, 0.2):
            base = Vector((side * (1.55 + dx), 2.82, -0.16))
            top = base + Vector((0, -0.18, 0.36))
            lib.tube(base, top, 0.026, trim, sides=14)
            lib.tube(top + Vector((-0.07, 0, 0)), top + Vector((0.07, 0, 0)), 0.048, rubber, sides=18)
        # seat backs in front of the console
        x = side * 2.35
        lift = 0.34
        lib.box((0.95, 0.26, 1.25), (x, 1.75, -0.78 + lift), leather, rotation=(math.radians(-10), 0, 0), bevel=0.14)
        lib.box((0.52, 0.22, 0.34), (x, 1.88, 0.0 + lift), leather, rotation=(math.radians(-10), 0, 0), bevel=0.1)
        for dx in (-0.5, 0.5):
            lib.box((0.1, 0.34, 1.05), (x + dx, 1.74, -0.72 + lift), hull, rotation=(math.radians(-10), 0, 0), bevel=0.045)
        lib.box((0.03, 0.02, 0.8), (x, 1.6, -0.7 + lift), amber, rotation=(math.radians(-10), 0, 0))
    # side consoles with their own lamps
    for side in (-1, 1):
        lib.box((1.5, 1.2, 0.16), (side * 5.0, 2.7, 0.05), panel, rotation=(math.radians(24), side * math.radians(-16), 0), bevel=0.06)
        for i in range(60):
            x = side * random.uniform(4.45, 5.6)
            y = random.uniform(2.3, 3.1)
            z = 0.14 + (y - 2.7) * 0.44 + (abs(x) - 5.0) * 0.28
            lib.sphere((x, y, z + 0.02), 0.012, random.choice((cyan, amber, white, panel, panel)), rings=5)

    for x, y, z, power, c in ((-2.5, 2.0, 2.8, 80, (0.35, 0.65, 1.0)), (2.8, 2.2, 2.6, 60, (1.0, 0.6, 0.3)), (0, 1.0, 1.6, 22, (0.5, 0.8, 1.0)),
                              (-4.6, 3.0, 2.2, 22, (1.0, 0.62, 0.3)), (0, 3.3, 3.3, 14, (0.6, 0.75, 1.0))):
        obj = lib.light("POINT", (x, y, z), power, c, size=0.35)
        obj.visible_camera = False
    # light from the planet and its sun, coming in through the window from the right
    sun = lib.light("SUN", (14, 12, 6), 3.2, (1.0, 0.9, 0.78), target=(0, 2, 0))
    sun.data.angle = math.radians(0.6)
    lib.light("AREA", (1.5, 7.5, 1.0), 320, (0.35, 0.6, 1.0), size=5, target=(0, 2.5, 0.3))

    cam = lib.camera((0, -1.0, 1.52), (0, 4.0, 1.52), lens=22)
    cam.data.dof.use_dof = True
    cam.data.dof.focus_distance, cam.data.dof.aperture_fstop = 4.4, 2.8
    scene.render.engine = "CYCLES"
    lib._use_gpu(scene)
    scene.render.resolution_x, scene.render.resolution_y = (960, 540) if lib.DRAFT else (2560, 1440)
    scene.cycles.samples = 48 if lib.DRAFT else 320
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = 0.2
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.filepath = str(OUT / "sprites.png")
    bpy.ops.render.render(write_still=True)
    print("RENDERED deck")


argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
for job in [a for a in argv if a in ("maps", "deck")] or ["maps", "deck"]:
    {"maps": maps, "deck": deck}[job]()
