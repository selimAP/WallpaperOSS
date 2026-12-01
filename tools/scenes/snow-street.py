"""A narrow old street on a snowy evening: a bakery and a cafe with warm windows, strings of lights."""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib
import streetkit as kit
from mathutils import Vector

scene = kit.start(52, sky_color=(0.05, 0.085, 0.2))
M = kit.M
kit.book_leathers()
red = kit.painted("red", (0.14, 0.014, 0.012), 0.35)
teal = kit.painted("teal", (0.015, 0.07, 0.08), 0.35)
navy = kit.painted("navy", (0.02, 0.035, 0.085), 0.35)
cream = kit.painted("cream", (0.55, 0.45, 0.3))
walls = [lib.pbr("brick_wall_001", scale=0.55, tint=(0.46, 0.3, 0.25), bump=3.0),
         lib.pbr("yellow_plaster", scale=0.5, tint=(0.45, 0.32, 0.2)),
         lib.pbr("painted_plaster_wall", scale=0.6, tint=(0.2, 0.28, 0.34)),
         lib.pbr("brick_wall_02", scale=0.7, tint=(0.34, 0.24, 0.22))]
inner = lib.pbr("painted_plaster_wall", scale=0.7, tint=(0.6, 0.32, 0.15))
snow = lib.pbr("snow_02", scale=0.9, tint=(0.85, 0.88, 0.95), bump=1.5)
HALF = 2.9
kit.ground(-9, 9, -10, 42, wet=False, snow=True)


def snow_ledge(x0, x1, y, z, deep=0.24):
    verts, faces, n = [], [], max(4, int((x1 - x0) * 14))
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        h = 0.05 + 0.035 * math.sin(x * 7.1) + 0.02 * math.sin(x * 17.0)
        verts += [(x, y - deep / 2, z), (x, y - deep * 0.3, z + h), (x, y + deep * 0.3, z + h * 1.15), (x, y + deep / 2, z)]
    for i in range(n):
        k = i * 4
        faces += [(k, k + 4, k + 5, k + 1), (k + 1, k + 5, k + 6, k + 2), (k + 2, k + 6, k + 7, k + 3)]
    lib.mesh("snow", verts, faces, snow, smooth=True)


