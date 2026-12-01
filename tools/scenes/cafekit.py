"""Details for cafe and street scenes: espresso machine, pastry case, ivy, chalkboards, sidewalks."""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib
import streetkit as kit
from mathutils import Vector


def materials():
    M = kit.M
    M["chrome"] = lib.material("chrome", (0.75, 0.76, 0.78), rough=0.08, metal=1.0)
    M["steel"] = lib.material("brushed steel", (0.45, 0.46, 0.48), rough=0.32, metal=1.0)
    M["black"] = lib.material("black lacquer", (0.006, 0.006, 0.007), rough=0.2)
    M["glass"] = lib.material("clear glass", (0.95, 0.98, 1.0), rough=0.02, transmission=1.0, ior=1.45)
    M["beans"] = lib.material("beans", (0.055, 0.018, 0.006), rough=0.35)
    M["chalkboard"] = lib.material("slate", (0.008, 0.012, 0.011), rough=0.6)
    M["chalk"] = lib.material("chalk", (0.75, 0.76, 0.72), rough=0.95, emission=(0.75, 0.76, 0.72), strength=0.12)
    M["marble"] = marble()
    M["leaf"] = [lib.material(f"ivy leaf{i}", c, rough=0.38) for i, c in enumerate(
        ((0.016, 0.075, 0.012), (0.03, 0.11, 0.018), (0.055, 0.14, 0.02), (0.012, 0.05, 0.012)))]
    outline = [(0.0, 0.0), (0.12, 0.22), (0.3, 0.38), (0.44, 0.28), (0.58, 0.42), (0.72, 0.24), (0.86, 0.18), (1.08, 0.0),
               (0.86, -0.18), (0.72, -0.24), (0.58, -0.42), (0.44, -0.28), (0.3, -0.38), (0.12, -0.22)]
    M["leaves"] = []
    for mat in M["leaf"]:
        data = bpy.data.meshes.new("leaf")
        data.from_pydata([(0.45, 0, 0)] + [(x, y, 0.12 * abs(y) + 0.04 * math.sin(x * 6)) for x, y in outline], [],
                         [(0, i + 1, (i + 1) % len(outline) + 1) for i in range(len(outline))])
        data.materials.append(mat)
        for polygon in data.polygons:
            polygon.use_smooth = True
        M["leaves"].append(data)


def marble():
    mat = lib.material("marble", (0.6, 0.58, 0.54), rough=0.09)
    tree = mat.node_tree
    bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    where, veins, mix, ramp = (tree.nodes.new(t) for t in ("ShaderNodeNewGeometry", "ShaderNodeTexNoise", "ShaderNodeMix", "ShaderNodeMapRange"))
    veins.inputs["Scale"].default_value, veins.inputs["Detail"].default_value, veins.inputs["Distortion"].default_value = 2.4, 9.0, 2.2
    tree.links.new(where.outputs["Position"], veins.inputs["Vector"])
    ramp.inputs["From Min"].default_value, ramp.inputs["From Max"].default_value = 0.46, 0.56
    tree.links.new(veins.outputs["Fac"], ramp.inputs["Value"])
    mix.data_type = "RGBA"
    mix.inputs[6].default_value, mix.inputs[7].default_value = (0.66, 0.63, 0.58, 1), (0.16, 0.15, 0.15, 1)
    tree.links.new(ramp.outputs[0], mix.inputs[0])
    tree.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    return mat


def leaf(at, size, turn=None, tilt=None):
    obj = lib.link_object("leaf", random.choice(kit.M["leaves"]))
    obj.location, obj.scale = at, (size, size, size)
    obj.rotation_euler = (random.uniform(0.7, 1.8) if tilt is None else tilt, random.uniform(-0.8, 0.8),
                          random.uniform(0, 6.3) if turn is None else turn)
    obj["mask_g"], obj["mask_b"] = 0.0, 0.0
    return obj


def ivy(path, spread, amount, depth=0.08, size=(0.035, 0.085), stem_radius=0.012):
    """A climbing plant: stems along the path, leaves crowding round them."""
    stem = kit.M["wood"] if stem_radius > 0.006 else kit.M["leaf"][0]
    points = [Vector(p) for p in path]
    for a, b in zip(points, points[1:]):
        lib.tube(a, b, stem_radius, stem, stem_radius * 0.66, sides=6)
    for _ in range(amount):
        i = random.randrange(len(points) - 1)
        p = points[i].lerp(points[i + 1], random.random())
        leaf(p + Vector((random.gauss(0, spread), -random.random() * depth, random.gauss(0, spread))), random.uniform(*size))


