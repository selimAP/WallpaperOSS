"""A window seat in an old cafe on a rainy evening: a laid table and a cushioned bench close by,
rain on the panes and a lane with lit shops running away into the distance.

The masks: g = lamps and flames, b = the window glass.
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
from mathutils import Matrix, Vector, noise

scene = kit.start(74)
M = kit.M
cafe.materials()
kit.book_leathers()
lib.sky("cobblestone_street_night", strength=0.28, rotation=math.radians(-70), tint=(0.5, 0.66, 1.0))
green = kit.painted("green", (0.014, 0.07, 0.052), 0.25)
red = kit.painted("red", (0.13, 0.014, 0.012), 0.3)
navy = kit.painted("navy", (0.022, 0.042, 0.095), 0.3)
cream = kit.painted("cream", (0.55, 0.45, 0.3), 0.35)
brick = lib.pbr("brick_wall_001", scale=0.55, tint=(0.45, 0.3, 0.25), rough_scale=0.55, relief=0.022)
plaster = lib.pbr("plastered_wall_04", scale=0.55, tint=(0.45, 0.32, 0.2), rough_scale=0.7, relief=0.008)
inner = lib.pbr("painted_plaster_wall", scale=0.7, tint=(0.62, 0.33, 0.16))
wall = lib.pbr("plastered_wall_04", scale=0.9, tint=(0.2, 0.09, 0.055), relief=0.006)
oak = lib.pbr("wood_table_worn", scale=1.0, tint=(0.82, 0.54, 0.31), rough_scale=0.45, relief=0.002)
frame = kit.painted("frame", (0.016, 0.012, 0.01), 0.22)

# ------------------------------------------------------------ the lane outside
kit.ground(-14, 14, 0.3, 40.0, wet=True)


def house(width, material, paint, goods, name):
    height = random.uniform(6.0, 7.8)
    door = (width - 1.25, width - 0.35)
    kit.room(0.2, width - 0.15, 0.0, 1.9, 2.75, inner)
    kit.front(0.2, width - 0.15, 0.0, paint, door=door, top=2.55, riser=0.55, panes=3, board=0.46)
    lib.text(name, (width / 2, -0.15, 2.78), 0.22, M["brass"], extrude=0.01)
    kit.shelves(0.35, door[0] - 0.1, 2.05, goods, levels=(0.9, 1.4, 1.9))
    kit.pendant((width * 0.35, 0.75, 2.05), 2.75, 85)
    cafe.side_shelves(0.2, 0.35, 1.95, 1, goods)
    cafe.side_shelves(width - 0.15, 0.35, 1.95, -1, goods)
    lib.light("AREA", (width / 2, 1.0, 2.65), 34, (1.0, 0.58, 0.28), size=1.3, target=(width / 2, 0.6, 0))
    kit.facade(0.0, width, 0.0, 3.1, height, material, 2, max(2, int(width / 1.5)), cream, lit_share=0.45, flowers=0.35, strength=2.2)
    kit.wall_lantern(0.05, -0.14, 2.3, 26)
    if random.random() < 0.6:
        kit.awning(0.25, door[0], -0.12, 2.5, 0.65, 0.25, random.choice((((0.2, 0.01, 0.012), (0.6, 0.5, 0.34)),
                                                                          ((0.01, 0.065, 0.048), (0.6, 0.5, 0.34)))), stripe=0.24)
    lib.box((width + 0.2, 0.5, 0.18), (width / 2, -0.05, height + 0.05), M["stone"], bevel=0.04)
    for _ in range(random.randint(1, 3)):
        x = random.uniform(0.3, width - 1.4)
        lib.model("planter_pot_clay", (x, -0.4, 0), height=0.3)
        cafe.bush((x, -0.4, 0.55), 0.22, 90, random.choice((None, (0.6, 0.03, 0.08), (0.75, 0.55, 0.05))), (0.025, 0.055))


LEFT, RIGHT = -3.3, 4.1
names = ("BAKERY", "BOOKS", "FLORIST", "TEA", "CLOCKS", "MAPS")
goods = (("loaf", "jar"), ("book",), ("jar", "cup"), ("cup", "jar", "bottle"), ("book", "cup"), ("book",))
y = 2.6
for i, (width, material, paint) in enumerate(((4.6, brick, green), (4.2, plaster, navy), (5.0, brick, red), (4.4, plaster, green), (5.5, brick, navy))):
    kit.place(lambda: house(width, material, paint, goods[i], names[i]), (LEFT, y, 0), math.pi / 2)
    y += width + 0.1
y = 3.4
for i, (width, material, paint) in enumerate(((4.3, plaster, red), (4.8, brick, green), (4.2, plaster, navy), (5.2, brick, red), (5.0, plaster, green))):
    kit.place(lambda: house(width, material, paint, goods[(i + 1) % 6], names[(i + 3) % 6]), (RIGHT, y + width, 0), -math.pi / 2)
    y += width + 0.1
kit.place(lambda: house(9.0, plaster, navy, ("book", "cup"), "STATION INN"), (-4.2, 29.0, 0), 0.0)
for x, y in ((-2.5, 4.6), (3.3, 9.5), (-2.5, 15.0), (3.3, 21.0)):
    lib.model("street_lamp_02", (x, y, 0), height=3.4)
    kit.lamp((x, y, 3.1), 80, (1.0, 0.6, 0.28), size=0.1, radius=0.06)
lib.model("painted_wooden_bench", (-2.5, 7.2, 0), rotation_z=math.pi / 2, height=0.85)
lib.model("wine_barrel_01", (3.45, 5.4, 0), height=0.85)
cafe.bush((3.45, 5.4, 1.15), 0.28, 140, (0.7, 0.04, 0.1))
cafe.chalk_sign((-1.7, 3.4, 0), 0.4, ["fresh", "bread"], 0.085)
cafe.litter(-2.8, 3.6, 0.6, 12.0, 220)
for y, z in ((6.0, 4.4), (12.0, 4.8), (19.0, 4.5)):  # strings of lights across the lane
    previous = None
    for i in range(29):
        t = i / 28
        p = Vector((LEFT + (RIGHT - LEFT) * t, y + math.sin(t * 3.14159) * 0.4, z - math.sin(t * math.pi) * 0.6))
        if previous:
            lib.tube(previous, p, 0.007, M["iron"], sides=4)
        previous = p
        if i % 2:
            lib.sphere(p - Vector((0, 0, 0.07)), 0.038, M["bulb"], scale=(1, 1, 1.35), mask=(1, 0), rings=6)
lib.light("AREA", (0.4, 6, 11), 520, (0.35, 0.5, 1.0), size=8, target=(0.4, 12, 0))
lib.haze((12, 34, 9), (0.4, 18.0, 4.5), 0.009, color=(0.62, 0.74, 1.0), anisotropy=0.45)

# ------------------------------------------------------------ the window
WX0, WX1, SILL, HEAD = -1.75, 2.05, 0.74, 2.78
for x in (WX0, -0.48, 0.79, WX1):
    lib.box((0.1 if x in (WX0, WX1) else 0.05, 0.11, HEAD - SILL), (x, 0.0, (HEAD + SILL) / 2), frame, bevel=0.012)
for z, h in ((SILL, 0.1), (2.2, 0.05), (HEAD, 0.11)):
    lib.box((WX1 - WX0 + 0.1, 0.11, h), ((WX0 + WX1) / 2, 0.0, z), frame, bevel=0.012)
for x0, x1 in ((WX0, -0.48), (-0.48, 0.79), (0.79, WX1)):  # small panes above the transom
    for k in (1, 2):
        lib.box((0.022, 0.07, HEAD - 2.2), (x0 + (x1 - x0) * k / 3, 0.0, (HEAD + 2.2) / 2), frame, bevel=0.004)
for x in (-0.48 - 0.06, 0.79 + 0.06):  # brass catches
    lib.box((0.025, 0.03, 0.11), (x, -0.07, 1.35), M["brass"], bevel=0.008)
glass = lib.mesh("window glass", [(WX0, 0.025, SILL), (WX1, 0.025, SILL), (WX1, 0.025, HEAD), (WX0, 0.025, HEAD)], [(0, 1, 2, 3)], M["pane"])
mark = lib.mesh("pane mark", [(WX0, 0.02, SILL), (WX1, 0.02, SILL), (WX1, 0.02, HEAD), (WX0, 0.02, HEAD)], [(0, 1, 2, 3)], M["soot"], mask=(0, 1))
mark["aux_only"], mark.hide_render = True, True
# rain on the pane: many beads, and trails of beads where drops have run
lib.droplets(2300, lambda: (random.uniform(WX0 + 0.05, WX1 - 0.05), -0.004 + 0.028, random.uniform(SILL + 0.05, 2.17)), (0.0009, 0.0065))
for _ in range(34):
    x, z = random.uniform(WX0 + 0.1, WX1 - 0.1), random.uniform(1.15, 2.1)
    for k in range(random.randint(8, 26)):
        x += random.uniform(-0.004, 0.004)
        lib.droplets(1, lambda: (x, 0.024, z - k * 0.018), (0.0022, 0.0042))
    lib.droplets(1, lambda: (x, 0.023, z - k * 0.018 - 0.022), (0.008, 0.011))
lib.box((WX1 - WX0 + 0.24, 0.3, 0.06), ((WX0 + WX1) / 2, -0.13, SILL - 0.045), oak, bevel=0.014)
# walls round the window and to the left
lib.box((0.9, 0.24, 3.4), (WX0 - 0.5, 0.05, 1.7), wall, bevel=0.02)
lib.box((1.6, 0.24, 3.4), (WX1 + 0.85, 0.05, 1.7), wall, bevel=0.02)
lib.box((WX1 - WX0 + 0.2, 0.24, 0.55), ((WX0 + WX1) / 2, 0.05, HEAD + 0.33), wall)
lib.box((WX1 - WX0 + 0.2, 0.2, SILL - 0.1), ((WX0 + WX1) / 2, 0.07, (SILL - 0.1) / 2), green, bevel=0.015)
LX = -2.35
lib.box((0.2, 4.4, 3.4), (LX - 0.1, -2.1, 1.7), wall)
lib.box((6.0, 5.0, 0.1), (0, -2.3, -0.05), lib.pbr("old_wooden_floor_02", scale=0.65, tint=(0.55, 0.35, 0.2), rough_scale=0.5))
lib.box((0.16, 4.4, 0.14), (-0.9, -2.1, 3.02), M["wood"], bevel=0.02)
lib.box((6.0, 0.16, 0.14), (0, -0.4, 3.02), M["wood"], bevel=0.02)
# shelves on the left wall, crowded with things
for z in (1.05, 1.52, 1.99, 2.45):
    lib.box((0.28, 1.5, 0.035), (LX + 0.15, -0.95, z), M["wood"], bevel=0.008)
    for end in (-1.6, -0.3):
        lib.tube((LX + 0.02, end, z - 0.2), (LX + 0.24, end, z - 0.02), 0.01, M["iron"], sides=6)
    y = -1.62
    while y < -0.3:
        kind = random.random()
        if kind < 0.45:
            for _ in range(random.randint(3, 8)):
                t, h = random.uniform(0.028, 0.055), random.uniform(0.18, 0.3)
                lib.box((0.19, t * 0.93, h), (LX + 0.14, y, z + 0.018 + h / 2), random.choice(M["books"]), bevel=0.004)
                lib.box((0.192, t * 0.95, 0.012), (LX + 0.14, y, z + 0.018 + h * 0.8), M["brass"])
                y += t
            y += 0.04
        else:
            name, high = random.choice((("ceramic_vase_01", 0.24), ("brass_pot_01", 0.15), ("ceramic_vase_03", 0.22), ("potted_plant_04", 0.26),
                                        ("brass_vase_01", 0.22), ("jug_01", 0.2), ("tea_set_01", 0.15)))
            lib.model(name, (LX + 0.15, y + 0.08, z + 0.018), rotation_z=random.uniform(0, 6), height=high,
                      **({"only": [random.randrange(3)]} if name == "tea_set_01" else {}))
            y += random.uniform(0.22, 0.3)
for y in (-1.45, -0.55):  # trailing plants
    cafe.bush((LX + 0.2, y, 2.62), 0.13, 90, None, (0.025, 0.05))
    for _ in range(5):
        px, py = LX + random.uniform(0.2, 0.32), y + random.uniform(-0.12, 0.12)
        cafe.ivy([(px, py, 2.55), (px + 0.03, py, 2.55 - random.uniform(0.35, 0.95))], 0.018, 34, 0.03, (0.022, 0.042))
lib.model("hanging_picture_frame_01", (LX + 0.03, -2.15, 1.75), rotation_z=math.pi / 2, height=0.55, ground=False)
lib.model("potted_plant_01", (-1.98, -0.42, 0.0), height=1.25)

# the bench along the window on the right, with cushions and a thrown blanket
lib.box((1.45, 0.62, 0.42), (1.42, -0.5, 0.23), green, bevel=0.02)
velvet = lib.material("velvet", (0.17, 0.014, 0.018), rough=0.9)
lib.box((1.42, 0.6, 0.13), (1.42, -0.5, 0.51), velvet, bevel=0.055)
lib.model("throw_pillows_01", (1.62, -0.3, 0.575), rotation_z=-0.25, height=0.38)
wool = lib.material("wool", (0.42, 0.31, 0.19), rough=1.0)
knit = wool.node_tree
shade = next(n for n in knit.nodes if n.type == "BSDF_PRINCIPLED")
shade.inputs["Sheen Weight"].default_value, shade.inputs["Sheen Roughness"].default_value = 0.8, 0.4
place_, loops, bump = (knit.nodes.new(t) for t in ("ShaderNodeNewGeometry", "ShaderNodeTexVoronoi", "ShaderNodeBump"))
loops.inputs["Scale"].default_value = 95.0
bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.9, 0.006
knit.links.new(place_.outputs["Position"], loops.inputs["Vector"])
knit.links.new(loops.outputs["Distance"], bump.inputs["Height"])
knit.links.new(bump.outputs[0], shade.inputs["Normal"])
verts, faces, cols, rows = [], [], 60, 48
for j in range(rows + 1):
    v = j / rows
    for i in range(cols + 1):
        u = i / cols
        over = max(0.0, v - 0.55)
        x = 0.74 + u * 0.55 + noise.noise(Vector((u * 5, v * 4, 2))) * 0.035
        y = -0.25 - min(v, 0.55) * 1.02 - noise.noise(Vector((u * 9, v * 7, 5))) * 0.02 - over * 0.05
        z = 0.595 - over * 0.85 + noise.noise(Vector((u * 6, v * 9, 9))) * 0.04 + abs(math.sin(u * 14 + v * 3)) * 0.012
        verts.append((x, y, z + 0.004 * ((i + j) % 2)))
for j in range(rows):
    for i in range(cols):
        a = j * (cols + 1) + i
        faces.append((a, a + 1, a + cols + 2, a + cols + 1))
lib.mesh("blanket", verts, faces, wool, smooth=False)
for i in range(70):  # fringe
    x = 0.75 + i * 0.0078
    lib.tube((x, -0.845, 0.2), (x + random.uniform(-0.01, 0.01), -0.855, 0.12), 0.0022, wool, sides=4)
velvet2 = lib.material("curtain velvet", (0.1, 0.01, 0.014), rough=0.85)
for side, x0 in ((-1, WX0), (1, WX1)):  # curtains tied back
    verts, faces, cols, rows = [], [], 44, 34
    for j in range(rows + 1):
        z = 0.08 + (2.98 - 0.08) * j / rows
        pinch = 1.0 - 0.58 * math.exp(-((z - 1.25) * 2.1) ** 2)
        for i in range(cols + 1):
            u = i / cols
            verts.append((x0 + side * (0.36 - 0.55 * (1 - u) * pinch), -0.17 + math.sin(u * 31 + z * 0.7) * 0.045 * (0.5 + 0.5 * pinch), z))
    for j in range(rows):
        for i in range(cols):
            a = j * (cols + 1) + i
            faces.append((a, a + 1, a + cols + 2, a + cols + 1))
    lib.mesh("curtain", verts, faces, velvet2, smooth=True)
    lib.tube((x0 + side * 0.36, -0.2, 1.25), (x0 + side * 0.05, -0.23, 1.25), 0.014, M["brass"], sides=8)
lib.tube((WX0 - 0.5, -0.18, 3.0), (WX1 + 0.5, -0.18, 3.0), 0.018, M["brass"], sides=10)
for k in range(30):  # a string of little lamps along the curtain rail
    x = WX0 - 0.1 + k * 0.13
    z = 2.93 - abs(math.sin(k * math.pi / 6)) * 0.11
    lib.sphere((x, -0.24, z), 0.011, M["bulb"], scale=(1, 1, 1.4), mask=(1, 0), rings=5)

# ------------------------------------------------------------ the table
T, CX, CY = 0.74, -0.32, -1.12
lib.tube((CX, CY, T - 0.045), (CX, CY, T), 0.66, oak, sides=96)
lib.tube((CX, CY, T - 0.075), (CX, CY, T - 0.045), 0.6, M["wood"], sides=96)
lib.tube((CX, CY, 0.0), (CX, CY, T - 0.07), 0.06, M["iron"], sides=20)
# a cup of coffee with a poured heart, on its saucer
cx, cy = -0.02, -1.14
lib.tube((cx, cy, T), (cx, cy, T + 0.006), 0.062, M["china"], 0.078, sides=48)
lib.tube((cx, cy, T + 0.006), (cx, cy, T + 0.03), 0.026, M["china"], 0.044, sides=48)
lib.tube((cx, cy, T + 0.03), (cx, cy, T + 0.075), 0.044, M["china"], 0.049, sides=48)
crema = lib.material("crema", (0.19, 0.075, 0.018), rough=0.22)
foam = lib.material("foam", (0.72, 0.56, 0.36), rough=0.45)
lib.tube((cx, cy, T + 0.07), (cx, cy, T + 0.0765), 0.046, crema, sides=48)
heart = []
for i in range(40):
    a = i / 40 * math.tau
    hx = 16 * math.sin(a) ** 3
    hy = 13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)
    heart.append((cx + hx * 0.0017, cy + hy * 0.0017 + 0.003, T + 0.0772))
lib.mesh("heart", heart, [tuple(range(40))], foam)
for k in range(18):  # the handle
    a, b = -1.5 + k * 0.17, -1.5 + (k + 1) * 0.17
    lib.tube((cx + 0.046 + math.cos(a) * 0.022, cy, T + 0.048 + math.sin(a) * 0.022),
             (cx + 0.046 + math.cos(b) * 0.022, cy, T + 0.048 + math.sin(b) * 0.022), 0.0048, M["china"], sides=10)
lib.tube((cx - 0.06, cy - 0.055, T + 0.008), (cx + 0.045, cy - 0.07, T + 0.008), 0.0028, M["chrome"], sides=8)
lib.sphere((cx - 0.065, cy - 0.054, T + 0.008), 0.011, M["chrome"], scale=(1.4, 0.9, 0.35), rings=10)
# plate with a croissant, and crumbs
lib.tube((0.19, -0.9, T), (0.19, -0.9, T + 0.01), 0.1, M["china"], 0.115, sides=48)
lib.model("croissant", (0.19, -0.9, T + 0.01), rotation_z=0.9, height=0.062)
for _ in range(90):
    lib.sphere((0.19 + random.gauss(0, 0.05), -0.9 + random.gauss(0, 0.045), T + 0.011), random.uniform(0.0008, 0.0028), M["bread"], rings=3)
# an open book with printed lines
paper = lib.material("book paper", (0.66, 0.57, 0.39), rough=0.85)
ink = lib.material("ink", (0.03, 0.022, 0.018), rough=0.7)
bx, by, turn = -0.45, -1.2, 0.2
across, down = Vector((math.cos(turn), math.sin(turn), 0)), Vector((-math.sin(turn), math.cos(turn), 0))
lib.box((0.42, 0.29, 0.012), (bx, by, T + 0.007), M["books"][3], rotation=(0, 0, turn), bevel=0.004)
for side in (-1, 1):
    def page(u, v, lift=0.0):
        z = T + 0.016 + 0.03 * math.sin(min(1.0, u * 1.15) * math.pi * 0.82) * (1 - u * 0.35) + lift
        return Vector((bx, by, 0)) + across * side * u * 0.195 + down * (v - 0.5) * 0.26 + Vector((0, 0, z))
    for layer in range(4):
        n = 24
        verts = [page(i / n, j, -layer * 0.0032) for i in range(n + 1) for j in (0, 1)]
        lib.mesh("page", verts, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)], paper, smooth=True)
    for row in range(17):
        v = 0.9 - row * 0.048
        u = 0.1
        while u < 0.9:
            word = min(random.uniform(0.03, 0.12), 0.9 - u)
            lib.tube(page(u, v, 0.0008), page(u + word, v, 0.0008), 0.0007, ink, sides=4)
            u += word + 0.022
# glasses lying beside the book
for dx in (-0.04, 0.04):
    bpy.ops.mesh.primitive_torus_add(major_radius=0.03, minor_radius=0.0022, location=(-0.17 + dx, -1.33, T + 0.006))
    ring = bpy.context.object
    ring.data.materials.append(M["brass"])
    ring["mask_g"], ring["mask_b"] = 0.0, 0.0
    lib.tube((-0.17 + dx - 0.028, -1.33, T + 0.007), (-0.17 + dx + 0.028, -1.33, T + 0.007), 0.0005, M["glass"], sides=3)
lib.tube((-0.185, -1.325, T + 0.007), (-0.155, -1.325, T + 0.007), 0.0018, M["brass"], sides=6)
for dx in (-1, 1):
    lib.tube((-0.17 + dx * 0.07, -1.33, T + 0.007), (-0.17 + dx * 0.055, -1.21, T + 0.004), 0.002, M["brass"], sides=6)
# a notebook and pencil, a small vase of dried flowers, the candle and a lamp
lib.box((0.15, 0.2, 0.018), (0.36, -1.22, T + 0.01), M["books"][2], rotation=(0, 0, -0.35), bevel=0.004)
lib.tube((0.28, -1.34, T + 0.006), (0.45, -1.28, T + 0.006), 0.0045, kit.painted("pencil", (0.65, 0.38, 0.03)), sides=6)
lib.model("antique_ceramic_vase_01", (-0.64, -0.84, T), height=0.19)
stalk = lib.material("stalk", (0.2, 0.12, 0.04), rough=0.9)
bud = lib.material("dried bloom", (0.45, 0.2, 0.12), rough=0.9)
for _ in range(34):
    top = Vector((-0.64 + random.gauss(0, 0.075), -0.84 + random.gauss(0, 0.06), T + random.uniform(0.28, 0.46)))
    lib.tube((-0.64, -0.84, T + 0.17), top, 0.0016, stalk, sides=4)
    for _ in range(random.randint(3, 9)):
        lib.sphere(top + Vector((random.gauss(0, 0.012), random.gauss(0, 0.012), random.gauss(0, 0.012))), random.uniform(0.004, 0.009),
                   random.choice((bud, stalk, M["bread"])), rings=3)
lib.model("brass_candleholders", (-0.24, -0.78, T), height=0.21, only=0)
kit.lamp((-0.24, -0.78, T + 0.235), 5.0, seen=False)  # the flame itself is live
lib.model("vintage_oil_lamp", (0.78, -0.36, 0.78), height=0.34)
kit.lamp((0.78, -0.42, 0.94), 4.0, radius=0.012)
kit.wall_lantern(LX + 0.02, -2.6, 1.9, 5)
kit.pendant((-1.25, -1.0, 2.62), 3.0, 30)
lib.light("AREA", (0.9, -2.4, 2.2), 24, (1.0, 0.62, 0.34), size=0.8, target=(-0.2, -1.0, 0.75))
lib.light("AREA", (-1.8, -1.6, 2.5), 24, (1.0, 0.66, 0.4), size=0.6, target=(LX, -0.9, 1.5))
lib.light("AREA", (0.2, 0.9, 2.5), 14, (0.4, 0.55, 1.0), size=1.6, target=(-0.2, -1.2, 0.7))

# lamps of the room only light it; in the window they would show as pale slabs
for obj in scene.collection.objects:
    if obj.type == "LIGHT" and obj.location.y < 0.95 and obj.data.type == "AREA":
        obj.visible_camera = obj.visible_glossy = obj.visible_transmission = False
cam = lib.camera((-0.62, -2.72, 1.5), (-0.02, 0.0, 1.06), lens=25, focus=2.1, aperture=4.5)
bpy.context.view_layer.update()
kit.screen(scene, cam, "cup", (cx, cy, T + 0.09))
kit.screen(scene, cam, "candle", (-0.24, -0.78, T + 0.235))
kit.screen(scene, cam, "oil", (0.78, -0.36, 0.95))
kit.finish(scene, "cafe-window", 0.95, (1.0, 18.0), samples=512)
lib.bloom("cafe-window", amount=0.45, threshold=0.78, radius=14)
