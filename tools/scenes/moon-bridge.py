"""An old stone arch bridge over a still pond under a full moon."""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector, noise

scene = lib.reset(seed=29)
lib.sky("rogland_clear_night", strength=0.14, camera_strength=0.34, rotation=math.radians(-100),
        tilt=math.radians(13), contrast=1.6, tint=(0.6, 0.78, 1.3))

Y, SPAN, RISE, WIDTH, THICK = 17.0, 9.0, 3.7, 3.2, 0.75


def deck(x):
    """Height of the walking surface."""
    t = x / (SPAN + 3.5)
    return 0.55 + (RISE + THICK - 0.35) * max(0.0, 1.0 - t * t) ** 1.25


def arch(x):
    """Underside of the arch."""
    return RISE * math.sqrt(max(0.0, 1.0 - (x / (SPAN * 0.74)) ** 2)) - 0.15 if abs(x) < SPAN * 0.74 else -1.0


stone = lib.pbr("rock_wall_08", scale=0.5, tint=(0.55, 0.5, 0.45), bump=5.0)
mossy = lib.pbr("rock_wall_08", scale=0.75, tint=(0.33, 0.36, 0.27), bump=5.0)
steps = 150
for front in (-1, 1):
    y = Y + front * WIDTH / 2
    verts, faces = [], []
    for i in range(steps + 1):
        x = -SPAN - 3.5 + i / steps * 2 * (SPAN + 3.5)
        verts += [(x, y, arch(x)), (x, y, deck(x))]
    faces = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(steps)]
    lib.mesh("side", verts, faces, stone)
for name, height, material in (("deck", deck, mossy), ("vault", arch, stone)):
    verts = []
    for i in range(steps + 1):
        x = -SPAN - 3.5 + i / steps * 2 * (SPAN + 3.5)
        verts += [(x, Y - WIDTH / 2, height(x)), (x, Y + WIDTH / 2, height(x))]
    lib.mesh(name, verts, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(steps)], material)
# the ring of wedge stones around the arch
for i in range(47):
    t = math.pi * (i + 0.5) / 47
    x, z = -math.cos(t) * SPAN * 0.74, math.sin(t) * RISE - 0.15
    slope = math.atan2(math.cos(t) * RISE, math.sin(t) * SPAN * 0.74)
    for front in (-1, 1):
        lib.box((0.37, 0.18, 0.62 * random.uniform(0.9, 1.08)), (x, Y + front * (WIDTH / 2 + 0.04), z + 0.22),
                stone, rotation=(0, slope, 0), bevel=0.04)
# parapets, coping stones and posts
for front in (-1, 1):
    y = Y + front * (WIDTH / 2 - 0.12)
    x = -SPAN - 3.3
    while x < SPAN + 3.3:
        a, b = Vector((x, y, deck(x))), Vector((x + 0.62, y, deck(x + 0.62)))
        angle = -math.atan2(b.z - a.z, b.x - a.x)
        mid = (a + b) / 2
        lib.box((0.6, 0.26, 0.17), mid + Vector((0, 0, 0.82 + random.uniform(-0.015, 0.015))), stone,
                rotation=(0, angle, 0), bevel=0.045)
        lib.box((0.2, 0.18, 0.74), mid + Vector((0, 0, 0.37)), stone, rotation=(0, angle, 0), bevel=0.035)
        x += 0.64
# stone lanterns along the bridge
glow = lib.material("paper glow", (1.0, 0.65, 0.3), emission=(1.0, 0.48, 0.13), strength=11)
lamps = []
for x in (-9.6, -5.4, 5.4, 9.6):
    base = Vector((x, Y - WIDTH / 2 + 0.12, deck(x) + 0.9))
    lib.box((0.34, 0.34, 0.12), base + Vector((0, 0, 0.06)), stone, bevel=0.03)
    lib.box((0.24, 0.24, 0.3), base + Vector((0, 0, 0.27)), glow, mask=(1, 0))
    for dx in (-0.13, 0.13):
        for dy in (-0.13, 0.13):
            lib.box((0.035, 0.035, 0.32), base + Vector((dx, dy, 0.28)), stone)
    lib.tube(base + Vector((0, 0, 0.44)), base + Vector((0, 0, 0.66)), 0.28, stone, 0.03, sides=4)
    lamp = lib.light("POINT", base + Vector((0, -0.35, 0.28)), 70, (1.0, 0.5, 0.16), size=0.12)
    lamp.visible_camera = False
    lamps.append(base + Vector((0, 0, 0.27)))

soil = lib.pbr("forrest_ground_01", scale=0.5, tint=(0.2, 0.3, 0.16))


def pond_bank(x, y):
    # open water around the middle, banks left and right and at the far end
    edge = max((abs(x - noise.noise(Vector((y * 0.07, 0, 1))) * 4) - 10.5) * 0.55, (y - 44) * 0.35)
    return min(3.5, max(-1.4, edge)) + noise.noise(Vector((x * 0.25, y * 0.25, 3))) * 0.5


