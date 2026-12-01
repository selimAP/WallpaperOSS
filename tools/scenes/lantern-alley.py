"""A narrow alley on an autumn evening: plastered walls, doors, plants, an arch and paper lanterns."""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib
import streetkit as kit
from mathutils import Vector

scene = kit.start(63, sky_color=(0.045, 0.06, 0.16))
M = kit.M
kit.book_leathers()
ochre = lib.pbr("yellow_plaster", scale=0.55, tint=(0.55, 0.36, 0.18), bump=2.0)
rose = lib.pbr("yellow_plaster", scale=0.5, tint=(0.46, 0.2, 0.14), bump=2.0)
chalk = lib.pbr("painted_plaster_wall", scale=0.7, tint=(0.42, 0.38, 0.32), bump=2.0)
brick = lib.pbr("brick_wall_001", scale=0.6, tint=(0.5, 0.32, 0.24), bump=3.0)
green = kit.painted("green", (0.02, 0.09, 0.06), 0.4)
blue = kit.painted("blue", (0.025, 0.07, 0.13), 0.4)
brown = kit.painted("brown", (0.1, 0.045, 0.018), 0.4)
cream = kit.painted("cream", (0.5, 0.42, 0.3))
inner = lib.pbr("painted_plaster_wall", scale=0.7, tint=(0.6, 0.3, 0.13))
ivy = [lib.material(f"ivy{i}", c, rough=0.65) for i, c in enumerate(((0.02, 0.085, 0.015), (0.04, 0.12, 0.018),
                                                                      (0.3, 0.09, 0.01), (0.36, 0.17, 0.012)))]
HALF = 1.75
kit.ground(-7, 7, -9, 34, wet=True)

leaf_mesh = bpy.data.meshes.new("leaf")
outline = [(0.0, 0.0), (0.1, 0.2), (0.28, 0.36), (0.42, 0.3), (0.52, 0.46), (0.66, 0.26), (0.82, 0.24), (1.08, 0.0),
           (0.82, -0.24), (0.66, -0.26), (0.52, -0.46), (0.42, -0.3), (0.28, -0.36), (0.1, -0.2)]
leaf_mesh.from_pydata([(0.45, 0, 0)] + [(x, y, 0.09 * abs(y) + 0.03 * math.sin(x * 7)) for x, y in outline], [],
                      [(0, i + 1, (i + 1) % len(outline) + 1) for i in range(len(outline))])
leaf_meshes = []
for mat in ivy:
    data = leaf_mesh.copy()
    data.materials.append(mat)
    leaf_meshes.append(data)


def leaf(at, size, turn, tilt):
    obj = lib.link_object("leaf", random.choice(leaf_meshes))
    obj.location, obj.rotation_euler, obj.scale = at, (tilt, random.uniform(-0.7, 0.7), turn), (size, size, size)
    obj["mask_g"], obj["mask_b"] = 0.0, 0.0


def creeper(x, z0, z1, wide, amount):
    for _ in range(amount):
        t = random.random()
        at = (x + random.gauss(0, wide * (0.35 + 0.65 * t)), -0.04 - random.random() * 0.09, z0 + (z1 - z0) * t)
        leaf(at, random.uniform(0.045, 0.1), random.uniform(0, 6.3), random.uniform(0.9, 1.7))


def door(x, paint, high=2.25):
    lib.box((1.22, 0.16, high + 0.14), (x, -0.02, (high + 0.14) / 2), M["stone"], bevel=0.05)
    lib.box((0.94, 0.08, high), (x, -0.1, high / 2), paint, bevel=0.012)
    for k in (-2, -1, 0, 1, 2):
        lib.box((0.17, 0.03, high - 0.18), (x + k * 0.182, -0.145, high / 2), paint, bevel=0.01)
    lib.sphere((x + 0.3, -0.18, 1.05), 0.04, M["brass"], rings=10)
    lib.box((1.4, 0.45, 0.13), (x, -0.25, 0.06), M["stone"], bevel=0.03)


