"""A second hand bookshop on a winter evening: full shelves, a counter under a lamp, snow outside.

The masks: g = lamps, b = the window glass.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib
import streetkit as kit
from mathutils import Vector

scene = kit.start(85, sky_color=(0.02, 0.04, 0.1))
M = kit.M
kit.book_leathers()
gilt = next(n for n in M["brass"].node_tree.nodes if n.type == "BSDF_PRINCIPLED")  # dull, or the spines glitter
gilt.inputs["Roughness"].default_value, gilt.inputs["Base Color"].default_value = 0.62, (0.34, 0.22, 0.08, 1)
green = kit.painted("green", (0.014, 0.065, 0.05), 0.34)
wall = lib.pbr("painted_plaster_wall", scale=0.8, tint=(0.07, 0.12, 0.1))
oak = lib.pbr("wood_table_worn", scale=0.8, tint=(0.7, 0.46, 0.28), rough_scale=0.7)
snow = lib.pbr("snow_02", scale=0.9, tint=(0.8, 0.85, 0.95))
paper = lib.material("pages", (0.55, 0.45, 0.28), rough=0.85)

lib.box((12, 9, 0.1), (0, -1.0, -0.05), M["floor"])
lib.box((12, 9, 0.1), (0, -1.0, 3.55), M["wood"])
for x in (-3.0, -1.0, 1.0, 3.0):
    lib.box((0.16, 9, 0.16), (x, -1.0, 3.42), M["wood"], bevel=0.02)
BACK = 3.2
# the back wall with the shop window on the left and tall shelves on the right
WX0, WX1, SILL, HEAD = -3.25, -0.75, 0.75, 2.75
lib.box((WX0 + 5.0, 0.2, 3.5), ((-5.0 + WX0) / 2, BACK + 0.1, 1.75), wall)
lib.box((5.0 - WX1, 0.2, 3.5), ((5.0 + WX1) / 2, BACK + 0.1, 1.75), wall)
lib.box((WX1 - WX0, 0.2, SILL), ((WX0 + WX1) / 2, BACK + 0.1, SILL / 2), green, bevel=0.02)
lib.box((WX1 - WX0, 0.2, 3.5 - HEAD), ((WX0 + WX1) / 2, BACK + 0.1, (3.5 + HEAD) / 2), wall)
for x in (WX0, -2.42, -1.58, WX1):
    lib.box((0.1 if x in (WX0, WX1) else 0.04, 0.09, HEAD - SILL), (x, BACK, (HEAD + SILL) / 2), green, bevel=0.01)
for z in (SILL, 1.45, 2.15, HEAD):
    lib.box((WX1 - WX0 + 0.1, 0.09, 0.09 if z in (SILL, HEAD) else 0.035), ((WX0 + WX1) / 2, BACK, z), green, bevel=0.01)
lib.box((WX1 - WX0 + 0.3, 0.5, 0.07), ((WX0 + WX1) / 2, BACK - 0.2, SILL - 0.02), oak, bevel=0.015)
pane = lib.mesh("pane", [(WX0, BACK + 0.02, SILL), (WX1, BACK + 0.02, SILL), (WX1, BACK + 0.02, HEAD), (WX0, BACK + 0.02, HEAD)],
                [(0, 1, 2, 3)], M["soot"], mask=(0, 1))
pane["aux_only"], pane.hide_render = True, True
# books displayed in the window
level = SILL + 0.02
for x, n in ((-2.95, 5), (-1.15, 4), (-2.55, 2)):
    z = level
    for _ in range(n):
        t = random.uniform(0.035, 0.065)
        a = random.uniform(-0.4, 0.4)
        lib.box((random.uniform(0.24, 0.32), 0.2, t), (x, BACK - 0.24, z + t / 2), random.choice(M["books"]), rotation=(0, 0, a), bevel=0.006)
        lib.box((0.22, 0.205, t * 0.65), (x + 0.012, BACK - 0.24, z + t / 2), paper, rotation=(0, 0, a))
        z += t
# outside: the lane in the snow
kit.ground(-9, 3, BACK + 0.25, BACK + 8.0, wet=False, snow=True)
other = kit.painted("dark red", (0.1, 0.014, 0.012), 0.4)
kit.room(-5.6, -0.8, BACK + 6.0, 1.5, 2.6, lib.pbr("yellow_plaster", scale=0.7, tint=(0.55, 0.3, 0.13)))
kit.front(-5.6, -0.8, BACK + 6.0, other, door=(-2.0, -1.0), top=2.45, panes=4, board=0.45)
kit.pendant((-3.8, BACK + 6.6, 1.9), 2.6, 140)
kit.facade(-7.0, 0.6, BACK + 5.98, 3.0, 6.0, lib.pbr("brick_wall_001", scale=0.55, tint=(0.46, 0.3, 0.26), bump=3.0), 1, 4,
           kit.painted("cream", (0.55, 0.45, 0.3)), lit_share=0.5)
lib.model("street_lamp_01", (-2.75, BACK + 2.6, 0), height=2.7)
kit.lamp((-2.75, BACK + 2.6, 2.39), 140, size=0.08, radius=0.05)
lib.model("fir_tree_01", (-1.25, BACK + 3.4, 0), height=2.2, only=2)
for _ in range(60):
    lib.sphere((random.uniform(-6, 0.5), BACK + random.uniform(0.5, 5.8), -0.03), random.uniform(0.1, 0.35), snow,
               scale=(1.4, 1.0, 0.4), rings=8)
lib.light("AREA", (-2.5, BACK + 2.0, 5.5), 420, (0.35, 0.5, 1.0), size=4, target=(-2.2, BACK + 1.0, 0))


def case(x0, x1, y, levels=(0.12, 0.55, 0.98, 1.41, 1.84, 2.27, 2.7), top=3.2):
    lib.box((x1 - x0, 0.03, top), ((x0 + x1) / 2, y - 0.01, top / 2), M["wood"])
    for x in (x0, x1):
        lib.box((0.06, 0.34, top), (x, y - 0.17, top / 2), M["wood"], bevel=0.012)
    lib.box((x1 - x0 + 0.12, 0.4, 0.08), ((x0 + x1) / 2, y - 0.19, top + 0.04), M["wood"], bevel=0.025)
    kit.shelves(x0 + 0.04, x1 - 0.04, y - 0.01, ("book",), levels=levels)


for x0, x1 in ((-0.55, 0.75), (0.81, 2.11), (2.17, 3.47), (3.53, 4.83)):
    case(x0, x1, BACK)
kit.place(lambda: [case(a, a + 1.3, 0.0) for a in (-2.8, -1.45)], (-4.35, 1.7, 0), math.radians(80))
lib.model("wooden_ladder_02", (1.75, BACK - 0.62, 0), rotation_z=0.0, height=2.5)

for x in (0.4, 2.6):  # warm lights washing over the shelves
    lib.light("AREA", (x, BACK - 1.3, 3.3), 26, (1.0, 0.62, 0.3), size=0.6, target=(x, BACK, 1.4))

# the counter with the till, a lamp and a pile of finds
lib.box((2.1, 0.7, 0.92), (1.9, 1.0, 0.46), green, bevel=0.03)
for k in range(3):
    lib.box((0.55, 0.03, 0.62), (1.25 + k * 0.65, 0.63, 0.46), green, bevel=0.03)
lib.box((2.28, 0.86, 0.065), (1.9, 1.0, 0.955), oak, bevel=0.016)
T = 0.99
lib.model("CashRegister_01", (2.45, 1.08, T), rotation_z=-0.25, height=0.4)
lib.model("vintage_oil_lamp", (1.12, 0.98, T), height=0.45)
kit.lamp((1.12, 0.98, T + 0.215), 30, radius=0.018)
for x, y, n in ((1.55, 0.86, 3), (1.92, 1.12, 5)):
    z = T
    for _ in range(n):
        t = random.uniform(0.035, 0.065)
        a = random.uniform(-0.35, 0.35)
        lib.box((0.28, 0.2, t), (x, y, z + t / 2), random.choice(M["books"]), rotation=(0, 0, a), bevel=0.006)
        lib.box((0.255, 0.205, t * 0.65), (x + 0.015, y, z + t / 2), paper, rotation=(0, 0, a))
        z += t
kit.table_setting((1.78, 0.78, T))
# an armchair and a little table to read at
lib.model("ArmChair_01", (-1.75, 1.35, 0), rotation_z=math.radians(38), height=1.08)
lib.model("round_wooden_table_01", (-0.75, 1.15, 0), height=0.62)
lib.model("brass_candleholders", (-0.68, 1.12, 0.62), height=0.24, only=0)
kit.lamp((-0.68, 1.12, 0.9), 4, seen=False)
kit.table_setting((-0.9, 1.05, 0.62))
for x, y, n in ((-3.0, 1.9, 9), (-2.75, 1.65, 5), (0.35, 2.5, 7), (3.45, 1.6, 11)):
    z = 0.0
    for _ in range(n):
        t = random.uniform(0.04, 0.075)
        a = random.uniform(-0.5, 0.5)
        lib.box((random.uniform(0.28, 0.36), 0.24, t), (x, y, z + t / 2), random.choice(M["books"]), rotation=(0, 0, a), bevel=0.006)
        z += t
lib.box((3.4, 2.2, 0.016), (-0.7, 0.6, 0.008), lib.material("rug", (0.13, 0.02, 0.016), rough=0.95), bevel=0.006)
lib.box((3.0, 1.8, 0.004), (-0.7, 0.6, 0.019), lib.material("rug field", (0.035, 0.03, 0.06), rough=0.95), bevel=0.002)
lib.model("potted_plant_01", (-3.55, 2.55, 0), height=1.3)
lib.model("potted_plant_04", (-1.95, BACK - 0.2, SILL + 0.02), height=0.3)

# the pendulum clock between window and shelves, its pendulum swings
cx, cz, cy = -0.28, 2.35, BACK - 0.42
lib.box((0.46, 0.18, 1.25), (cx, cy + 0.1, cz - 0.32), M["wood"], bevel=0.035)
lib.box((0.34, 0.02, 0.62), (cx, cy + 0.005, cz - 0.55), M["soot"], bevel=0.02)
lib.tube((cx, cy + 0.01, cz), (cx, cy - 0.025, cz), 0.19, M["brass"], sides=40)
lib.tube((cx, cy - 0.02, cz), (cx, cy - 0.035, cz), 0.16, lib.material("dial", (0.6, 0.52, 0.36), rough=0.35), sides=40)
for k in range(12):
    a = k / 12 * math.tau
    lib.box((0.008, 0.004, 0.025), (cx + math.sin(a) * 0.132, cy - 0.038, cz + math.cos(a) * 0.132), M["iron"], rotation=(0, a, 0))
for a, length, wide in ((-1.05, 0.075, 0.013), (1.1, 0.115, 0.008)):
    lib.box((wide, 0.004, length), (cx + math.sin(a) * length * 0.42, cy - 0.042, cz + math.cos(a) * length * 0.42), M["iron"], rotation=(0, a, 0))
old_brass = lib.material("old brass", (0.3, 0.19, 0.06), rough=0.55, metal=0.8)
before = set(scene.collection.objects)
lib.tube((cx, cy - 0.04, cz - 0.24), (cx, cy - 0.04, cz - 0.72), 0.006, old_brass, sides=8)
lib.tube((cx, cy - 0.055, cz - 0.74), (cx, cy - 0.03, cz - 0.74), 0.075, old_brass, sides=32)
kit.swinging(set(scene.collection.objects) - before, 1)
lib.box((0.5, 0.22, 0.08), (cx, cy + 0.09, cz + 0.33), M["wood"], bevel=0.025)

for x, y, z in ((1.9, 0.9, 2.35), (-0.9, 1.5, 2.55), (3.2, 2.2, 2.5)):
    kit.pendant((x, y, z), 3.5, 130)
kit.lamp((-3.6, 0.6, 2.6), 70, seen=False, size=0.3)
lib.light("AREA", (0.0, -3.0, 2.8), 80, (1.0, 0.7, 0.45), size=2.0, target=(0, 2, 1))
lib.haze((10, 7.5, 3.5), (0, -0.55, 1.75), 0.01, color=(1.0, 0.85, 0.68), anisotropy=0.35)

cam = lib.camera((0.0, -3.5, 1.62), (-0.12, 1.9, 1.4), lens=29, focus=4.8, aperture=1.8)
bpy.context.view_layer.update()
kit.screen(scene, cam, "pivot", (cx, cy - 0.04, cz - 0.24))
kit.screen(scene, cam, "bob", (cx, cy - 0.04, cz - 0.85))
kit.screen(scene, cam, "cup", (1.78, 0.78, T + 0.1))
kit.screen(scene, cam, "candle", (-0.68, 1.12, 0.89))
kit.finish(scene, "evening-bookshop", 0.85, (1.5, 14.0), samples=384)
