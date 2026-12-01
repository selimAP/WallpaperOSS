"""A corner cafe on a rainy evening, seen at an angle so that the lane runs away to the right.

Everything is modelled: the room with its counter, vitrine, machine and tables, the shop front,
awning, pavement furniture and plants, the neighbours, and rain drops lying on the glass.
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
from mathutils import Vector

scene = kit.start(41)
M = kit.M
cafe.materials()
kit.book_leathers()
lib.sky("cobblestone_street_night", strength=0.22, rotation=math.radians(40), tint=(0.55, 0.7, 1.0))
green = kit.painted("green", (0.012, 0.062, 0.045), 0.22)
cream = kit.painted("cream", (0.55, 0.45, 0.3), 0.35)
blue = kit.painted("blue", (0.022, 0.04, 0.085), 0.3)
plum = kit.painted("plum", (0.075, 0.012, 0.028), 0.28)
brick = lib.pbr("brick_wall_001", scale=0.55, tint=(0.4, 0.27, 0.23), rough_scale=0.55, relief=0.022)
inner_brick = lib.pbr("brick_wall_001", scale=0.7, tint=(0.75, 0.42, 0.28), relief=0.018)
plaster = lib.pbr("plastered_wall_04", scale=0.55, tint=(0.4, 0.3, 0.2), rough_scale=0.7, relief=0.008)
inner = lib.pbr("painted_plaster_wall", scale=0.7, tint=(0.55, 0.3, 0.16), relief=0.004)
planks = lib.pbr("old_wooden_floor_02", scale=0.65, tint=(0.62, 0.4, 0.23), rough_scale=0.45, relief=0.004)
oak = lib.pbr("wood_table_worn", scale=0.9, tint=(0.72, 0.46, 0.27), rough_scale=0.5)

# ------------------------------------------------------------ street
kit.ground(-9, 22, -9.5, -1.75, wet=True)
cafe.sidewalk(-9, 22, -1.6, 0.05)
lib.model("water_manhole_cover", (0.9, -2.9, -0.005), height=0.02)
cafe.litter(-5.5, 7, -3.4, -0.1, 240, 0.095)
cafe.litter(-5.5, 7, -5.5, -1.8, 160, 0.004)

# ------------------------------------------------------------ the cafe
X0, X1, DOOR, W = -3.45, 2.75, (1.45, 2.6), 0.09
kit.room(X0, X1, 0.0, 4.2, 3.0, inner)
lib.box((X1 - X0, 4.2, 0.02), ((X0 + X1) / 2, 2.2, 0.07), planks)
lib.box((X1 - X0, 0.04, 3.0), ((X0 + X1) / 2, 4.26, 1.5), inner_brick)
kit.front(X0, X1, 0.0, green, door=DOOR, top=2.75, riser=0.6, panes=3, board=0.55)
lib.text("CAFÉ  LUMEN", (-0.5, -0.17, 3.03), 0.3, M["brass"], extrude=0.012)
kit.facade(-3.75, 3.1, -0.02, 3.4, 8.4, brick, 2, 4, cream, lit_share=0.5, flowers=0.0)
for x in (-2.9, -1.2, 0.55, 2.25):
    z = 3.4 + 2.5 * 0.52 - 0.78
    kit.flower_box((x, -0.22, z), 1.0)
    cafe.bush((x, -0.24, z + 0.15), 0.34, 150, random.choice(((0.5, 0.012, 0.02), (0.6, 0.25, 0.35), (0.7, 0.55, 0.3))), (0.025, 0.055))
# wainscot and ceiling beams
for x in (X0 + 0.05, X1 - 0.05):
    lib.box((0.05, 4.1, 1.05), (x, 2.2, 0.55), green, bevel=0.01)
    for k in range(7):
        lib.box((0.03, 0.46, 0.78), (x + (0.03 if x < 0 else -0.03), 0.55 + k * 0.58, 0.55), green, bevel=0.02)
for k in range(5):
    lib.box((X1 - X0, 0.14, 0.16), ((X0 + X1) / 2, 0.6 + k * 0.85, 2.92), M["wood"], bevel=0.02)
# the side wall which one sees through the right window: shelves, pictures and a warm lamp
for z, y0 in ((1.25, 1.2), (1.75, 1.6), (2.25, 1.0)):
    lib.box((0.22, 1.5, 0.035), (X1 - 0.12, y0 + 0.75, z), M["wood"], bevel=0.008)
    y = y0 + 0.1
    while y < y0 + 1.4:
        name, high = random.choice((("ceramic_vase_01", 0.24), ("brass_pot_01", 0.14), ("ceramic_vase_03", 0.22), ("potted_plant_04", 0.25),
                                    ("antique_ceramic_vase_01", 0.2), ("jug_01", 0.2), ("mantel_clock_01", 0.18)))
        lib.model(name, (X1 - 0.13, y, z + 0.018), rotation_z=random.uniform(0, 6), height=high)
        y += random.uniform(0.24, 0.34)
    cafe.ivy([(X1 - 0.2, y0 + 0.3, z), (X1 - 0.24, y0 + 0.35, z - 0.35)], 0.04, 60, 0.04, (0.022, 0.04))
for y, z in ((0.55, 1.5), (0.6, 2.15), (3.3, 1.7)):
    lib.model("fancy_picture_frame_02", (X1 - 0.04, y, z), rotation_z=-math.pi / 2, height=0.48, ground=False)
kit.wall_lantern(X1 - 0.06, 2.9, 2.35, 12)
lib.light("AREA", (1.7, 1.2, 2.7), 18, (1.0, 0.7, 0.42), size=0.7, target=(X1, 1.9, 1.5))

# the counter along the back with vitrine, machine and shelves
lib.box((3.5, 0.62, 0.98), (-1.15, 2.95, 0.55), M["wood"], bevel=0.02)
lib.box((3.66, 0.76, 0.055), (-1.15, 2.95, 1.07), M["marble"], bevel=0.012)
for k in range(15):
    lib.box((0.19, 0.035, 0.74), (-2.8 + k * 0.236, 2.62, 0.55), green, bevel=0.016)
lib.box((3.5, 0.04, 0.07), (-1.15, 2.58, 0.14), M["brass"], bevel=0.012)
cafe.pastry_case(-2.35, -1.05, 2.82, 1.1)
cafe.espresso_machine((-0.35, 3.0, 1.1))
lib.model("CashRegister_01", (-2.68, 2.9, 1.1), rotation_z=0.2, height=0.3)
lib.model("antique_ceramic_vase_01", (0.45, 2.8, 1.1), height=0.28)
cafe.bush((0.45, 2.8, 1.47), 0.15, 70, (0.75, 0.55, 0.1), (0.022, 0.04))
kit.shelves(-3.3, -0.95, 4.24, ("jar", "jar", "cup", "bottle"), levels=(1.35, 1.78, 2.21))
kit.shelves(0.95, 2.65, 4.24, ("book", "cup", "jar"), levels=(1.35, 1.78, 2.21))
cafe.wall_board((0.0, 4.2, 1.95), ["MENU", "espresso   2.4", "cappuccino   3.2", "hot cocoa   3.5", "apple pie   3.9"], 1.5, 1.05, 0.095)
for x, z, name, h in ((-3.36, 1.95, "fancy_picture_frame_01", 0.62), (2.68, 1.8, "hanging_picture_frame_01", 0.5), (2.68, 2.1, "hanging_picture_frame_02", 0.4)):
    lib.model(name, (x, 1.5 if x < 0 or z < 2 else 2.6, z), rotation_z=math.pi / 2 if x < 0 else -math.pi / 2, height=h, ground=False)
lib.model("mantel_clock_01", (-3.1, 4.05, 2.67), height=0.26)
for x in (-3.2, 2.45):
    lib.model("pachira_aquatica_01" if x > 0 else "calathea_orbifolia_01", (x, 3.6 if x > 0 else 0.55, 0.08), height=1.3 if x > 0 else 0.75)
lib.box((2.6, 1.7, 0.012), (-1.2, 1.35, 0.086), lib.material("rug", (0.16, 0.025, 0.018), rough=0.95), bevel=0.004)
lib.box((2.25, 1.35, 0.004), (-1.2, 1.35, 0.095), lib.material("rug field", (0.045, 0.032, 0.07), rough=0.95), bevel=0.001)
# window seats
lib.model("ArmChair_01", (-2.75, 1.35, 0.08), rotation_z=math.radians(68), height=1.02)
for x, y in ((-1.7, 1.05), (0.35, 1.25)):
    lib.model("round_wooden_table_01", (x, y, 0.08), height=0.72)
    kit.table_setting((x - 0.14, y - 0.1, 0.805))
    kit.table_setting((x + 0.2, y + 0.06, 0.805))
    cafe.cake((x + 0.02, y + 0.18, 0.8), 0.055, lib.material("sponge2", (0.35, 0.14, 0.03), rough=0.5), M["china"])
    lib.model("brass_candleholders", (x + 0.04, y - 0.16, 0.8), height=0.2, only=0)
    kit.lamp((x + 0.04, y - 0.16, 1.02), 3.5, radius=0.009)
    for side, turn in ((1, 1.7),) if x < -1 else ((-1, -1.35), (1, 1.5)):
        lib.model("WoodenChair_01", (x + side * 0.64, y + 0.12, 0.08), rotation_z=turn, height=0.92)
lib.model("coffee_table_round_01", (1.95, 2.2, 0.08), height=0.5)
lib.model("wine_bottles_01", (1.95, 2.2, 0.58), height=0.3)
lib.model("dining_chair_02", (1.35, 2.35, 0.08), rotation_z=-1.2, height=0.95)
lib.model("lantern_chandelier_01", (-0.7, 1.7, 2.45), height=0.55, ground=False)
kit.lamp((-0.7, 1.7, 2.1), 40, (1.0, 0.62, 0.3), size=0.18, seen=False)
for x, y, z in ((-2.5, 2.7, 2.1), (-1.55, 2.75, 2.15), (-0.6, 2.7, 2.1), (1.6, 1.5, 2.2), (-2.6, 0.7, 2.25)):
    kit.pendant((x, y, z), 2.92, 22)
for x, y in ((-2.0, 0.28), (0.95, 0.3), (1.0, 3.7)):
    cafe.hanging_basket((x, y, 2.2), None)
lib.light("AREA", (-0.6, 2.0, 2.78), 55, (1.0, 0.6, 0.3), size=2.4, target=(-0.6, 1.8, 0))
lib.light("AREA", (-1.2, 3.35, 1.9), 9, (1.0, 0.7, 0.42), size=0.5, target=(-1.2, 4.2, 1.5))
# rain on the glass
lib.droplets(1500, lambda: (random.uniform(X0 + 0.1, DOOR[0] - 0.1), 0.012, random.uniform(0.65, 2.7)), (0.0016, 0.0085))
lib.droplets(260, lambda: (random.uniform(DOOR[0] + 0.1, DOOR[1] - 0.1), 0.042, random.uniform(0.45, 2.65)), (0.0016, 0.007))
lib.text("OPEN", (DOOR[0] + 0.31, 0.075, 1.72), 0.12, kit.glow("neon open", (1.0, 0.22, 0.12), 9), extrude=0.006, mask=(1, 0))

# ------------------------------------------------------------ in front of the cafe
edge_z, edge_y = kit.awning(-3.55, 1.32, -0.14, 2.82, 1.15, 0.36, ((0.2, 0.01, 0.012), (0.6, 0.5, 0.34)), stripe=0.27)
kit.awning(1.38, 2.7, -0.14, 2.82, 0.55, 0.2, ((0.2, 0.01, 0.012), (0.6, 0.5, 0.34)), stripe=0.27)
for k in range(22):  # a string of bulbs under the valance
    x = -3.45 + k * 0.22
    z = edge_z - 0.02 - 0.05 * abs(math.sin(k * math.pi / 4))
    lib.sphere((x, edge_y + 0.1, z), 0.02, M["bulb"], scale=(1, 1, 1.35), mask=(1, 0), rings=7)
for x in (-2.6, -1.0, 0.6):
    spill = lib.light("POINT", (x, edge_y + 0.3, edge_z - 0.15), 5, (1.0, 0.62, 0.3), size=0.25)
    # unseen, also in the window: it would show there as a big pale disc
    spill.visible_camera = spill.visible_glossy = spill.visible_transmission = False
lib.model("outdoor_table_chair_set_01", (-2.15, -0.85, 0.09), rotation_z=0.35, height=0.9)
kit.table_setting((-2.22, -0.9, 0.82))
lib.model("Lantern_01", (-2.0, -0.78, 0.82), height=0.26)
kit.lamp((-2.0, -0.78, 0.93), 3.5, radius=0.012)
cafe.chalk_sign((0.75, -1.12, 0.09), -0.22, ["today", "fresh", "apple pie", "& cocoa"], 0.075)
for x, h, plant in ((1.17, 0.46, "shrub_sorrel_01"), (2.9, 0.55, "shrub_04")):
    lib.model("planter_pot_clay", (x, -0.34, 0.09), height=h)
    cafe.bush((x, -0.34, 0.09 + h + 0.28), 0.3, 260, (0.65, 0.1, 0.18) if x < 2 else None, (0.03, 0.065))
for i, x in enumerate((-1.1, -0.42, 0.28)):
    lib.model("planter_box_01", (x, -0.28, 0.09), height=0.27)
    cafe.bush((x, -0.28, 0.45), 0.22, 130, ((0.65, 0.45, 0.04), (0.55, 0.05, 0.3), (0.65, 0.45, 0.04))[i], (0.022, 0.045))
cafe.ivy([(-3.62, -0.12, 0.1), (-3.55, -0.14, 1.3), (-3.62, -0.14, 2.4), (-3.45, -0.14, 3.35), (-2.6, -0.16, 3.52), (-1.6, -0.14, 3.45)], 0.14, 1500, 0.12)
cafe.ivy([(3.02, -0.1, 0.1), (3.1, -0.12, 1.5), (2.95, -0.12, 2.9), (3.05, -0.12, 4.4), (2.5, -0.12, 5.1)], 0.12, 800, 0.1)
cafe.hanging_basket((3.28, -0.45, 2.0), (0.7, 0.05, 0.1))
kit.wall_lantern(-3.66, -0.18, 2.3, 22)
kit.wall_lantern(2.93, -0.18, 2.2, 24)
lib.model("wine_barrel_01", (-3.95, -0.55, 0.09), height=0.85)
lib.model("potted_plant_02", (-3.95, -0.55, 0.92), height=0.5)
kit.bracket(3.1, 0.0, -0.8, 4.3)
kit.sign_board(None, (3.1, -0.8, 4.3), "cup", green)
for k in range(6):
    kit.lamp((-2.9 + k * 0.96, -0.46, 3.38), 2.2, radius=0.015)
    lib.tube((-2.9 + k * 0.96, -0.2, 3.42), (-2.9 + k * 0.96, -0.46, 3.4), 0.007, M["iron"], sides=6)

# ------------------------------------------------------------ neighbours running away to the right
def shop(x0, width, paint, wall, name, goods, awn):
    x1 = x0 + width
    door = (x1 - 1.3, x1 - 0.35)
    kit.room(x0 + 0.2, x1 - 0.15, 0.12, 2.4, 2.75, inner)
    kit.front(x0 + 0.2, x1 - 0.15, 0.12, paint, door=door, top=2.6, riser=0.6, panes=3, board=0.5)
    lib.text(name, ((x0 + x1) / 2, -0.04, 2.86), 0.24, M["brass"], extrude=0.01)
    kit.shelves(x0 + 0.35, door[0] - 0.1, 2.55, goods, levels=(1.05, 1.5, 1.95))
    kit.pendant((x0 + width * 0.35, 0.9, 2.1), 2.75, 45)
    cafe.side_shelves(x0 + 0.2, 0.9, 2.4, 1, goods)
    cafe.side_shelves(x1 - 0.15, 0.9, 2.4, -1, goods)
    # the window display, close behind the glass
    for level, depth in ((0.42, 0.42), (0.72, 0.68)):
        lib.box((door[0] - x0 - 0.5, 0.26, level), ((x0 + 0.35 + door[0] - 0.15) / 2, depth, level / 2), M["wood"], bevel=0.012)
        x = x0 + 0.5
        while x < door[0] - 0.35:
            if name == "FLORIST":
                lib.model("planter_pot_clay", (x, depth, level), height=0.17)
                cafe.bush((x, depth, level + 0.34), random.uniform(0.15, 0.24), 110, random.choice(
                    ((0.75, 0.03, 0.08), (0.8, 0.55, 0.03), (0.5, 0.2, 0.65), (0.85, 0.8, 0.75), (0.8, 0.2, 0.35))), (0.022, 0.045))
                x += random.uniform(0.34, 0.46)
            elif name == "BOOKS":
                z = level
                for _ in range(random.randint(2, 6)):
                    t = random.uniform(0.035, 0.065)
                    lib.box((random.uniform(0.2, 0.3), 0.2, t), (x, depth, z + t / 2), random.choice(M["books"]),
                            rotation=(0, 0, random.uniform(-0.4, 0.4)), bevel=0.006)
                    z += t
                x += random.uniform(0.32, 0.45)
            elif name == "BAKERY":
                lib.sphere((x, depth, level + 0.07), 0.085, M["bread"], scale=(random.uniform(1.0, 1.6), 0.9, 0.7), rings=14)
                x += random.uniform(0.24, 0.34)
            else:
                lib.model("tea_set_01", (x, depth, level), rotation_z=random.uniform(0, 6), height=0.18, only=[random.randrange(3)])
                x += random.uniform(0.26, 0.36)
    show = lib.light("AREA", (x0 + width * 0.4, 0.28, 2.2), 12, (1.0, 0.82, 0.62), size=1.4, target=(x0 + width * 0.4, 0.7, 0.5))
    lib.light("AREA", (x0 + width / 2, 1.3, 2.68), 30, (1.0, 0.62, 0.34), size=1.4, target=(x0 + width / 2, 0.8, 0))
    kit.facade(x0, x1, 0.1, 3.2, 8.0, wall, 2, 3, cream, lit_share=0.35, shutters=paint, flowers=0.3, strength=1.8)
    lib.droplets(350, lambda: (random.uniform(x0 + 0.3, door[0] - 0.1), 0.132, random.uniform(0.65, 2.55)), (0.002, 0.008))
    kit.wall_lantern(x0 + 0.04, -0.02, 2.25, 20)
    if awn:
        kit.awning(x0 + 0.25, door[0], -0.02, 2.68, 0.8, 0.28, awn, stripe=0.25)


shop(3.2, 3.9, plum, plaster, "FLORIST", ("jar", "cup"), ((0.01, 0.06, 0.045), (0.6, 0.5, 0.34)))
for x, h in ((3.7, 0.5), (4.25, 0.75), (4.8, 0.42), (5.2, 0.62), (4.5, 0.25), (5.55, 0.35)):
    y = random.uniform(-0.75, -0.22)
    lib.model("wooden_bucket_01" if h > 0.4 else "planter_pot_clay", (x, y, 0.09), height=0.28)
    cafe.bush((x, y, 0.42 + h * 0.25), 0.2 + h * 0.12, 120, random.choice(((0.7, 0.04, 0.08), (0.75, 0.5, 0.03), (0.55, 0.25, 0.6), (0.8, 0.75, 0.7))), (0.025, 0.05))
shop(7.2, 4.4, blue, brick, "BOOKS", ("book",), None)
shop(11.7, 4.4, green, plaster, "BAKERY", ("loaf", "jar"), ((0.2, 0.01, 0.012), (0.6, 0.5, 0.34)))
shop(16.2, 4.8, plum, brick, "TEA", ("cup", "jar"), None)
for x in (6.4, 12.6, 19.5):
    lib.model("street_lamp_02", (x, -1.35, 0.09), height=3.6)
    kit.lamp((x, -1.35, 3.3), 90, (1.0, 0.62, 0.3), size=0.12, radius=0.07)
lib.model("painted_wooden_bench", (8.9, -0.4, 0.09), rotation_z=0.0, height=0.82)
lib.model("metal_trash_can", (6.75, -0.35, 0.09), height=0.75)
# left of the cafe
kit.facade(-8.8, -3.8, 0.12, 0.1, 8.0, plaster, 3, 3, blue, lit_share=0.3, shutters=blue, flowers=0.3, strength=1.5)
lib.model("utility_box_01", (-4.35, 0.06, 1.0), height=0.55)
# lights which only shape the night
lib.light("AREA", (-3.0, -6.0, 6.5), 90, (0.35, 0.5, 1.0), size=5, target=(0, 0, 1))
lib.light("AREA", (9.0, -4.5, 5.0), 110, (0.45, 0.6, 1.0), size=4, target=(7, 0, 1))
kit.lamp((-5.2, -2.6, 3.4), 60, (1.0, 0.62, 0.32), size=0.2, seen=False)
lib.haze((34, 10, 9), (6.0, -4.6, 4.5), 0.007, color=(0.65, 0.75, 1.0), anisotropy=0.55)

cam = lib.camera((-3.75, -5.7, 1.62), (0.35, 0.35, 1.72), lens=30, focus=6.4, aperture=2.2)
bpy.context.view_layer.update()
for label, point in (("pivot", (3.1, -0.8, 4.3)), ("sign-low", (3.1, -0.8, 3.45)), ("edge-left", (-3.5, edge_y, edge_z)),
                     ("edge-right", (1.3, edge_y, edge_z)), ("foot-left", (-3.5, edge_y, 0.1)), ("foot-right", (1.3, edge_y, 0.1)),
                     ("cup", (-2.22, -0.9, 0.9)), ("candle", (-2.0, -0.78, 0.93))):
    kit.screen(scene, cam, label, point)
kit.finish(scene, "rainy-cafe", 0.75, (2.5, 22.0), samples=384)
lib.bloom("rainy-cafe", amount=0.5, threshold=0.78, radius=14)