def house(width, wall, paint, kind):
    height = random.uniform(5.6, 7.4)
    if kind == "shop":
        kit.room(0.3, width - 0.25, 0.0, 1.8, 2.55, inner)
        kit.front(0.3, width - 0.25, 0.0, paint, door=None, top=2.35, riser=0.7, panes=4, board=0.42)
        kit.shelves(0.4, width - 0.35, 1.95, ("book", "jar", "cup"), levels=(0.9, 1.35, 1.8))
        kit.pendant((width / 2, 0.7, 1.95), 2.55, 40)
        lib.light("AREA", (width / 2, 0.9, 2.45), 26, (1.0, 0.58, 0.28), size=1.0, target=(width / 2, 0.6, 0))
        lib.box((width, 0.4, height - 2.8), (width / 2, 0.2, (height + 2.8) / 2), wall)
        for x in (0.15, width - 0.12):
            lib.box((0.3, 0.4, 2.8), (x, 0.2, 1.4), wall)
    else:
        lib.box((width, 0.4, height), (width / 2, 0.2, height / 2), wall)
        at = random.uniform(0.9, width - 0.9)
        door(at, paint)
        other = width - at
        if abs(other - at) > 1.2:
            kit.window(other, 1.55, 0.85, 1.2, 0.0, cream, lit=1.0 if random.random() < 0.6 else None, flowers=random.random() < 0.7)
        kit.wall_lantern(at + (0.85 if at < width / 2 else -0.85), -0.02, 2.2, 15)
    for x in [width * f for f in ((0.28, 0.72) if width > 2.8 else (0.5,))]:
        kit.window(x, 4.0, 0.82, 1.25, 0.0, cream, lit=1.5 if random.random() < 0.5 else None,
                   shutters=paint if random.random() < 0.6 else None, flowers=random.random() < 0.5)
    lib.box((width + 0.15, 0.62, 0.14), (width / 2, -0.12, height + 0.03), M["wood"], bevel=0.03)
    for k in range(int(width * 4)):  # roof tiles hanging over
        lib.tube((0.12 + k * 0.25, -0.42, height + 0.12), (0.12 + k * 0.25, 0.2, height + 0.42), 0.085,
                 lib.pbr("clay_roof_tiles_02", scale=1.0, tint=(0.5, 0.25, 0.18)) if k == 0 else bpy.data.materials["tile"], sides=10)
    lib.tube((width - 0.1, -0.08, 0.0), (width - 0.1, -0.08, height), 0.04, M["iron"], sides=8)
    if random.random() < 0.75:
        creeper(random.choice((0.35, width - 0.45)), 0.1, random.uniform(2.6, 5.0), 0.34, random.randint(800, 1600))
    for _ in range(random.randint(1, 3)):  # pots by the wall
        x = random.uniform(0.2, width - 0.2)
        if random.random() < 0.5:
            lib.model("planter_pot_clay", (x, -0.26, 0), height=random.uniform(0.28, 0.42))
            lib.model(random.choice(("potted_plant_02", "potted_plant_04")), (x, -0.26, 0.28), height=random.uniform(0.3, 0.6))
        else:
            lib.model(random.choice(("potted_plant_01", "potted_plant_04")), (x, -0.28, 0), height=random.uniform(0.45, 0.9))


tile = lib.pbr("clay_roof_tiles_02", scale=1.0, tint=(0.5, 0.25, 0.18))
tile.name = "tile"
for y, width, wall, paint, kind in ((-3.0, 4.6, ochre, green, "shop"), (1.6, 3.2, chalk, blue, "home"), (4.8, 3.8, rose, brown, "home"),
                                    (8.6, 3.4, brick, cream, "shop"), (12.0, 4.0, ochre, blue, "home"), (16.0, 5.0, chalk, green, "home")):
    kit.place(lambda: house(width, wall, paint, kind), (-HALF, y, 0), math.pi / 2)
for y, width, wall, paint, kind in ((-5.0, 5.4, rose, blue, "home"), (0.4, 3.6, brick, brown, "home"), (4.0, 4.2, ochre, blue, "shop"),
                                    (8.2, 3.5, chalk, green, "home"), (11.7, 4.3, rose, brown, "home"), (16.0, 5.0, ochre, blue, "shop")):
    kit.place(lambda: house(width, wall, paint, kind), (HALF, y + width, 0), -math.pi / 2)
# an arch over the way, steps and the little square behind it
for x in (-HALF + 0.35, HALF - 0.35):
    lib.box((0.7, 0.9, 2.7), (x, 18.2, 1.35), M["stone"], bevel=0.05)
for k in range(13):
    a = math.pi * (k + 0.5) / 13
    lib.box((0.34, 0.9, 0.5), (math.cos(a) * 1.3, 18.2, 2.45 + math.sin(a) * 1.15), M["stone"], rotation=(0, math.pi / 2 - a, 0), bevel=0.035)
lib.box((HALF * 2, 0.85, 2.0), (0, 18.25, 4.85), chalk)
creeper_holder = kit.place(lambda: creeper(0.0, 3.3, 5.6, 0.9, 1500), (0, 17.75, 0), 0.0)
for k in range(5):
    lib.box((HALF * 2, 0.5, 0.15), (0, 19.0 + k * 0.5, 0.075 + k * 0.15), M["stone"], bevel=0.02)
