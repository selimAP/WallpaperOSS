"""A small library at night: walls of books, a burning fireplace, an armchair under a lamp and a
tall window with the rainy blue evening behind it.

The masks: g = lamps (1) and the hearth opening (0.5), b = window panes.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

scene = lib.reset(seed=19)
lib.sky(None, color=(0.004, 0.007, 0.018))
BACK, TOP = 3.0, 3.7
wood = lib.pbr("dark_wooden_planks", scale=0.9, tint=(0.42, 0.26, 0.16), rough_scale=0.7)
floor = lib.pbr("old_wooden_floor_02", scale=0.55, tint=(0.5, 0.33, 0.2), rough_scale=0.65)
plaster = lib.pbr("white_rough_plaster", scale=0.7, tint=(0.09, 0.13, 0.11))
brick = lib.pbr("brick_wall_02", scale=0.9, tint=(0.55, 0.42, 0.36), bump=3.0)
stone = lib.pbr("rock_wall_08", scale=0.9, tint=(0.62, 0.55, 0.48), bump=2.0)
soot = lib.material("soot", (0.006, 0.004, 0.003), rough=0.9)
brass = lib.material("brass", (0.62, 0.43, 0.16), rough=0.28, metal=1.0)
iron = lib.material("iron", (0.012, 0.011, 0.01), rough=0.45, metal=0.8)

lib.box((12, 11, 0.1), (0, -1.5, -0.05), floor)
lib.box((12, 11, 0.1), (0, -1.5, TOP + 0.05), plaster)
for x0, x1 in ((-5.2, 1.75), (3.35, 5.2)):
    lib.box((x1 - x0, 0.2, TOP), ((x0 + x1) / 2, BACK + 0.3, TOP / 2), plaster)
lib.box((1.6, 0.2, 0.55), (2.55, BACK + 0.3, 0.275), plaster)
lib.box((1.6, 0.2, TOP - 3.0), (2.55, BACK + 0.3, (TOP + 3.0) / 2), plaster)
for x in (-4.9, 4.9):
    lib.box((0.2, 11, TOP), (x, -1.5, TOP / 2), plaster)
for x in (-3.6, -1.2, 1.2, 3.6):  # ceiling beams
    lib.box((0.2, 9, 0.18), (x, -0.8, TOP - 0.09), wood, bevel=0.02)

# ------------------------------------------------------------------ books
leathers = []
for i, colour in enumerate(((0.19, 0.025, 0.018), (0.025, 0.075, 0.045), (0.018, 0.032, 0.085), (0.16, 0.085, 0.025),
                            (0.075, 0.045, 0.028), (0.3, 0.22, 0.12), (0.11, 0.02, 0.05), (0.012, 0.012, 0.014))):
    leathers.append(lib.material(f"leather{i}", colour, rough=0.48))
gilt = lib.material("gilt", (0.42, 0.28, 0.09), rough=0.46, metal=1.0)
paper = lib.material("pages", (0.55, 0.45, 0.29), rough=0.85)
volumes = []
for mat in leathers:
    for bands in (2, 3):
        obj = lib.box((1, 1, 1), (0, 0, 0), mat, name="volume")
        parts = [obj]
        for k in range(bands):
            z = -0.36 + 0.72 * (k + random.uniform(-0.1, 0.1)) / max(1, bands - 1)
            parts.append(lib.box((1.03, 1.03, 0.022), (0, 0, z), gilt, name="band"))
        for part in parts[1:]:
            part.select_set(True)
        parts[0].select_set(True)
        bpy.context.view_layer.objects.active = parts[0]
        bpy.ops.object.join()
        volumes.append(parts[0].data)
        bpy.data.objects.remove(parts[0])


def book(location, thick, deep, high, lean=0.0, mesh=None):
    obj = lib.link_object("book", mesh or random.choice(volumes))
    obj.matrix_world = (Matrix.Translation(Vector(location) + Vector((0, 0, high / 2)))
                        @ Matrix.Rotation(lean, 4, "Y") @ Matrix.Diagonal((thick, deep, high, 1)))
    obj["mask_g"], obj["mask_b"] = 0.0, 0.0


def shelf_row(x0, x1, y, z, room):
    x = x0 + 0.02
    while x < x1 - 0.08:
        kind = random.random()
        if kind < 0.045 and x < x1 - 0.4:  # a lying pile
            width, level = random.uniform(0.22, 0.3), z
            for _ in range(random.randint(2, 4)):
                thick = random.uniform(0.03, 0.06)
                obj = lib.link_object("book", random.choice(volumes))
                obj.matrix_world = (Matrix.Translation((x + width / 2 + random.uniform(-0.02, 0.02), y, level + thick / 2))
                                    @ Matrix.Rotation(math.pi / 2, 4, "Y")
                                    @ Matrix.Diagonal((thick, 0.2, width * random.uniform(0.8, 1.0), 1)))
                obj["mask_g"], obj["mask_b"] = 0.0, 0.0
                level += thick
            x += width + 0.03
            continue
        if kind < 0.075 and x < x1 - 0.35:  # an ornament in a gap
            which = random.choice(("ceramic_vase_02", "brass_vase_01", "pocket_watch", "seadogs_compass", None))
            if which:
                lib.model(which, (x + 0.13, y - 0.04, z), rotation_z=random.uniform(-0.5, 0.5),
                          height=random.uniform(0.18, min(0.3, room)) if "vase" in which else 0.06)
            x += 0.28
            continue
        run = random.randint(3, 11)
        high = random.uniform(0.62, 0.9) * room
        mesh = random.choice(volumes)
        thick = random.uniform(0.028, 0.062)
        matching = random.random() < 0.4  # a set of equal volumes
        for _ in range(run):
            if not matching:
                mesh, thick, high = random.choice(volumes), random.uniform(0.022, 0.07), random.uniform(0.6, 0.93) * room
            if x + thick > x1 - 0.02:
                break
            book((x + thick / 2, y + random.uniform(-0.012, 0.025), z), thick * 0.95, random.uniform(0.17, 0.23), high, 0.0, mesh)
            x += thick
        if random.random() < 0.18 and x < x1 - 0.16:
            lean = random.uniform(0.18, 0.34)
            book((x + math.sin(lean) * high * 0.5 + 0.02, y, z), 0.035, 0.2, high * 0.9, -lean)
            x += math.sin(lean) * high + 0.06


def bookcase(x0, x1, depth_y, top=TOP - 0.2, levels=(0.1, 0.5, 0.9, 1.33, 1.76, 2.19, 2.62, 3.05)):
    middle, wide = (x0 + x1) / 2, x1 - x0
    lib.box((wide, 0.03, top), (middle, depth_y + 0.17, top / 2), wood)
    for x in (x0, x1):
        lib.box((0.07, 0.36, top), (x, depth_y, top / 2), wood, bevel=0.012)
    lib.box((wide + 0.14, 0.42, 0.09), (middle, depth_y - 0.01, top + 0.045), wood, bevel=0.025)
    for i, z in enumerate(levels):
        if z >= top - 0.2:
            break
        lib.box((wide, 0.34, 0.035), (middle, depth_y, z - 0.0175), wood, bevel=0.006)
        room = min((levels[i + 1] if i + 1 < len(levels) else top) - z - 0.045, top - z - 0.03)
        shelf_row(x0 + 0.04, x1 - 0.04, depth_y - 0.02, z, room)


bookcase(-4.75, -3.45, BACK)
bookcase(-3.38, -2.12, BACK)
bookcase(0.28, 1.62, BACK)
bookcase(3.48, 4.8, BACK)
for x0, x1, levels in ((-2.05, 0.2, (2.19, 2.62, 3.05)),):
    bookcase_top = TOP - 0.2
    for i, z in enumerate(levels):
        lib.box((x1 - x0, 0.34, 0.035), ((x0 + x1) / 2, BACK, z - 0.018), wood, bevel=0.006)
        shelf_row(x0 + 0.04, x1 - 0.04, BACK - 0.02, z, 0.38)
    lib.box((x1 - x0 + 0.1, 0.42, 0.09), ((x0 + x1) / 2, BACK - 0.01, TOP - 0.15), wood, bevel=0.025)
# a side case at an angle, nearer to the viewer, gives depth on the left
before = set(scene.collection.objects)
bookcase(-0.75, 0.75, 0.0, top=2.75)
group = lib.link_object("sidecase", None)
for obj in set(scene.collection.objects) - before - {group}:
    obj.parent = group
group.location, group.rotation_euler = (-4.15, 1.35, 0), (0, 0, math.radians(62))

# ------------------------------------------------------------------ fireplace
FX, FY = -0.95, BACK - 0.12
lib.box((2.1, 0.18, 2.02), (FX, FY + 0.22, 1.01), brick)
for side in (-1, 1):
    lib.box((0.34, 0.46, 1.12), (FX + side * 0.8, FY - 0.04, 0.56), stone, bevel=0.025)
    lib.box((0.42, 0.52, 0.12), (FX + side * 0.8, FY - 0.05, 0.06), stone, bevel=0.02)
lib.box((1.94, 0.46, 0.3), (FX, FY - 0.04, 1.27), stone, bevel=0.03)
lib.box((2.2, 0.62, 0.09), (FX, FY - 0.08, 1.465), wood, bevel=0.025)
lib.box((1.28, 0.06, 1.12), (FX, FY + 0.12, 0.56), soot)
lib.box((1.5, 0.8, 0.07), (FX, FY - 0.38, 0.035), stone, bevel=0.015)
bark = lib.pbr("bark_brown_02", scale=2.0, tint=(0.35, 0.25, 0.17), bump=4.0)
ember = lib.material("ember", (0.05, 0.01, 0.0), rough=0.9, emission=(1.0, 0.2, 0.015), strength=7)
for a, b, r in (((-0.38, -0.02, 0.17), (0.34, -0.1, 0.19), 0.062), ((-0.3, -0.14, 0.14), (0.4, 0.04, 0.2), 0.055),
                ((-0.24, -0.08, 0.26), (0.22, -0.02, 0.3), 0.045)):
    lib.tube((FX + a[0], FY + a[1], a[2]), (FX + b[0], FY + b[1], b[2]), r, bark, r * 0.85, sides=14)
for _ in range(150):
    x, y = FX + random.gauss(0, 0.17), FY - 0.07 + random.gauss(0, 0.07)
    lib.sphere((x, y, 0.085 + random.uniform(0, 0.025)), random.uniform(0.008, 0.026),
               ember if random.random() < 0.5 else soot, scale=(1, 1, 0.6), rings=5)
for side in (-0.45, 0.45):  # fire dogs
    lib.tube((FX + side, FY - 0.28, 0.07), (FX + side, FY - 0.28, 0.33), 0.016, iron, sides=10)
    lib.sphere((FX + side, FY - 0.28, 0.35), 0.035, brass)
fire = lib.light("AREA", (FX, FY - 0.16, 0.42), 42, (1.0, 0.4, 0.08), size=0.55, target=(FX, FY - 2.0, 0.2))
fire.visible_camera = False
inner = lib.light("POINT", (FX, FY - 0.08, 0.52), 9, (1.0, 0.45, 0.1), size=0.12)
inner.visible_camera = False
hearth = lib.mesh("hearth", [(FX - 0.62, FY - 0.28, 0.07), (FX + 0.62, FY - 0.28, 0.07),
                             (FX + 0.62, FY - 0.28, 1.1), (FX - 0.62, FY - 0.28, 1.1)], [(0, 1, 2, 3)], soot, mask=(0.5, 0))
hearth["aux_only"], hearth.hide_render = True, True
# on the mantel
MANTEL = 1.51
lib.model("brass_vase_01", (FX - 0.82, FY - 0.12, MANTEL), height=0.3)
lib.model("vintage_oil_lamp", (FX + 0.76, FY - 0.12, MANTEL), height=0.4)
lib.light("POINT", (FX + 0.76, FY - 0.2, MANTEL + 0.2), 5, (1.0, 0.6, 0.25), size=0.03).visible_camera = False
lib.sphere((FX + 0.76, FY - 0.12, MANTEL + 0.19), 0.018, lib.material("wick", (1, 0.7, 0.3), emission=(1.0, 0.55, 0.18), strength=25),
           scale=(1, 1, 1.7), mask=(1, 0), rings=8)
for i, (x, h) in enumerate(((-0.52, 0.2), (-0.43, 0.15), (0.45, 0.17))):
    lib.tube((FX + x, FY - 0.15, MANTEL), (FX + x, FY - 0.15, MANTEL + h), 0.022,
             lib.material("wax", (0.75, 0.66, 0.46), rough=0.6, emission=(0.4, 0.2, 0.05), strength=0.15))
    lib.sphere((FX + x, FY - 0.15, MANTEL + h + 0.022), 0.009,
               lib.material("flame", (1, 0.7, 0.3), emission=(1.0, 0.5, 0.12), strength=35), scale=(1, 1, 2.2), mask=(1, 0), rings=8)
    lib.light("POINT", (FX + x, FY - 0.22, MANTEL + h + 0.03), 1.2, (1.0, 0.55, 0.2), size=0.01).visible_camera = False
# a clock above the mantel
dial = lib.material("dial", (0.5, 0.42, 0.28), rough=0.35)
for r, mat, d in ((0.31, brass, 0.0), (0.265, wood, -0.012), (0.235, dial, -0.022)):
    lib.tube((FX, FY + 0.12 + d, 1.97), (FX, FY + 0.09 + d, 1.97), r, mat, sides=64)
for k in range(12):
    a = k / 12 * math.tau
    lib.box((0.012, 0.006, 0.045 if k % 3 == 0 else 0.028), (FX + math.sin(a) * 0.195, FY + 0.064, 1.97 + math.cos(a) * 0.195),
            iron, rotation=(0, a, 0))
for a, length, wide in ((-1.05, 0.115, 0.017), (1.2, 0.165, 0.01)):
    lib.box((wide, 0.005, length), (FX + math.sin(a) * length * 0.42, FY + 0.058, 1.97 + math.cos(a) * length * 0.42), iron, rotation=(0, a, 0))
lib.sphere((FX, FY + 0.054, 1.97), 0.016, brass)

# ------------------------------------------------------------------ window with a seat
frame = lib.pbr("dark_wooden_planks", scale=1.4, tint=(0.3, 0.19, 0.12))
WX, WY = 2.55, BACK + 0.24
for x in (-0.8, -0.27, 0.27, 0.8):
    lib.box((0.09 if abs(x) > 0.7 else 0.035, 0.08, 2.45), (WX + x, WY, 1.775), frame, bevel=0.008)
for z in (0.55, 1.25, 1.95, 2.55, 3.0):
    lib.box((1.69, 0.08, 0.09 if z in (0.55, 3.0) else 0.035), (WX, WY, z), frame, bevel=0.008)
pane = lib.mesh("pane", [(WX - 0.8, WY + 0.02, 0.55), (WX + 0.8, WY + 0.02, 0.55), (WX + 0.8, WY + 0.02, 3.0),
                         (WX - 0.8, WY + 0.02, 3.0)], [(0, 1, 2, 3)], soot, mask=(0, 1))
pane["aux_only"], pane.hide_render = True, True
# the evening outside: dark garden trees in front of a blue sky
outside = lib.material("night", (0.0, 0.0, 0.0), emission=(0.02, 0.055, 0.13), strength=1.0)
lib.box((9, 0.05, 7), (WX, BACK + 5.5, 2.5), outside)
leaves = lib.material("leaf dark", (0.004, 0.011, 0.012), rough=0.8)
for x, y, s in ((1.2, 4.2, 2.6), (3.9, 4.6, 3.1), (2.2, 5.2, 1.9), (3.1, 4.0, 1.2)):
    lib.model("fir_tree_01", (WX + x - 2.55, BACK + y - 3.0 + 1.2, -0.4), rotation_z=x, height=s)
for x, z, power in ((1.75, 1.15, 30), (3.35, 0.9, 14)):
    lib.sphere((x, BACK + 3.9, z), 0.045, lib.material("far lamp", (1, 0.7, 0.4), emission=(1.0, 0.55, 0.2), strength=power),
               mask=(1, 0), rings=8)
lib.light("AREA", (WX, BACK + 1.2, 2.4), 38, (0.3, 0.48, 1.0), size=1.4, target=(WX - 0.8, 0.5, 0.4))
lib.box((1.75, 0.62, 0.09), (WX, BACK - 0.12, 0.5), wood, bevel=0.02)
cushion = lib.material("velvet", (0.12, 0.012, 0.018), rough=0.85)
lib.box((1.55, 0.52, 0.11), (WX, BACK - 0.14, 0.6), cushion, bevel=0.05)
for x, a, mat in ((-0.55, 0.18, leathers[1]), (0.58, -0.22, leathers[5])):
    lib.box((0.36, 0.13, 0.34), (WX + x, BACK + 0.04, 0.83), lib.material("pillow", tuple(mat.node_tree.nodes[1].inputs["Base Color"].default_value[:3]), rough=0.9),
            rotation=(-0.25, a, 0), bevel=0.065)
for side in (-1, 1):  # heavy curtains in folds
    verts, faces, columns, rows = [], [], 48, 24
    for j in range(rows + 1):
        z = 0.12 + (3.15 - 0.12) * j / rows
        pinch = 1.0 - 0.45 * math.exp(-((z - 1.15) * 2.2) ** 2)
        for i in range(columns + 1):
            u = i / columns
            x = WX + side * (1.12 - 0.42 * (1 - u) * pinch)
            verts.append((x, BACK - 0.02 + math.sin(u * 34) * 0.045 * (0.5 + 0.5 * pinch), z))
    for j in range(rows):
        for i in range(columns):
            a = j * (columns + 1) + i
            faces.append((a, a + 1, a + columns + 2, a + columns + 1))
    lib.mesh("curtain", verts, faces, cushion, smooth=True)
lib.tube((WX - 1.35, BACK - 0.05, 3.2), (WX + 1.35, BACK - 0.05, 3.2), 0.022, brass, sides=12)

# ------------------------------------------------------------------ furniture
rug = lib.material("rug", (0.11, 0.018, 0.014), rough=0.95)
tree = rug.node_tree
bsdf = [n for n in tree.nodes if n.type == "BSDF_PRINCIPLED"][0]
where, weave, mix, bump = (tree.nodes.new(t) for t in ("ShaderNodeNewGeometry", "ShaderNodeTexVoronoi", "ShaderNodeMix", "ShaderNodeBump"))
weave.inputs["Scale"].default_value = 9.0
mix.data_type = "RGBA"
mix.inputs[6].default_value, mix.inputs[7].default_value = (0.13, 0.016, 0.012, 1), (0.24, 0.13, 0.05, 1)
tree.links.new(where.outputs["Position"], weave.inputs["Vector"])
tree.links.new(weave.outputs["Distance"], mix.inputs[0])
tree.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.5, 0.01
tree.links.new(weave.outputs["Distance"], bump.inputs["Height"])
tree.links.new(bump.outputs[0], bsdf.inputs["Normal"])
lib.box((3.4, 2.4, 0.018), (-0.2, 0.75, 0.009), rug, bevel=0.006)
lib.box((3.05, 2.05, 0.004), (-0.2, 0.75, 0.02), lib.material("rug field", (0.045, 0.028, 0.05), rough=0.95), bevel=0.002)
lib.box((2.7, 1.7, 0.004), (-0.2, 0.75, 0.022), rug, bevel=0.002)

lib.model("ArmChair_01", (0.95, 1.05, 0.02), rotation_z=math.radians(-48), height=1.12)
lib.model("WoodenTable_01", (1.98, 0.75, 0.02), rotation_z=0.15, height=0.62)
lib.model("vintage_oil_lamp", (1.82, 0.86, 0.64), height=0.46)
lamp = lib.light("POINT", (1.78, 0.66, 0.98), 16, (1.0, 0.58, 0.22), size=0.05)
lamp.visible_camera = False
lib.sphere((1.82, 0.86, 0.855), 0.02, lib.material("wick2", (1, 0.7, 0.3), emission=(1.0, 0.55, 0.18), strength=30),
           scale=(1, 1, 1.7), mask=(1, 0), rings=8)
lib.model("tea_set_01", (2.1, 0.62, 0.64), rotation_z=0.7, height=0.12, only=[1])
lib.model("book_encyclopedia_set_01", (2.2, 0.9, 0.64), rotation_z=1.35, height=0.2, only=[2, 3])
lib.model("wooden_stool_01", (-2.2, 1.1, 0.0), height=0.5)
level = 0.5
for k in range(5):
    t = random.uniform(0.04, 0.07)
    obj = lib.link_object("book", random.choice(volumes))
    obj.matrix_world = (Matrix.Translation((-2.2 + random.uniform(-0.03, 0.03), 1.1, level + t / 2)) @ Matrix.Rotation(random.uniform(-0.4, 0.4), 4, "Z")
                        @ Matrix.Rotation(math.pi / 2, 4, "Y") @ Matrix.Diagonal((t, 0.23, 0.31, 1)))
    obj["mask_g"], obj["mask_b"] = 0.0, 0.0
    level += t
lib.model("vintage_grandfather_clock_01", (3.95, 2.35, 0), rotation_z=-0.25, height=2.25)
lib.model("potted_plant_01", (-2.75, 2.1, 0), height=1.15)
lib.model("potted_plant_04", (WX + 0.55, BACK - 0.2, 0.66), height=0.28)
lib.model("wicker_basket_01", (0.25, 2.3, 0), height=0.34)
for k in range(7):
    a = k * 0.9
    lib.tube((0.25 + math.cos(a) * 0.08 - 0.13, 2.3 + math.sin(a) * 0.08, 0.26 + (k % 3) * 0.045),
             (0.25 + math.cos(a) * 0.08 + 0.13, 2.28 + math.sin(a) * 0.06, 0.27 + (k % 3) * 0.045), 0.032, bark, sides=10)
lib.light("AREA", (-0.2, 0.9, 2.5), 7, (1.0, 0.62, 0.32), size=0.8, target=(FX, FY, 0.9))
lib.light("AREA", (-0.5, -3.2, 3.2), 14, (1.0, 0.72, 0.5), size=2.5, target=(0, 2, 0.8))
lib.light("AREA", (-3.4, 0.4, 3.3), 12, (1.0, 0.66, 0.38), size=0.5, target=(-3.6, 2.8, 1.2))
lib.light("AREA", (1.2, 1.4, 3.45), 9, (1.0, 0.7, 0.42), size=0.4, target=(0.9, 2.9, 1.6))
lib.haze((10, 7, 3.6), (0, 0.4, 1.8), 0.018, color=(1.0, 0.85, 0.7), anisotropy=0.35)

cam = lib.camera((0.05, -3.75, 1.52), (0.02, 1.6, 1.3), lens=29, focus=5.6, aperture=1.4)
bpy.context.view_layer.update()


def report(label, point):
    at = world_to_camera_view(scene, cam, Vector(point))
    print("RENDERED", label, round(at.x, 4), round(1 - at.y, 4))


report("fire-base", (FX, FY - 0.1, 0.17))
report("fire-top", (FX, FY - 0.1, 0.95))
report("fire-left", (FX - 0.45, FY - 0.1, 0.17))
report("fire-right", (FX + 0.45, FY - 0.1, 0.17))
report("cup", (2.1, 0.62, 0.76))
lib.render("cozy-library", samples=384, exposure=0.45, depth_range=(2.0, 9.5))
