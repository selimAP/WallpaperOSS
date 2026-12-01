"""A circuit board seen up close: chips as towers, copper streets, capacitors and tiny lamps.

The mask picture stores for every trace how far along its path a point lies (green) and a number
per path (blue), so the wallpaper can send pulses of light down the real traces.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib
from mathutils import Vector

scene = lib.reset(seed=71)
lib.sky(None, color=(0.002, 0.004, 0.006))

board = lib.material("solder mask", (0.004, 0.05, 0.03), rough=0.34, metal=0.15)
tree = board.node_tree
bsdf = [n for n in tree.nodes if n.type == "BSDF_PRINCIPLED"][0]
where, weave, bump = (tree.nodes.new(t) for t in ("ShaderNodeNewGeometry", "ShaderNodeTexNoise", "ShaderNodeBump"))
weave.inputs["Scale"].default_value, weave.inputs["Detail"].default_value = 18.0, 4.0
bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.25, 0.02
tree.links.new(where.outputs["Position"], weave.inputs["Vector"])
tree.links.new(weave.outputs["Fac"], bump.inputs["Height"])
tree.links.new(bump.outputs[0], bsdf.inputs["Normal"])
lib.box((90, 90, 0.4), (0, 20, -0.2), board)

copper = lib.material("trace", (0.015, 0.2, 0.11), rough=0.26, metal=0.6)
gold = lib.material("gold", (0.83, 0.56, 0.18), rough=0.24, metal=1.0)
tin = lib.material("tin", (0.55, 0.57, 0.6), rough=0.32, metal=1.0)
black = lib.material("epoxy", (0.008, 0.009, 0.011), rough=0.38)
ink = lib.material("print", (0.5, 0.52, 0.5), rough=0.7)
ceramic = lib.material("ceramic", (0.22, 0.14, 0.07), rough=0.5)
sleeve = lib.material("sleeve", (0.015, 0.02, 0.07), rough=0.28)


strips = {}  # quads collected by (phase, speed), one object each keeps Blender quick


def trace(points, width, phase_speed):
    """Raised copper lane along a path with bends of 45 degrees."""
    travelled = random.random() * 8
    for a, b in zip(points, points[1:]):
        a, b = Vector((*a, 0.012)), Vector((*b, 0.012))
        length = (b - a).length
        pieces = max(1, int(length / 0.28))
        side = Vector((-(b - a).y, (b - a).x, 0)).normalized() * width / 2
        for i in range(pieces):
            p, q = a.lerp(b, i / pieces), a.lerp(b, (i + 1) / pieces)  # no overlap: it renders as dark spots
            travelled += length / pieces
            phase = (travelled / 7.0) % 1.0
            key = (int(phase * 48), int(phase_speed * 9))
            strips.setdefault(key, []).extend((p - side, q - side, q + side, p + side))
    for end in (points[0], points[-1]):
        lib.tube((end[0], end[1], 0.0), (end[0], end[1], 0.03), width * 1.25, gold, sides=14)
        lib.tube((end[0], end[1], 0.02), (end[0], end[1], 0.034), width * 0.5, black, sides=10)


# bundles of parallel traces wandering over the board
for _ in range(150):
    x, y = random.uniform(-22, 22), random.uniform(-6, 48)
    lanes, gap, width = random.randint(2, 8), random.uniform(0.17, 0.3), random.uniform(0.045, 0.085)
    heading = random.choice((0, 2, 2, 4, 6))
    path = [(x, y)]
    for _ in range(random.randint(2, 5)):
        length = random.uniform(1.0, 6.5)
        a = heading * math.pi / 4
        x, y = x + math.cos(a) * length, y + math.sin(a) * length
        path.append((x, y))
        heading = (heading + random.choice((-1, 1))) % 8
    speed = random.random()
    for lane in range(lanes):
        shifted = []
        for i, (px, py) in enumerate(path):
            before, after = path[max(i - 1, 0)], path[min(i + 1, len(path) - 1)]
            direction = Vector((after[0] - before[0], after[1] - before[1])).normalized()
            shifted.append((px - direction.y * lane * gap, py + direction.x * lane * gap))
        trace(shifted, width, (speed + lane * 0.13) % 1.0)

for (phase, speed), verts in strips.items():
    lib.mesh("trace", verts, [(i, i + 1, i + 2, i + 3) for i in range(0, len(verts), 4)], copper,
             mask=(0.12 + 0.88 * (phase + 0.5) / 48, 0.2 + 0.8 * speed / 9))

taken = []


def free(x, y, r):
    if any(math.hypot(x - a, y - b) < r + c for a, b, c in taken):
        return False
    taken.append((x, y, r))
    return True


def chip(x, y, w, d, high, lamp=None):
    """Package with rows of legs, a printed dot and, for the big ones, a lit seam."""
    taken.append((x, y, max(w, d) * 0.7))
    lib.box((w, d, high), (x, y, high / 2 + 0.08), black, bevel=0.06)
    for side in (-1, 1):
        for i in range(int(w / 0.24)):
            px = x - w / 2 + 0.14 + i * 0.24
            lib.box((0.09, 0.34, 0.05), (px, y + side * (d / 2 + 0.13), 0.09), tin, bevel=0.012)
            lib.box((0.12, 0.2, 0.012), (px, y + side * (d / 2 + 0.3), 0.025), gold)
        for i in range(int(d / 0.24)):
            py = y - d / 2 + 0.14 + i * 0.24
            lib.box((0.34, 0.09, 0.05), (x + side * (w / 2 + 0.13), py, 0.09), tin, bevel=0.012)
    top = high + 0.082
    lib.tube((x - w * 0.34, y + d * 0.34, top - 0.01), (x - w * 0.34, y + d * 0.34, top + 0.004), min(w, d) * 0.05, ink, sides=20)
    for i in range(3):  # rows of printed marks, no lettering
        n = int(w / 0.22)
        for k in range(n):
            if random.random() < 0.72:
                lib.box((random.uniform(0.05, 0.13), 0.045, 0.004), (x - w * 0.32 + k * w * 0.64 / n, y - d * 0.02 - i * 0.13, top), ink)
    if lamp:
        glow = lib.material("seam", lamp, emission=lamp, strength=7)
        for dx, dy, sx, sy in ((0, -1, w * 0.82, 0.035), (0, 1, w * 0.82, 0.035), (-1, 0, 0.035, d * 0.82), (1, 0, 0.035, d * 0.82)):
            lib.box((sx, sy, 0.012), (x + dx * w * 0.43, y + dy * d * 0.43, top), glow, mask=(0, 0.12))
        light = lib.light("POINT", (x, y - d * 0.8, high + 0.7), 22 * w, lamp, size=0.3)
        light.visible_camera = False


chip(0.2, 11.0, 4.6, 4.6, 0.75, (0.05, 0.9, 0.65))
chip(-7.4, 18.5, 3.2, 3.2, 0.55, (1.0, 0.55, 0.08))
chip(7.8, 20.0, 3.0, 4.4, 0.5, (0.1, 0.55, 1.0))
chip(5.4, 3.8, 2.4, 1.8, 0.4, (1.0, 0.55, 0.08))
chip(-5.6, 5.4, 2.0, 2.0, 0.38)
chip(-2.5, 29.0, 3.6, 2.6, 0.6, (0.7, 0.15, 1.0))
chip(11.5, 33.0, 4.0, 4.0, 0.7, (0.05, 0.9, 0.65))
chip(-13.0, 31.0, 3.0, 3.0, 0.5)
for _ in range(60):
    x, y = random.uniform(-18, 18), random.uniform(-2, 42)
    if free(x, y, 1.3):
        chip(x, y, random.uniform(0.8, 1.9), random.uniform(0.7, 1.6), random.uniform(0.16, 0.36))
# electrolytic capacitors
for _ in range(110):
    x, y = random.uniform(-20, 20), random.uniform(-1, 44)
    r, high = random.uniform(0.3, 0.75), random.uniform(0.8, 2.3)
    if not free(x, y, r + 0.2):
        continue
    for _ in range(random.randint(1, 3)):
        if r > 0.6:
            break
    lib.tube((x, y, 0), (x, y, 0.12), r * 1.08, black, sides=36)
    lib.tube((x, y, 0.1), (x, y, high), r, sleeve if random.random() < 0.7 else black, sides=36)
    lib.tube((x, y, high), (x, y, high + 0.04), r * 0.92, tin, sides=36)
    for a in (0.4, 2.5, 4.6):
        lib.box((r * 0.86, 0.025, 0.006), (x + math.cos(a) * r * 0.43, y + math.sin(a) * r * 0.43, high + 0.043), black, rotation=(0, 0, a))
# coils, resistors, small capacitors and lamps
for _ in range(1500):
    x, y = random.uniform(-20, 20), random.uniform(-6, 46)
    if not free(x, y, 0.28):
        continue
    kind = random.random()
    turn = random.choice((0.0, math.pi / 2))
    axis = Vector((math.cos(turn), math.sin(turn), 0))
    if kind < 0.7:
        body = black if kind < 0.4 else ceramic
        lib.box((0.34, 0.18, 0.12), (x, y, 0.08), body, rotation=(0, 0, turn), bevel=0.02)
        for s in (-1, 1):
            lib.box((0.09, 0.2, 0.135), Vector((x, y, 0.08)) + axis * s * 0.19, tin, rotation=(0, 0, turn), bevel=0.02)
    elif kind < 0.8:
        bpy.ops.mesh.primitive_torus_add(major_radius=0.24, minor_radius=0.11, location=(x, y, 0.12))
        ring = bpy.context.object
        ring.data.materials.append(lib.material("winding", (0.55, 0.24, 0.07), rough=0.35, metal=1.0))
        ring["mask_g"], ring["mask_b"] = 0.0, 0.0
    elif kind < 0.86:
        lamp = random.choice(((0.05, 1.0, 0.5), (1.0, 0.35, 0.03), (0.15, 0.55, 1.0)))
        lib.box((0.2, 0.13, 0.07), (x, y, 0.06), lib.material("led", lamp, emission=lamp, strength=18), mask=(0, 0.12), bevel=0.015)
    else:
        lib.tube((x, y, 0), (x, y, 0.035), random.uniform(0.07, 0.16), gold, sides=18)
        lib.tube((x, y, 0.03), (x, y, 0.04), 0.045, black, sides=10)

lib.light("AREA", (-14, 2, 9), 900, (0.55, 0.75, 1.0), size=5, target=(0, 12, 0))
lib.light("AREA", (16, 24, 7), 700, (1.0, 0.62, 0.3), size=4, target=(0, 18, 0))
lib.light("AREA", (-4, 42, 8), 900, (0.25, 0.9, 0.75), size=8, target=(0, 22, 0))
lib.haze((70, 70, 4), (0, 22, 2), 0.006, color=(0.5, 0.9, 0.85), anisotropy=0.4)
cam = lib.camera((-1.2, -5.4, 7.6), (0.3, 9.5, 0.0), lens=38, focus=16.0, aperture=0.35)
lib.render("circuit-city", samples=256, exposure=0.65, depth_range=(6.0, 45.0), aux_exact=True)