def house(width, wall, paint, shop=None):
    """One house facing the viewer, from x = 0 to width."""
    height = random.uniform(6.3, 8.2)
    if shop:
        door = (width - 1.35, width - 0.35)
        kit.room(0.25, width - 0.2, 0.0, 2.3, 2.75, inner)
        kit.front(0.25, width - 0.2, 0.0, paint, door=door, top=2.6, panes=4, board=0.5)
        if shop == "bakery":
            kit.shelves(0.4, door[0] - 0.1, 2.45, ("loaf", "loaf", "jar"), levels=(0.95, 1.45, 1.95))
            lib.box((door[0] - 0.6, 0.55, 0.85), ((door[0] + 0.4) / 2, 0.65, 0.45), M["wood"], bevel=0.02)
            for i in range(11):
                x = 0.55 + i * (door[0] - 0.9) / 11
                lib.sphere((x, 0.6 + random.uniform(-0.1, 0.1), 0.95), 0.09, M["bread"], scale=(1.4, 0.9, 0.65), rings=10)
            lib.model("carrot_cake", (0.9, 0.5, 0.88), height=0.14)
            lib.model("strawberry_chocolate_cake", (1.7, 0.52, 0.88), height=0.15)
        else:
            kit.shelves(0.4, door[0] - 0.1, 2.45, ("cup", "jar", "bottle"), levels=(1.25, 1.7, 2.15))
            lib.model("round_wooden_table_01", (1.0, 0.85, 0.06), height=0.74)
            kit.table_setting((0.92, 0.8, 0.8))
            for side in (-1, 1):
                lib.model("dining_chair_02", (1.0 + side * 0.62, 0.95, 0.06), rotation_z=side * 1.5, height=0.92)
        for x in (0.95, (door[0] + 0.3) / 2 + 0.6):
            kit.pendant((x, 0.85, 2.05), 2.75, 45)
        lib.light("AREA", (width / 2, 1.2, 2.65), 48, (1.0, 0.6, 0.3), size=1.4, target=(width / 2, 0.8, 0))
        kit.wall_lantern(0.06, -0.14, 2.35, 14)
        snow_ledge(0.0, width, -0.12, 3.16, 0.34)
        base = 3.2
    else:
        lib.box((width, 0.4, 3.2), (width / 2, 0.2, 1.6), wall)
        door_x = random.choice((0.8, width - 0.8))
        lib.box((0.95, 0.12, 2.3), (door_x, -0.02, 1.15), paint, bevel=0.02)
        lib.box((1.2, 0.22, 0.14), (door_x, -0.05, 2.4), M["stone"], bevel=0.03)
        kit.window(width - door_x, 1.55, 1.0, 1.35, 0.0, cream, lit=0.9 if random.random() < 0.7 else None)
        snow_ledge(width - door_x - 0.65, width - door_x + 0.65, -0.12, 0.84)
        kit.wall_lantern(door_x - 0.75, -0.04, 2.1, 12)
        base = 3.2
    kit.facade(0.0, width, 0.0, base, height, wall, 2, max(2, int(width / 1.6)), cream, lit_share=0.5, strength=2.0)
    for r in range(2):
        columns, high = max(2, int(width / 1.6)), (height - base) / 2
        for c in range(columns):
            z = base + high * (r + 0.52) - min(1.35, high * 0.6) / 2 - 0.02
            snow_ledge(width / columns * (c + 0.5) - 0.55, width / columns * (c + 0.5) + 0.55, -0.12, z)
    lib.box((width + 0.2, 0.6, 0.18), (width / 2, -0.1, height + 0.05), M["stone"], bevel=0.04)
    snow_ledge(-0.1, width + 0.1, -0.12, height + 0.12, 0.6)


# left side: the houses face +x, their local x runs away from the viewer
for i, (y, width, wall, paint, shop) in enumerate(((-2.2, 5.0, 0, red, "bakery"), (2.9, 3.6, 2, teal, None), (6.6, 4.4, 1, navy, "cafe"),
                                                   (11.1, 4.0, 3, teal, None), (15.2, 5.0, 0, red, "cafe"), (20.3, 5.0, 2, navy, None),
                                                   (25.4, 6.0, 1, teal, None))):
    kit.place(lambda: house(width, walls[wall], paint, shop), (-HALF, y, 0), math.pi / 2)
# right side: facing -x, local x runs towards the viewer
for y, width, wall, paint, shop in ((-9.0, 8.0, 0, red, "cafe"), (-1.0, 3.6, 2, navy, None), (3.6, 4.5, 1, teal, "cafe"), (8.9, 5.2, 3, red, None),
                                    (13.4, 4.4, 0, navy, "bakery"), (18.6, 5.1, 2, red, None), (24.0, 5.3, 1, navy, None),
                                    (31.4, 7.3, 3, teal, None)):
    kit.place(lambda: house(width, walls[wall], paint, shop), (HALF, y + width, 0), -math.pi / 2)
# a dark wall behind the right row closes the narrow slits between houses of unequal height
lib.box((0.3, 40.0, 5.6), (HALF + 1.6, 14.0, 2.8), walls[3])
# the house which closes the street, with an arch and a clock
kit.place(lambda: house(9.0, walls[1], red), (-4.5, 33.0, 0), 0.0)
lib.tube((0, 32.85, 5.0), (0, 32.75, 5.0), 0.75, M["brass"], sides=48)
lib.tube((0, 32.76, 5.0), (0, 32.7, 5.0), 0.64, kit.glow("clock face", (1.0, 0.75, 0.4), 2.2), sides=48)
for angle, length in ((-1.0, 0.34), (1.25, 0.52)):
    lib.tube((0, 32.68, 5.0), (math.sin(angle) * length, 32.68, 5.0 + math.cos(angle) * length), 0.03, M["iron"], sides=6)