def bush(at, radius, amount, bloom=None, size=(0.03, 0.07)):
    centre = Vector(at)
    for _ in range(amount):
        d = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized() * radius * random.random() ** 0.35
        d.z *= 0.75
        leaf(centre + d, random.uniform(*size), tilt=random.uniform(-0.9, 0.9))
    if bloom:
        mat = lib.material("petals", bloom, rough=0.5, emission=bloom, strength=0.03)
        for _ in range(amount // 7):
            d = Vector((random.gauss(0, 1), random.gauss(0, 1) - 0.4, abs(random.gauss(0, 1)))).normalized() * radius * random.uniform(0.75, 1.05)
            for k in range(5):
                a = k / 5 * math.tau
                lib.sphere(centre + d + Vector((math.cos(a) * 0.016, -0.004, math.sin(a) * 0.016)), 0.015, mat, scale=(1, 0.35, 1), rings=4)
            lib.sphere(centre + d - Vector((0, 0.012, 0)), 0.008, kit.M["brass"], rings=4)


def hanging_basket(at, bloom):
    x, y, z = at
    lib.tube((x, y, z - 0.16), (x, y, z), 0.16, kit.M["iron"], 0.07, sides=20)
    for k in range(3):
        a = k / 3 * math.tau
        lib.tube((x + math.cos(a) * 0.07, y + math.sin(a) * 0.07, z), (x, y, z + 0.42), 0.004, kit.M["iron"], sides=4)
    bush((x, y, z + 0.06), 0.22, 150, bloom)
    for _ in range(5):
        a, r = random.uniform(0, 6.3), random.uniform(0.08, 0.17)
        px, py = x + math.cos(a) * r, y + math.sin(a) * r
        ivy([(px, py, z - 0.02), (px * 1.0, py - 0.02, z - random.uniform(0.25, 0.6))], 0.025, 46, 0.04, (0.028, 0.05), stem_radius=0.0025)


def chalk_sign(at, turn, lines, size=0.07):
    """An A-frame pavement board with chalk writing."""
    def build():
        for side, lean in ((-1, 0.16), (1, -0.16)):
            lib.box((0.56, 0.035, 0.92), (0, side * 0.085, 0.45), kit.M["wood"], rotation=(side * 0.18, 0, 0), bevel=0.012)
        lib.box((0.46, 0.006, 0.72), (0, -0.108, 0.49), kit.M["chalkboard"], rotation=(-0.18, 0, 0))
        for i, line in enumerate(lines):
            z = 0.72 - i * size * 1.55
            lib.text(line, (0, -0.116 - (0.49 - z) * 0.178 * 0 - (z - 0.49) * -0.18 * 1.0, z), size, kit.M["chalk"],
                     rotation=(math.pi / 2 - 0.18, 0, 0), extrude=0.001)
    return kit.place(build, at, turn)


def wall_board(at, lines, wide, high, size):
    x, y, z = at
    lib.box((wide + 0.08, 0.03, high + 0.08), (x, y, z), kit.M["wood"], bevel=0.012)
    lib.box((wide, 0.012, high), (x, y - 0.015, z), kit.M["chalkboard"])
    for i, line in enumerate(lines):
        lib.text(line, (x, y - 0.025, z + high * 0.38 - i * size * 1.5), size if i else size * 1.3, kit.M["chalk"], extrude=0.001)


def espresso_machine(at):
    x, y, z = at
    M = kit.M
    lib.box((0.72, 0.42, 0.32), (x, y, z + 0.27), M["chrome"], bevel=0.06)
    lib.box((0.66, 0.06, 0.11), (x, y - 0.22, z + 0.36), M["black"], bevel=0.02)
    lib.box((0.74, 0.44, 0.04), (x, y, z + 0.45), M["steel"], bevel=0.012)
    for dx in (-0.2, 0.2):
        lib.tube((x + dx, y - 0.24, z + 0.2), (x + dx, y - 0.24, z + 0.27), 0.055, M["steel"], sides=20)
        lib.tube((x + dx, y - 0.24, z + 0.2), (x + dx, y - 0.4, z + 0.175), 0.018, M["black"], sides=10)
        lib.tube((x + dx, y - 0.25, z + 0.04), (x + dx, y - 0.25, z + 0.11), 0.032, M["china"], 0.042, sides=16)
    for dx in (-0.31, -0.27, 0.27, 0.31):
        lib.sphere((x + dx, y - 0.255, z + 0.36), 0.016, M["brass"], rings=8)
    lib.tube((x + 0.4, y - 0.18, z + 0.33), (x + 0.42, y - 0.26, z + 0.07), 0.009, M["chrome"], sides=8)
    lib.box((0.7, 0.4, 0.035), (x, y - 0.04, z + 0.02), M["steel"], bevel=0.008)
    for dx in (-0.37, 0.37):
        lib.box((0.04, 0.38, 0.12), (x + dx * 0.92, y, z + 0.08), M["chrome"], bevel=0.012)
    for i in range(7):
        for j in range(2):
            cx, cy = x - 0.27 + i * 0.09, y - 0.06 + j * 0.13
            lib.tube((cx, cy, z + 0.47), (cx, cy, z + 0.525), 0.038, M["china"], 0.028, sides=16)
    # grinder with a glass hopper full of beans
    gx = x + 0.62
    lib.box((0.2, 0.24, 0.3), (gx, y, z + 0.15), M["black"], bevel=0.04)
    lib.tube((gx, y, z + 0.3), (gx, y, z + 0.52), 0.065, M["glass"], 0.1, sides=24)
    lib.tube((gx, y, z + 0.31), (gx, y, z + 0.43), 0.056, M["beans"], 0.078, sides=18)
    for _ in range(150):
        a, r = random.uniform(0, 6.3), math.sqrt(random.random()) * 0.075
        lib.sphere((gx + math.cos(a) * r, y + math.sin(a) * r, z + 0.432), 0.009, M["beans"], scale=(1.3, 0.9, 0.7), rings=3)
    lib.tube((gx, y, z + 0.52), (gx, y, z + 0.545), 0.105, M["black"], sides=24)


def cake(at, radius, sponge, topping):
    x, y, z = at
    lib.tube((x, y, z), (x, y, z + 0.008), radius * 1.25, kit.M["china"], sides=32)
    lib.tube((x, y, z + 0.008), (x, y, z + radius * 0.75), radius, sponge, sides=32)
    lib.tube((x, y, z + radius * 0.75), (x, y, z + radius * 0.82), radius * 1.02, topping, sides=32)
    for k in range(8):
        a = k / 8 * math.tau
        lib.sphere((x + math.cos(a) * radius * 0.72, y + math.sin(a) * radius * 0.72, z + radius * 0.88), radius * 0.1,
                   lib.material("berry", (0.35, 0.008, 0.012), rough=0.2), rings=6)


def pastry_case(x0, x1, y, z):
    """A glass vitrine on the counter with two shelves of cakes and croissants, lit from inside."""
    M = kit.M
    wide, mid = x1 - x0, (x0 + x1) / 2
    lib.box((wide, 0.42, 0.025), (mid, y, z + 0.012), M["brass"], bevel=0.006)
    for dx in (x0, x1):
        for dy in (-0.2, 0.2):
            lib.tube((dx, y + dy, z), (dx, y + dy, z + 0.46), 0.008, M["brass"], sides=8)
    for dz in (0.46,):
        for dy in (-0.2, 0.2):
            lib.tube((x0, y + dy, z + dz), (x1, y + dy, z + dz), 0.008, M["brass"], sides=8)
    lib.box((wide - 0.03, 0.36, 0.008), (mid, y, z + 0.24), M["glass"])
    lib.mesh("front glass", [(x0, y - 0.205, z), (x1, y - 0.205, z), (x1, y - 0.205, z + 0.46), (x0, y - 0.205, z + 0.46)], [(0, 1, 2, 3)], M["pane"])
    colours = ((0.5, 0.26, 0.07), (0.09, 0.03, 0.012), (0.65, 0.42, 0.16), (0.55, 0.12, 0.12))
    for level in (0.025, 0.248):
        x = x0 + 0.1
        while x < x1 - 0.08:
            kind = random.random()
            if kind < 0.35:
                for k in range(3):
                    lib.model("croissant", (x + random.uniform(-0.02, 0.02), y - 0.09 + k * 0.09, z + level), rotation_z=random.uniform(0, 6), height=0.052)
                x += 0.17
            else:
                r = random.uniform(0.06, 0.085)
                cake((x + 0.02, y, z + level), r, lib.material("sponge", random.choice(colours), rough=0.55),
                     lib.material("icing", random.choice(((0.75, 0.68, 0.55), (0.07, 0.02, 0.01), (0.6, 0.2, 0.2))), rough=0.25))
                x += r * 2.6
    glow = kit.glow("case light", (1.0, 0.75, 0.45), 7)
    lib.box((wide - 0.1, 0.02, 0.012), (mid, y - 0.17, z + 0.45), glow, mask=(1, 0))


def sidewalk(x0, x1, y0, y1, high=0.09, wet=True):
    """Stone slabs with a kerb; dark and shining where water stands."""
    slab = lib.pbr("concrete_tiles_02" if (lib.CACHE / "textures" / "concrete_tiles_02").exists() else "asphalt_02",
                   scale=0.55, tint=(0.2, 0.2, 0.22) if wet else (0.5, 0.48, 0.45), rough_scale=0.18 if wet else 1.0, relief=0.006)
    lib.box((x1 - x0, y1 - y0, high), ((x0 + x1) / 2, (y0 + y1) / 2, high / 2), slab, mask=(0, 1))
    x = x0
    while x < x1:
        w = random.uniform(0.8, 1.3)
        lib.box((w - 0.014, 0.16, high + 0.025), (x + w / 2, y0 - 0.075, (high + 0.025) / 2), slab, bevel=0.025, mask=(0, 1))
        x += w


def litter(x0, x1, y0, y1, count, z=0.004):
    """Fallen leaves stuck to the wet ground."""
    brown = [lib.material(f"fallen{i}", c, rough=0.25) for i, c in enumerate(((0.22, 0.07, 0.008), (0.3, 0.16, 0.012), (0.11, 0.04, 0.008)))]
    meshes = []
    for mat in brown:
        data = kit.M["leaves"][0].copy()
        data.materials.clear()
        data.materials.append(mat)
        meshes.append(data)
    for _ in range(count):
        obj = lib.link_object("fallen", random.choice(meshes))
        s = random.uniform(0.03, 0.07)
        obj.location = (random.uniform(x0, x1), random.uniform(y0, y1), z + random.random() * 0.004)
        obj.rotation_euler, obj.scale = (random.uniform(-0.15, 0.15), random.uniform(-0.15, 0.15), random.uniform(0, 6.3)), (s, s, s)
        obj["mask_g"], obj["mask_b"] = 0.0, 1.0


def side_shelves(x, y0, y1, inward, goods):
    """Shelves along a side wall of a shop. Seen at an angle, a bare side wall would fill the window."""
    M = kit.M
    for z in (0.75, 1.25, 1.75, 2.2):
        lib.box((0.22, y1 - y0, 0.035), (x + inward * 0.11, (y0 + y1) / 2, z), M["wood"], bevel=0.006)
        y = y0 + 0.1
        while y < y1 - 0.12:
            kind = random.choice(goods)
            at = (x + inward * 0.13, y, z + 0.02)
            if kind == "loaf":
                lib.sphere((at[0], y, z + 0.09), 0.08, M["bread"], scale=(0.85, random.uniform(1.0, 1.5), 0.7), rings=8)
                y += 0.24
            elif kind == "book":
                for _ in range(random.randint(3, 8)):
                    t, h = random.uniform(0.028, 0.055), random.uniform(0.18, 0.32)
                    lib.box((0.18, t * 0.93, h), (at[0], y, z + 0.018 + h / 2), random.choice(M["books"]), bevel=0.003)
                    y += t
                y += 0.05
            else:
                lib.model(random.choice(("ceramic_vase_01", "brass_pot_01", "ceramic_vase_03", "potted_plant_04", "jug_01")),
                          at, rotation_z=random.uniform(0, 6), height=random.uniform(0.17, 0.28))
                y += random.uniform(0.24, 0.34)