lib.grid(90, 90, 420, 420, lambda x, y: pond_bank(x, y + 35), soil, (0, 35, 0))
water = lib.material("water", (0.002, 0.007, 0.009), rough=0.012, ior=1.33)
ripple, coords, bump = (water.node_tree.nodes.new(t) for t in ("ShaderNodeTexNoise", "ShaderNodeNewGeometry", "ShaderNodeBump"))
ripple.inputs["Scale"].default_value = 0.55
bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.05, 0.3
water.node_tree.links.new(coords.outputs["Position"], ripple.inputs["Vector"])
water.node_tree.links.new(ripple.outputs["Fac"], bump.inputs["Height"])
water.node_tree.links.new(bump.outputs[0], [n for n in water.node_tree.nodes if n.type == "BSDF_PRINCIPLED"][0].inputs["Normal"])
lib.box((60, 70, 0.1), (0, 30, 0.0), water, mask=(0, 1))

for _ in range(300):
    side = random.choice((-1, 1))
    y = random.uniform(2, 44)
    x = side * random.uniform(10.2, 14.5) + noise.noise(Vector((y * 0.07, 0, 1))) * 4
    lib.model(random.choice(("rock_moss_set_01", "rock_moss_set_02")), (x, y, max(0.0, pond_bank(x, y)) - 0.3),
              rotation_z=random.uniform(0, 6), scale=random.uniform(0.3, 1.1), only=random.randrange(6))
for _ in range(5000):
    side = random.choice((-1, 1))
    y = random.uniform(-2, 52)
    x = side * random.uniform(10.2, 24) + noise.noise(Vector((y * 0.07, 0, 1))) * 4
    z = pond_bank(x, y)
    if z > -0.1:
        lib.model("grass_medium_01", (x, y, z - 0.05), rotation_z=random.uniform(0, 6), scale=random.uniform(1.0, 2.8),
                  only=random.randrange(12))
for _ in range(120):
    side = random.choice((-1, 1))
    y = random.uniform(0, 40)
    x = side * random.uniform(11, 19)
    lib.model("fern_02", (x, y, pond_bank(x, y) - 0.05), rotation_z=random.uniform(0, 6), scale=random.uniform(0.8, 1.8),
              only=random.randrange(4))
for x, y, h, r in ((-15.5, 22, 9.5, 0.4), (16.5, 27, 11, 2.2), (-17, 7, 8, 4.0), (19, 11, 9, 1.1), (-14, 40, 8, 5.0),
                   (13, 46, 9, 3.0)):
    lib.model("jacaranda_tree", (x, y, pond_bank(x, y) - 0.4), rotation_z=r, height=h)
for i in range(420):
    x, y = random.uniform(-45, 45), random.uniform(47, 72)
    if abs(x) < 7 and random.random() < 0.8:
        continue
    lib.model("fir_tree_01", (x, y, pond_bank(x, y) - 0.5), rotation_z=random.uniform(0, 6),
              height=random.uniform(4, 10), only=random.choice((1, 2)))

moon_at = Vector((-15.0, 140.0, 46.0))
moon = lib.material("moon", (0.8, 0.82, 0.85), emission=(0.86, 0.9, 1.0), strength=5.5)
tree = moon.node_tree
bsdf = [n for n in tree.nodes if n.type == "BSDF_PRINCIPLED"][0]
grain, where, spread, product = (tree.nodes.new(t) for t in
                                 ("ShaderNodeTexNoise", "ShaderNodeNewGeometry", "ShaderNodeMapRange", "ShaderNodeMath"))
grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value = 0.34, 8.0
tree.links.new(where.outputs["Position"], grain.inputs["Vector"])
spread.inputs["From Min"].default_value, spread.inputs["From Max"].default_value = 0.4, 0.66
spread.inputs["To Min"].default_value, spread.inputs["To Max"].default_value = 1.8, 6.0
tree.links.new(grain.outputs["Fac"], spread.inputs["Value"])
tree.links.new(spread.outputs[0], bsdf.inputs["Emission Strength"])
lib.sphere(moon_at, 4.6, moon, mask=(1, 0), rings=40)
sun = lib.light("SUN", moon_at, 2.2, (0.55, 0.7, 1.0), target=(2, 10, 0))
sun.data.angle = math.radians(1.2)
lib.light("AREA", (6, -8, 9), 1100, (0.35, 0.5, 0.9), size=6, target=(0, 17, 2))
lib.haze((60, 70, 7), (0, 38, 2.4), 0.0075, color=(0.55, 0.72, 1.0), anisotropy=0.6)
cam = lib.camera((0.6, -6.5, 2.7), (0.0, 17.0, 4.3), lens=29)
cam.data.clip_end = 4000.0
bpy.context.view_layer.update()
for label, p in [("moon", moon_at)] + [(f"lamp{i}", p) for i, p in enumerate(lamps)] + [("waterline", Vector((0, 200, 0)))]:
    at = world_to_camera_view(scene, cam, p)
    print("RENDERED", label, round(at.x, 4), round(1 - at.y, 4))
lib.render("moon-bridge", samples=256, exposure=0.55, depth_range=(4.0, 80.0))
