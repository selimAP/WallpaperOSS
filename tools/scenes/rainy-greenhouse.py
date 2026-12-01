"""An old glasshouse on a rainy afternoon: iron ribs, wet panes, a brick path and crowded plants on
benches, shelves and in beds, with hanging baskets in front (rendered separately so they can swing).

Masks: g = lamps, b = the glass panes.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib
import streetkit as kit
import cafekit as cafe
from mathutils import Vector, noise

scene = kit.start(131)
M = kit.M
cafe.materials()
lib.sky("glasshouse_sunset", strength=0.55, rotation=math.radians(100), tint=(0.7, 0.82, 0.95), contrast=0.95)

iron = kit.painted("glasshouse white", (0.42, 0.46, 0.4), 0.45)
brick = lib.pbr("patterned_brick_floor_02", scale=0.75, tint=(0.62, 0.45, 0.36), rough_scale=0.35, relief=0.014)
wallbrick = lib.pbr("brick_wall_001", scale=0.8, tint=(0.55, 0.36, 0.28), rough_scale=0.6, relief=0.02)
wood = lib.pbr("weathered_brown_planks", scale=1.0, tint=(0.55, 0.38, 0.24), rough_scale=0.55, relief=0.006)
soil = lib.pbr("forrest_ground_01", scale=1.6, tint=(0.3, 0.2, 0.13), relief=0.03)
terracotta = lib.pbr("terracotta_floor_tiles", scale=2.2, tint=(0.75, 0.38, 0.22), rough_scale=0.8)
W, EAVE, RIDGE, END = 3.4, 2.65, 4.5, 11.0

lib.box((2 * W + 6, END + 8, 0.2), (0, END / 2 - 2, -0.1), brick, mask=(0, 0))

# ------------------------------------------------------------ the frame of the house and its glass
panes = []


def pane(points, drops=0):
    obj = lib.mesh("glass pane", points, [(0, 1, 2, 3)], M["pane"], mask=(0, 1))
    panes.append(obj)
    if drops:
        a, b, c, d = (Vector(p) for p in points)
        normal = (b - a).cross(d - a).normalized()
        if normal.dot(Vector((0, 4, 1.5)) - a) < 0:
            normal = -normal

        def at():
            u, v = random.random(), random.random()
            return a.lerp(b, u).lerp(d.lerp(c, u), v) + normal * 0.004
        lib.droplets(drops, at, (0.0025, 0.011), squash=0.4)


def bar(a, b, r=0.022):
    lib.tube(a, b, r, iron, sides=8)


bays = [k * 1.1 for k in range(11)]
for i, y in enumerate(bays):
    for side in (-1, 1):
        bar((side * W, y, 0.75), (side * W, y, EAVE), 0.035)
        bar((side * W, y, EAVE), (0, y, RIDGE), 0.032)
    if i % 2 == 0:  # trusses with a tie and scrolls
        bar((-W, y, EAVE), (W, y, EAVE), 0.018)
        bar((0, y, EAVE), (0, y, RIDGE), 0.012)
        for side in (-1, 1):
            previous = None
            for k in range(25):
                t = k / 24
                a = t * math.pi * 1.7
                r = 0.34 * (1 - t * 0.7)
                p = Vector((side * (W - 0.42) + side * math.cos(a) * r, y, EAVE + 0.36 - math.sin(a) * r))
                if previous:
                    lib.tube(previous, p, 0.01, iron, sides=5)
                previous = p
for side in (-1, 1):
    for z in (0.75, 1.45, 2.15, EAVE):
        bar((side * W, 0, z), (side * W, END, z), 0.024 if z != EAVE else 0.045)
    for t in (0.33, 0.66):
        bar((side * W * (1 - t), 0, EAVE + (RIDGE - EAVE) * t), (side * W * (1 - t), END, EAVE + (RIDGE - EAVE) * t), 0.018)
    for i, y0 in enumerate(bays[:-1]):
        y1 = bays[i + 1]
        for k in range(1, 3):
            y = y0 + (y1 - y0) * k / 3
            bar((side * W, y, 0.75), (side * W, y, EAVE), 0.009)
            bar((side * W, y, EAVE), (0, y, RIDGE), 0.008)
        pane([(side * W, y0, 0.75), (side * W, y1, 0.75), (side * W, y1, EAVE), (side * W, y0, EAVE)], 420 if i < 5 else 90)
        pane([(side * W, y0, EAVE), (side * W, y1, EAVE), (0, y1, RIDGE), (0, y0, RIDGE)], 520 if i < 4 else 90)
    lib.box((0.26, END, 0.78), (side * (W + 0.02), END / 2, 0.37), wallbrick)
    lib.box((0.36, END, 0.06), (side * (W + 0.02), END / 2, 0.78), M["stone"], bevel=0.02)
bar((0, 0, RIDGE), (0, END, RIDGE), 0.05)
# the far gable with a double door and a fan light
for k in range(13):
    x = -W + k * 2 * W / 12
    top = EAVE + (RIDGE - EAVE) * (1 - abs(x) / W)
    bar((x, END, 0.75 if abs(x) > 1.0 else 0.0), (x, END, top), 0.02)
for z in (0.75, 1.5, 2.3, EAVE):
    bar((-W, END, z), (W, END, z), 0.026)
pane([(-W, END + 0.02, 0.0), (W, END + 0.02, 0.0), (W, END + 0.02, EAVE), (-W, END + 0.02, EAVE)], 500)
pane([(-W, END + 0.02, EAVE), (W, END + 0.02, EAVE), (0.01, END + 0.02, RIDGE), (-0.01, END + 0.02, RIDGE)], 150)
for k in range(12):
    a, b = math.pi * k / 12, math.pi * (k + 1) / 12
    bar((math.cos(a) * 1.1, END - 0.02, 2.3 + math.sin(a) * 0.9), (math.cos(b) * 1.1, END - 0.02, 2.3 + math.sin(b) * 0.9), 0.028)
for x in (-1.1, -0.04, 0.04, 1.1):
    bar((x, END - 0.02, 0.0), (x, END - 0.02, 2.3), 0.035)
for x in (-0.14, 0.14):
    lib.sphere((x, END - 0.08, 1.05), 0.035, M["brass"], rings=8)

# the garden beyond the glass
for _ in range(150):
    x = random.uniform(-16, 16)
    y = random.uniform(-3, 28)
    if abs(x) < W + 0.9 and y < END + 1.5:
        continue
    cafe.bush((x, y, random.uniform(0.3, 1.9)), random.uniform(0.6, 1.5), 130, None, (0.1, 0.24))
for x, y, h in ((-9, 15, 7), (8, 17, 8), (-12, 4, 6), (12, 7, 7), (-3, 22, 9), (4, 24, 7)):
    lib.model("fir_tree_01", (x, y, 0), height=h, rotation_z=x, only=2)
lib.box((80, 70, 0.1), (0, 20, -0.22), soil)

# ------------------------------------------------------------ plants
PLANTS = {"pachira_aquatica_01": (0.8, 1.7), "calathea_orbifolia_01": (0.45, 0.8), "anthurium_botany_01": (0.35, 0.7),
          "potted_plant_01": (0.6, 1.2), "potted_plant_02": (0.4, 0.8), "potted_plant_04": (0.22, 0.45), "fern_02": (0.3, 0.6),
          "shrub_04": (0.4, 0.9), "shrub_sorrel_01": (0.2, 0.4), "nettle_plant": (0.25, 0.55), "weed_plant_02": (0.25, 0.5),
          "periwinkle_plant": (0.2, 0.4), "flower_gazania": (0.18, 0.3), "flower_empodium": (0.18, 0.32),
          "flower_heliophila": (0.25, 0.5), "flower_ursinia": (0.2, 0.4)}
available = [n for n in PLANTS if (lib.CACHE / "models" / n / "model.gltf").exists()]
print("RENDERED plants available", len(available))


def plant(at, size=1.0, names=None, pot=True):
    name = random.choice([n for n in (names or available) if n in available])
    low, high = PLANTS[name]
    x, y, z = at
    height = random.uniform(low, high) * size
    own_pot = name.startswith(("potted_plant", "pachira"))
    if pot and not own_pot:
        r = max(0.06, min(0.22, height * 0.22))
        lib.tube((x, y, z), (x, y, z + r * 1.5), r * 0.72, terracotta, r, sides=28)
        lib.tube((x, y, z + r * 1.42), (x, y, z + r * 1.58), r * 1.06, terracotta, sides=28)
        lib.tube((x, y, z + r * 1.44), (x, y, z + r * 1.53), r * 0.9, soil, sides=20)
        z += r * 1.45
    parts = len(lib.parts_of(name))
    only = random.randrange(parts) if name.startswith(("flower", "fern", "grass", "nettle", "weed", "periwinkle", "shrub")) and parts > 1 else None
    lib.model(name, (x, y, z), rotation_z=random.uniform(0, 6.3), height=height, only=only)


small = ["potted_plant_04", "flower_gazania", "flower_empodium", "flower_ursinia", "shrub_sorrel_01", "periwinkle_plant", "fern_02", "potted_plant_02"]
big = ["pachira_aquatica_01", "potted_plant_01", "calathea_orbifolia_01", "anthurium_botany_01", "shrub_04", "fern_02"]
# slatted benches on both sides with small pots, larger plants beneath and behind
for side in (-1, 1):
    x = side * (W - 0.62)
    for k in range(7):
        lib.box((0.085, 7.6, 0.035), (x + (k - 3) * 0.105, 4.6, 0.78), wood, bevel=0.008)
    for y in (0.9, 2.8, 4.7, 6.6, 8.3):
        for dx in (-0.34, 0.34):
            lib.box((0.06, 0.06, 0.76), (x + dx, y, 0.38), wood, bevel=0.008)
    y = 0.95
    while y < 8.3:
        for dx in (-0.22, 0.17):
            if random.random() < 0.9:
                plant((x + dx * side * -1 + random.uniform(-0.05, 0.05), y + random.uniform(-0.1, 0.1), 0.8), 1.0, small)
        y += random.uniform(0.3, 0.44)
    for y in (1.2, 2.2, 3.6, 5.1, 6.2, 7.7, 9.0, 10.1):
        plant((side * (W - 0.55) + random.uniform(-0.2, 0.2), y, 0.0), random.uniform(0.75, 1.0), big if y > 8.4 else small)
    # a shelf higher up along the glass
    lib.box((0.3, 6.5, 0.03), (side * (W - 0.18), 5.0, 1.55), wood, bevel=0.006)
    y = 1.9
    while y < 8.2:
        plant((side * (W - 0.19), y, 1.565), 0.65, small)
        y += random.uniform(0.3, 0.5)
    # low beds at the foot of the benches, overflowing onto the path
    for _ in range(70):
        y = random.uniform(-0.3, 9.6)
        plant((side * random.uniform(1.45, 2.15), y, 0.0), random.uniform(0.7, 1.15),
              ["fern_02", "shrub_sorrel_01", "periwinkle_plant", "flower_gazania", "flower_heliophila", "nettle_plant", "weed_plant_02", "flower_ursinia"], pot=False)
# tall plants near the door and in the corners
for x, y, h in ((-2.35, 9.7, 2.4), (2.3, 10.0, 2.2), (-1.5, 10.5, 1.5), (1.55, 10.4, 1.7), (-2.85, 0.55, 1.9)):
    lib.model(random.choice(("pachira_aquatica_01", "potted_plant_01")), (x, y, 0), rotation_z=x * 3, height=h)
# bright flowering plants among the green
BLOOMS = ((0.75, 0.03, 0.09), (0.85, 0.45, 0.02), (0.8, 0.8, 0.75), (0.55, 0.1, 0.6), (0.85, 0.2, 0.35), (0.9, 0.65, 0.05))
for _ in range(46):
    side = random.choice((-1, 1))
    high = random.random() < 0.3
    y = random.uniform(0.9, 8.2) if not high else random.uniform(1.9, 8.0)
    x = side * (W - 0.19 if high else W - random.uniform(0.45, 0.85))
    z = 1.565 if high else 0.8
    r = random.uniform(0.09, 0.16)
    lib.tube((x, y, z), (x, y, z + r * 1.2), r * 0.6, terracotta, r * 0.82, sides=24)
    cafe.bush((x, y, z + r * 2.0), r * 1.25, int(r * 700), random.choice(BLOOMS), (0.02, 0.045))
for _ in range(34):
    side = random.choice((-1, 1))
    cafe.bush((side * random.uniform(1.6, 2.15), random.uniform(0.2, 8.5), random.uniform(0.18, 0.34)), random.uniform(0.18, 0.3), 90,
              random.choice(BLOOMS), (0.025, 0.05))
for y in (1.6, 4.2, 6.8):  # warm lamps low among the leaves
    for side in (-1, 1):
        kit.lamp((side * (W - 0.9), y, 0.45), 7, seen=False, size=0.15)

# climbers up the iron
for side in (-1, 1):
    for y in (2.2, 6.6, 8.8):
        cafe.ivy([(side * (W - 0.08), y, 0.8), (side * (W - 0.1), y + 0.12, 1.7), (side * (W - 0.06), y - 0.05, EAVE),
                  (side * (W - 0.9), y + 0.2, EAVE + 0.48), (side * (W - 1.7), y + 0.1, EAVE + 0.86)], 0.13, 600, 0.12, (0.045, 0.1))
# on the path: watering can, basket, a stool with seedlings, fallen petals
lib.model("watering_can_metal_01", (-1.18, 1.05, 0), rotation_z=0.7, height=0.34)
lib.model("wooden_bucket_01", (1.35, 0.55, 0), height=0.32)
lib.model("wooden_stool_01", (1.2, 2.3, 0), height=0.46)
lib.model("seeding_tray_01", (1.2, 2.3, 0.465), rotation_z=0.3, height=0.07)
lib.model("garden_hose_wall_mounted_01", (-W + 0.2, 8.95, 1.0), rotation_z=math.pi / 2, height=0.5)
cafe.litter(-1.3, 1.3, -1.5, 8.0, 150)
# a potting table close to the viewer
lib.box((1.2, 0.7, 0.06), (-2.05, 0.05, 0.82), wood, bevel=0.012)
for dx in (-0.54, 0.54):
    for dy in (-0.29, 0.29):
        lib.box((0.07, 0.07, 0.8), (-2.05 + dx, 0.05 + dy, 0.4), wood, bevel=0.008)
for dx, dy, s in ((-0.35, 0.12, 1.0), (-0.05, -0.12, 0.75), (0.32, 0.16, 0.9)):
    plant((-2.05 + dx, 0.05 + dy, 0.855), s, small)
lib.model("Lantern_01", (-1.62, -0.12, 0.855), height=0.34)
kit.lamp((-1.62, -0.12, 1.0), 12, radius=0.018)
for y, z in ((3.3, 2.75), (7.7, 2.75)):
    kit.pendant((0.0, y, z), RIDGE, 35)

# ------------------------------------------------------------ hanging baskets, each on its own layer
swing_points = []


def basket(x, y, rope_top, z, group, bloom):
    before = set(scene.collection.objects)
    cafe.hanging_basket((x, y, z), bloom)
    lib.tube((x, y, z + 0.42), (x, y, rope_top), 0.004, M["iron"], sides=5)
    for _ in range(3):
        a = random.uniform(0, 6.3)
        px, py = x + math.cos(a) * 0.14, y + math.sin(a) * 0.1
        cafe.ivy([(px, py, z), (px + random.uniform(-0.1, 0.1), py, z - random.uniform(0.4, 0.85))], 0.03, 70, 0.04, (0.03, 0.058), stem_radius=0.0025)
    kit.swinging(set(scene.collection.objects) - before, group)
    swing_points.append((x, y, rope_top, z - 0.8))


basket(-1.45, 0.9, EAVE + 1.1, 2.3, 1, (0.7, 0.06, 0.2))
basket(1.55, 1.7, EAVE + 1.0, 2.35, 2, None)
basket(0.75, 4.4, EAVE + 1.5, 2.65, 3, (0.75, 0.55, 0.05))

lib.light("AREA", (0, 5, 5.6), 190, (0.75, 0.85, 1.0), size=4, target=(0, 5, 0))
lib.light("AREA", (-5.5, 3, 3.5), 150, (1.0, 0.82, 0.6), size=3, target=(0, 4, 1))
lib.light("AREA", (0, -3.5, 2.8), 25, (0.85, 0.9, 1.0), size=2, target=(0, 2, 1))
lib.haze((2 * W - 0.1, END, 4.2), (0, END / 2, 2.1), 0.018, color=(0.9, 0.96, 1.0), anisotropy=0.5)
cam = lib.camera((0.12, -2.35, 1.75), (-0.05, 6.0, 1.75), lens=26, focus=5.0, aperture=3.5)
bpy.context.view_layer.update()
for i, (x, y, top, low) in enumerate(swing_points):
    kit.screen(scene, cam, f"pivot{i}", (x, y, top))
    kit.screen(scene, cam, f"low{i}", (x + 0.36, y, low))
kit.finish(scene, "rainy-greenhouse", 0.45, (2.0, 18.0), samples=384)
lib.bloom("rainy-greenhouse", amount=0.35, threshold=0.8, radius=14)