kit.place(lambda: house(7.0, ochre, green, "shop"), (-3.5, 27.0, 0.7), 0.0)
lib.model("street_lamp_01", (1.2, 23.5, 0.7), height=3.1)
kit.lamp((1.2, 23.5, 3.4), 90, size=0.1, radius=0.07)
lib.model("wine_barrel_01", (-1.32, 2.4, 0), height=0.8)
lib.model("potted_plant_04", (-1.32, 2.4, 0.78), height=0.45)
lib.model("wooden_crate_02", (1.35, -1.2, 0), rotation_z=0.4, height=0.42)
lib.model("planter_pot_clay", (-1.35, -2.0, 0), height=0.55)
lib.model("potted_plant_01", (-1.35, -2.0, 0.42), height=0.75)

# fallen leaves on the cobbles
for _ in range(2600):
    y = random.uniform(-7, 22)
    x = random.choice((-1, 1)) * (HALF - 0.12 - abs(random.gauss(0, 0.55)))
    if abs(x) < HALF:
        obj = lib.link_object("fallen", leaf_meshes[random.choice((2, 3))])
        s = random.uniform(0.05, 0.1)
        obj.location, obj.rotation_euler, obj.scale = (x, y, 0.012), (random.uniform(-0.2, 0.2), 0, random.uniform(0, 6.3)), (s, s, s)
        obj["mask_g"], obj["mask_b"] = 0.0, 1.0


def paper_lantern(x, y, rope_z, drop, size, colour, group):
    """Hangs on a short cord below a line; each one swings on its own."""
    before = set(bpy.context.scene.collection.objects)
    z = rope_z - drop - size
    shade = kit.glow(f"paper{group}", colour, 3.4)
    lib.tube((x, y, rope_z), (x, y, z + size), 0.004, M["iron"], sides=5)
    lib.sphere((x, y, z), size, shade, scale=(1, 1, 0.92), mask=(1, 0), rings=18)
    for k in range(-3, 4):
        h = k / 4.0
        r = size * math.sqrt(1 - h * h) * 1.006
        for i in range(24):
            a, b = i / 24 * math.tau, (i + 1) / 24 * math.tau
            lib.tube((x + math.cos(a) * r, y + math.sin(a) * r, z + h * size * 0.92),
                     (x + math.cos(b) * r, y + math.sin(b) * r, z + h * size * 0.92), size * 0.011, M["brass"], sides=4)
    for dz in (size * 0.92, -size * 0.92):
        lib.tube((x, y, z + dz - 0.02), (x, y, z + dz + 0.02), size * 0.34, M["iron"], sides=20)
    lib.tube((x, y, z - size * 0.92), (x, y, z - size * 1.5), size * 0.09, lib.material("tassel", (0.4, 0.02, 0.015), rough=0.8), size * 0.2, sides=10)
    kit.swinging(set(bpy.context.scene.collection.objects) - before, group)
    lamp = lib.light("POINT", (x, y, z), 20 * size / 0.2, colour, size=size)
    lamp.visible_camera = lamp.visible_glossy = lamp.visible_transmission = False
    return (x, y, rope_z)


pivots = []
warm = ((1.0, 0.3, 0.04), (1.0, 0.5, 0.1), (1.0, 0.16, 0.03))
group = 1
for y, z, places in ((0.6, 3.55, (-0.85, 0.75)), (4.6, 3.75, (-0.2,)), (7.6, 3.4, (-0.8, 0.7)), (13.0, 3.6, (0.35,))):
    previous = None
    for i in range(15):
        t = i / 14
        p = Vector((-HALF + 2 * HALF * t, y, z + 0.16 - math.sin(t * math.pi) * 0.16))
        if previous:
            lib.tube(previous, p, 0.007, M["iron"], sides=5)
        previous = p
    for x in places:
        t = (x + HALF) / (2 * HALF)
        rope = z + 0.16 - math.sin(t * math.pi) * 0.16
        pivots.append(paper_lantern(x, y, rope, random.uniform(0.1, 0.3), random.uniform(0.19, 0.25), warm[group % 3], group))
        group += 1

lib.light("AREA", (0, 5, 12), 300, (0.35, 0.48, 1.0), size=6, target=(0, 10, 0))
lib.light("AREA", (0.8, -8, 4.5), 45, (0.6, 0.65, 1.0), size=3, target=(0, 1, 1))
lib.haze((10, 42, 11), (0, 13, 5.5), 0.012, color=(0.9, 0.75, 0.7), anisotropy=0.4)
cam = lib.camera((0.25, -6.2, 1.7), (-0.05, 8.0, 2.15), lens=33, focus=9.0, aperture=2.4)
bpy.context.view_layer.update()
for i, p in enumerate(pivots):
    kit.screen(scene, cam, f"pivot{i}", p)
    kit.screen(scene, cam, f"low{i}", (p[0] + 0.3, p[1], p[2] - 0.85))
kit.finish(scene, "lantern-alley", 1.0, (4.0, 30.0))