# strings of lights across the street
bulb = kit.glow("fairy", (1.0, 0.66, 0.3), 22)
cord = M["iron"]
for y, z in ((1.5, 4.55), (5.2, 4.9), (9.4, 4.4), (14.0, 4.8), (19.5, 4.5), (25.5, 4.7)):
    previous = None
    for i in range(25):
        t = i / 24
        p = Vector((-HALF + 2 * HALF * t, y + math.sin(t * 3.14159) * 0.3, z - math.sin(t * math.pi) * 0.55))
        if previous:
            lib.tube(previous, p, 0.006, cord, sides=4)
        previous = p
        if i % 2 == 1:
            lib.sphere(p - Vector((0, 0, 0.06)), 0.032, bulb, scale=(1, 1, 1.4), mask=(1, 0), rings=6)
    lib.light("POINT", (0, y, z - 0.8), 12, (1.0, 0.66, 0.34), size=1.2).visible_camera = False
for x, y in ((-1.9, 4.6), (2.0, 11.8), (-2.0, 19.0)):
    lib.model("street_lamp_01", (x, y, 0), height=3.4)
    kit.lamp((x, y, 3.0), 45, size=0.08, radius=0.06)
# in front: a sledge-high pile of snow, a bench, barrels and a small fir with lights
lib.model("painted_wooden_bench", (2.35, 0.6, 0.0), rotation_z=-math.pi / 2, height=0.85)
lib.model("wooden_barrels_01", (-2.45, -2.75, 0.0), height=0.9)
for x, y, h in ((2.45, 2.5, 2.1), (-2.45, 5.9, 1.7)):
    lib.model("fir_tree_01", (x, y, 0), height=h, only=2)
    for _ in range(60):
        t = random.random()
        a, r = random.uniform(0, 6.3), (1 - t) * h * 0.17
        lib.sphere((x + math.cos(a) * r, y + math.sin(a) * r, 0.35 + t * h * 0.8), 0.016, bulb, mask=(1, 0), rings=4)
for side in (-1, 1):
    for k in range(50):
        y = random.uniform(-6, 28)
        lib.sphere((side * (HALF - 0.15 - random.random() * 0.25), y, -0.03), random.uniform(0.15, 0.4), snow,
                   scale=(0.9, 1.7, random.uniform(0.28, 0.55)), rings=10)
# the hanging sign of the bakery
lib.tube((-HALF, 1.55, 3.0), (-HALF + 0.95, 1.55, 3.0), 0.018, M["iron"], sides=8)
lib.tube((-HALF, 1.55, 2.65), (-HALF + 0.7, 1.55, 3.0), 0.012, M["iron"], sides=8)
kit.sign_board(None, (-HALF + 0.66, 1.55, 3.0), "bread", red)

lib.light("AREA", (0, 4, 14), 520, (0.35, 0.5, 1.0), size=9, target=(0, 10, 0))
lib.light("AREA", (1.5, -8, 5), 90, (0.5, 0.65, 1.0), size=4, target=(0, 2, 1))
lib.haze((16, 48, 14), (0, 16, 7), 0.011, color=(0.62, 0.72, 1.0), anisotropy=0.4)
cam = lib.camera((0.35, -7.0, 1.85), (-0.1, 8.0, 2.55), lens=31, focus=11.0, aperture=3.0)
bpy.context.view_layer.update()
kit.screen(scene, cam, "pivot", (-HALF + 0.66, 1.55, 3.0))
kit.screen(scene, cam, "vanish", (0.0, 40.0, 1.85))
kit.finish(scene, "snow-street", 0.7, (4.0, 35.0))
