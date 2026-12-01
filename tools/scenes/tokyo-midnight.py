"""A narrow side street in a Japanese city after midnight: little eating places, vending machines,
signs in many colours, a tangle of cables and wet asphalt.

All signs carry everyday words only; no real shops or brands.
Masks: g = glowing signs and lamps, b = the road.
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

scene = kit.start(97, sky_color=(0.012, 0.014, 0.035))
M = kit.M
cafe.materials()
kit.book_leathers()

timber = lib.pbr("japanese_cedar_planks", scale=0.9, tint=(0.32, 0.19, 0.11), rough_scale=0.6, relief=0.006)
pale_timber = lib.pbr("japanese_cedar_planks", scale=1.2, tint=(0.72, 0.5, 0.3), rough_scale=0.5, relief=0.004)
walls = [lib.pbr("plastered_wall_04", scale=0.6, tint=t, rough_scale=0.6, relief=0.006) for t in
         ((0.16, 0.15, 0.14), (0.28, 0.2, 0.13), (0.09, 0.12, 0.15), (0.22, 0.2, 0.19))]
tiles = lib.pbr("dark_brick_wall", scale=0.9, tint=(0.5, 0.42, 0.4), rough_scale=0.4, relief=0.012)
shutter = lib.material("shutter", (0.14, 0.15, 0.16), rough=0.38, metal=0.7)
dark = lib.material("dark metal", (0.02, 0.022, 0.026), rough=0.35, metal=0.8)
roof = lib.pbr("roof_slates_02", scale=1.0, tint=(0.16, 0.18, 0.22), rough_scale=0.4, relief=0.02)
inner = lib.pbr("painted_plaster_wall", scale=0.7, tint=(0.75, 0.5, 0.26))
cable = lib.material("cable", (0.004, 0.004, 0.005), rough=0.5)
pipe = lib.material("pipe", (0.2, 0.2, 0.19), rough=0.45, metal=0.6)

NEON = {"red": (1.0, 0.04, 0.03), "pink": (1.0, 0.07, 0.35), "cyan": (0.03, 0.75, 1.0), "blue": (0.06, 0.22, 1.0),
        "amber": (1.0, 0.36, 0.02), "green": (0.08, 1.0, 0.35), "white": (1.0, 0.92, 0.8), "violet": (0.45, 0.06, 1.0)}
glows = {}


def glow(name, strength):
    key = (name, strength)
    if key not in glows:
        glows[key] = kit.glow(f"{name}{strength}", NEON[name], strength)
    return glows[key]


HALF = 2.1
# ------------------------------------------------------------ road
road = lib.pbr("asphalt_02", scale=0.45, tint=(0.075, 0.078, 0.09), relief=0.004)
tree = road.node_tree
bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
for link_ in list(bsdf.inputs["Roughness"].links):
    tree.links.remove(link_)
where, wet, level = (tree.nodes.new(t) for t in ("ShaderNodeNewGeometry", "ShaderNodeTexNoise", "ShaderNodeMapRange"))
wet.inputs["Scale"].default_value, wet.inputs["Detail"].default_value = 0.55, 3.0
tree.links.new(where.outputs["Position"], wet.inputs["Vector"])
level.interpolation_type = "SMOOTHSTEP"
level.inputs["From Min"].default_value, level.inputs["From Max"].default_value = 0.45, 0.56
level.inputs["To Min"].default_value, level.inputs["To Max"].default_value = 0.2, 0.015
tree.links.new(wet.outputs["Fac"], level.inputs["Value"])
tree.links.new(level.outputs[0], bsdf.inputs["Roughness"])
flatten = tree.nodes.new("ShaderNodeMapRange")
flatten.inputs["From Min"].default_value, flatten.inputs["From Max"].default_value = 0.46, 0.55
flatten.inputs["To Min"].default_value, flatten.inputs["To Max"].default_value = 0.8, 0.03
tree.links.new(wet.outputs["Fac"], flatten.inputs["Value"])
bumps = [n for n in tree.nodes if n.type == "BUMP"]
tree.links.new(flatten.outputs[0], bumps[0].inputs["Strength"])
lib.box((2 * HALF + 8, 60, 0.2), (0, 20, -0.1), road, mask=(0, 1))
paint_line = lib.material("road paint", (0.5, 0.5, 0.46), rough=0.25)
for side in (-1, 1):
    lib.box((0.09, 52, 0.006), (side * (HALF - 0.42), 20, 0.004), paint_line, mask=(0, 1))
for k in range(6):
    lib.box((0.38, 1.6, 0.006), (-0.9 + k * 0.38 * 0.0 + (k - 2.5) * 0.55, 13.0, 0.0045), paint_line, mask=(0, 1))
for y in (1.2, 8.5, 17.0):
    lib.model("water_manhole_cover", (random.uniform(-0.8, 0.8), y, -0.006), height=0.02)
cafe.litter(-HALF, HALF, -4, 6, 60)

# ------------------------------------------------------------ pieces of a street front (facing -y)
def lantern(x, y, z, colour, text, size=0.17, group=None):
    """A paper lantern with writing, hanging from a bar."""
    before = set(scene.collection.objects)
    body = kit.glow(f"paper {len(scene.collection.objects)}", NEON[colour], 2.6)
    lib.tube((x, y, z + size * 1.5), (x, y, z + size * 1.9), 0.004, dark, sides=5)
    lib.sphere((x, y, z), size, body, scale=(1, 1, 1.35), mask=(1, 0), rings=20)
    for k in range(-5, 6):
        h = k / 6.0
        r = size * math.sqrt(1 - h * h) * 1.005
        for i in range(24):
            a, b = i / 24 * math.tau, (i + 1) / 24 * math.tau
            lib.tube((x + math.cos(a) * r, y + math.sin(a) * r, z + h * size * 1.35),
                     (x + math.cos(b) * r, y + math.sin(b) * r, z + h * size * 1.35), size * 0.012, dark, sides=4)
    for dz in (size * 1.35, -size * 1.35):
        lib.tube((x, y, z + dz - 0.025), (x, y, z + dz + 0.025), size * 0.42, dark, sides=20)
    lib.text(text, (x, y - size * 1.04, z), size * 0.62, dark, vertical=True, extrude=0.004)
    if group:
        kit.swinging(set(scene.collection.objects) - before, group)
    light = lib.light("POINT", (x, y, z), 9, NEON[colour], size=size)
    light.visible_camera = light.visible_glossy = light.visible_transmission = False


def noren(x0, x1, y, z, colour, words):
    """Split shop curtain with writing."""
    cloth = lib.material(f"noren {len(scene.collection.objects)}", colour, rough=0.9)
    ink = lib.material("noren ink", (0.75, 0.7, 0.58), rough=0.9, emission=(0.75, 0.7, 0.58), strength=0.08)
    n = len(words)
    wide = (x1 - x0) / n
    lib.tube((x0 - 0.05, y, z), (x1 + 0.05, y, z), 0.012, timber, sides=8)
    for i, word in enumerate(words):
        a, b = x0 + i * wide + 0.012, x0 + (i + 1) * wide - 0.012
        verts, faces = [], []
        for j in range(11):
            t = j / 10
            for k in range(9):
                u = k / 8
                verts.append((a + (b - a) * u, y - 0.02 - math.sin(u * 9 + i) * 0.016 * t, z - t * 0.55 - math.sin(u * 3.14) * 0.008 * t))
        for j in range(10):
            for k in range(8):
                p = j * 9 + k
                faces.append((p, p + 1, p + 10, p + 9))
        lib.mesh("noren", verts, faces, cloth, smooth=True)
        lib.text(word, ((a + b) / 2, y - 0.06, z - 0.28), min(0.24, wide * 0.55), ink, extrude=0.001)


def vertical_sign(x, y, z0, z1, colour, words, depth=0.42):
    """A box sign standing out from the wall, lettering stacked downwards, facing along the street."""
    mid, high = (z0 + z1) / 2, z1 - z0
    lib.box((depth, 0.09, high), (x, y, mid), dark, bevel=0.015)
    face = glow(colour, 2.1)
    lib.box((depth - 0.06, 0.012, high - 0.06), (x, y - 0.05, mid), face, mask=(1, 0))
    letters = glow("white", 6) if colour not in ("white", "amber") else dark
    lib.text(words, (x, y - 0.062, mid), min(depth * 0.62, high / (len(words) + 0.6)), letters, vertical=True, extrude=0.003, mask=(1, 0))
    for z in (z0 + 0.12, z1 - 0.12):
        lib.tube((x - depth / 2 - 0.35, y, z), (x - depth / 2, y, z), 0.014, dark, sides=6)
        lib.tube((x + depth / 2, y, z), (x + depth / 2 + 0.35, y, z), 0.014, dark, sides=6)
    light = lib.light("AREA", (x, y - 0.16, mid), high * depth * 22, NEON[colour], size=depth, target=(x, y - 2, mid - 0.3))
    light.visible_camera = light.visible_glossy = False


def board_sign(x, z, wide, high, colour, words, y=-0.12, lit=True):
    lib.box((wide + 0.08, 0.1, high + 0.08), (x, y, z), dark, bevel=0.015)
    if lit:
        lib.box((wide, 0.012, high), (x, y - 0.056, z), glow(colour, 3.0), mask=(1, 0))
        lib.text(words, (x, y - 0.068, z), min(high * 0.62, wide / (len(words) + 0.5)), dark if colour in ("white", "amber", "cyan", "green") else glow("white", 6),
                 extrude=0.003, mask=(1, 0))
    else:
        lib.box((wide, 0.012, high), (x, y - 0.056, z), timber)
        lib.text(words, (x, y - 0.07, z), min(high * 0.62, wide / (len(words) + 0.5)), glow(colour, 8), extrude=0.008, mask=(1, 0))


def vending(x, y=-0.36):
    hue = random.choice(("white", "cyan", "white"))
    lib.box((0.98, 0.66, 1.86), (x, y, 0.93), lib.material(f"vend {x}", random.choice(((0.45, 0.02, 0.02), (0.02, 0.1, 0.35), (0.5, 0.5, 0.5))),
                                                             rough=0.22, metal=0.4), bevel=0.04)
    lib.box((0.86, 0.02, 1.02), (x, y - 0.335, 1.24), glow(hue, 2.0), mask=(1, 0))
    for row in range(3):
        for i in range(8):
            c = random.choice(((0.5, 0.03, 0.02), (0.02, 0.18, 0.45), (0.7, 0.5, 0.04), (0.05, 0.3, 0.1), (0.7, 0.7, 0.72), (0.12, 0.06, 0.03)))
            cx, cz = x - 0.37 + i * 0.106, 0.86 + row * 0.33
            lib.tube((cx, y - 0.36, cz), (cx, y - 0.36, cz + 0.17), 0.033, lib.material("can", c, rough=0.25, metal=0.5), sides=14)
            lib.tube((cx, y - 0.36, cz + 0.17), (cx, y - 0.36, cz + 0.19), 0.02, M["chrome"], sides=10)
            lib.box((0.06, 0.008, 0.026), (cx, y - 0.352, cz - 0.05), glow(random.choice(("green", "red", "amber")), 4), mask=(1, 0))
        lib.box((0.88, 0.07, 0.015), (x, y - 0.35, 0.848 + row * 0.33), M["steel"])
    lib.box((0.72, 0.03, 0.22), (x, y - 0.34, 0.34), dark, bevel=0.02)
    lib.box((0.12, 0.03, 0.2), (x + 0.3, y - 0.34, 0.62), M["steel"], bevel=0.008)
    light = lib.light("AREA", (x, y - 0.5, 1.2), 11, (0.75, 0.9, 1.0), size=0.8, target=(x, y - 2, 0.6))
    light.visible_camera = light.visible_glossy = False


def upper(width, z0, z1, wall):
    """Floors above a shop: windows with frames and bars, air conditioners, pipes and an eave."""
    lib.box((width, 0.4, z1 - z0), (width / 2, 0.2, (z0 + z1) / 2), wall)
    floors = max(1, int((z1 - z0) / 1.9))
    for r in range(floors):
        z = z0 + (z1 - z0) * (r + 0.55) / floors
        x = 0.25
        while x < width - 0.9:
            w = random.uniform(0.7, min(1.5, width - x - 0.15))
            lit = random.random() < 0.4
            mat = kit.glow(f"flat {len(scene.collection.objects)}", random.choice(((1.0, 0.62, 0.3), (0.55, 0.75, 1.0), (1.0, 0.45, 0.18))),
                           random.uniform(0.35, 1.1)) if lit else lib.material("night glass", (0.008, 0.012, 0.022), rough=0.03)
            lib.box((w, 0.02, 0.95), (x + w / 2, -0.012, z), mat)
            for k in range(int(w / 0.34) + 1):
                lib.box((0.025, 0.05, 1.0), (x + k * w / int(w / 0.34 + 0.001 or 1), -0.035, z), dark)
            for dz in (-0.49, 0.1, 0.49):
                lib.box((w + 0.05, 0.06, 0.035), (x + w / 2, -0.04, z + dz), dark)
            if random.random() < 0.5:  # a railing
                for k in range(int(w / 0.11)):
                    lib.tube((x + k * 0.11, -0.2, z - 0.55), (x + k * 0.11, -0.2, z - 0.1), 0.007, pipe, sides=4)
                lib.box((w + 0.1, 0.24, 0.035), (x + w / 2, -0.12, z - 0.57), pipe)
                lib.tube((x, -0.2, z - 0.1), (x + w, -0.2, z - 0.1), 0.014, pipe, sides=6)
            x += w + random.uniform(0.18, 0.55)
        if random.random() < 0.75:
            lib.model("exterior_aircon_unit", (random.uniform(0.4, width - 0.5), -0.22, z - 0.95), height=random.uniform(0.45, 0.6))
    for _ in range(random.randint(2, 4)):
        x = random.uniform(0.08, width - 0.08)
        lib.tube((x, -0.07, 0.0), (x, -0.07, z1), random.uniform(0.018, 0.045), pipe, sides=8)
    lib.box((width + 0.1, 0.75, 0.1), (width / 2, -0.18, z1 + 0.03), roof, rotation=(0.28, 0, 0))


def eatery(width, paint, wall, name, word_list, colour, style):
    """A tiny shop: open front with counter, stools and shelves behind a split curtain."""
    kit.room(0.15, width - 0.15, 0.05, 1.7, 2.45, inner)
    lib.box((width - 0.3, 0.04, 2.4), (width / 2, 1.82, 1.2), pale_timber)
    for z in (1.15, 1.55, 1.95):
        lib.box((width - 0.5, 0.24, 0.03), (width / 2, 1.68, z), pale_timber)
        x = 0.35
        while x < width - 0.35:
            kind = random.random()
            if kind < 0.5:
                mat = random.choice((M["china"], M["beans"], dark))
                lib.tube((x, 1.66, z + 0.016), (x, 1.66, z + 0.075), 0.04, mat, 0.075, sides=18)
                x += 0.18
            elif kind < 0.8:
                c = random.choice(((0.02, 0.1, 0.03), (0.2, 0.08, 0.01), (0.3, 0.35, 0.4)))
                bottle = lib.material("bottle", c, rough=0.08, transmission=0.6)
                lib.tube((x, 1.66, z + 0.016), (x, 1.66, z + 0.22), 0.036, bottle, sides=12)
                lib.tube((x, 1.66, z + 0.22), (x, 1.66, z + 0.32), 0.036, bottle, 0.011, sides=12)
                x += 0.1
            else:
                lib.model("ceramic_vase_01", (x, 1.66, z + 0.016), height=0.2)
                x += 0.24
    counter_y = 0.55
    lib.box((width - 0.5, 0.34, 0.06), (width / 2, counter_y, 0.98), pale_timber, bevel=0.012)
    lib.box((width - 0.6, 0.06, 0.95), (width / 2, counter_y + 0.12, 0.48), timber, bevel=0.01)
    x = 0.55
    while x < width - 0.45:
        lib.tube((x, counter_y - 0.05, 1.012), (x, counter_y - 0.05, 1.08), 0.045, M["china"], 0.095, sides=24)
        for dx in (-0.025, 0.025):
            lib.tube((x + dx + 0.12, counter_y - 0.16, 1.014), (x + dx + 0.14, counter_y + 0.04, 1.016), 0.004, pale_timber, sides=5)
        lib.tube((x - 0.16, counter_y, 1.012), (x - 0.16, counter_y, 1.11), 0.028, M["glass"], 0.034, sides=16)
        lib.tube((x, -0.02, 0.0), (x, -0.02, 0.6), 0.022, M["steel"], sides=10)
        lib.tube((x, -0.02, 0.6), (x, -0.02, 0.65), 0.15, timber, sides=24)
        x += 0.62
    pot = (width - 0.6, 1.2, 1.0)
    lib.box((0.7, 0.45, 0.95), (pot[0] - 0.1, 1.25, 0.48), M["steel"], bevel=0.02)
    for dx in (-0.25, 0.1):
        lib.tube((pot[0] + dx, 1.22, 0.96), (pot[0] + dx, 1.22, 1.24), 0.14, M["chrome"], sides=28)
    for x in (width * 0.3, width * 0.7):
        kit.pendant((x, 0.75, 1.98), 2.45, 22)
    lib.light("AREA", (width / 2, 0.8, 2.38), 26, (1.0, 0.6, 0.3), size=1.2, target=(width / 2, 0.7, 0))
    for x in (0.08, width - 0.08):
        lib.box((0.16, 0.2, 2.55), (x, 0.0, 1.27), timber, bevel=0.015)
    lib.box((width, 0.22, 0.14), (width / 2, 0.0, 2.5), timber, bevel=0.015)
    if style == "noren":
        noren(0.18, width - 0.18, -0.1, 2.4, paint, word_list)
    else:  # sliding doors with paper lattice, half open
        for a, b in ((0.16, width * 0.38),):
            lib.box((b - a, 0.025, 2.3), ((a + b) / 2, 0.06, 1.18), kit.glow(f"shoji {len(scene.collection.objects)}", (1.0, 0.68, 0.38), 0.9))
            for k in range(7):
                lib.box((0.025, 0.04, 2.3), (a + (b - a) * k / 6, 0.035, 1.18), timber)
            for k in range(9):
                lib.box((b - a, 0.04, 0.022), ((a + b) / 2, 0.035, 0.05 + k * 0.285), timber)
        noren(width * 0.42, width - 0.18, -0.1, 2.4, paint, word_list[:2])
    # tiled eave over the front
    lib.box((width + 0.1, 0.7, 0.07), (width / 2, -0.28, 2.78), roof, rotation=(0.34, 0, 0))
    for k in range(int(width / 0.16)):
        x = 0.05 + k * 0.16
        lib.tube((x, -0.6, 2.71), (x, 0.03, 2.94), 0.032, roof, sides=8)
    board_sign(width / 2, 3.16, width * 0.7, 0.42, colour, name, lit=random.random() < 0.5)
    upper(width, 3.45, random.uniform(5.6, 8.2), wall)


def closed(width, wall, name, colour):
    """A shuttered shop with posters and crates."""
    for k in range(34):
        lib.box((width - 0.4, 0.05, 0.068), (width / 2, 0.02 - 0.006 * (k % 2), 0.05 + k * 0.074), shutter, bevel=0.012)
    for x in (0.1, width - 0.1):
        lib.box((0.2, 0.22, 2.7), (x, 0.0, 1.35), tiles, bevel=0.01)
    lib.box((width, 0.2, 0.3), (width / 2, 0.0, 2.68), tiles, bevel=0.015)
    for i in range(random.randint(1, 3)):
        paper = lib.material("poster", random.choice(((0.6, 0.5, 0.3), (0.5, 0.08, 0.06), (0.08, 0.2, 0.35), (0.65, 0.65, 0.6))), rough=0.6)
        x, z = random.uniform(0.5, width - 0.5), random.uniform(1.1, 1.8)
        lib.box((0.38, 0.008, 0.54), (x, -0.025, z), paper)
        lib.text(random.choice(("祭", "営業中", "夏", "花火", "音楽")), (x, -0.034, z + 0.1), 0.11, dark, extrude=0.001)
        for k in range(4):
            lib.box((random.uniform(0.16, 0.3), 0.004, 0.014), (x, -0.033, z - 0.04 - k * 0.04), dark)
    board_sign(width / 2, 3.16, width * 0.65, 0.4, colour, name, lit=True)
    upper(width, 3.45, random.uniform(5.2, 7.6), wall)
    for _ in range(random.randint(1, 4)):
        lib.model("plastic_crate_02", (random.uniform(0.3, width - 0.3), -0.3, 0), rotation_z=random.uniform(-0.4, 0.4), height=0.3)


# ------------------------------------------------------------ the two sides
left = (("shut", 2.6, "電器店", "cyan"),
        ("eat", 3.4, (0.16, 0.012, 0.012), "ラーメン屋", ["麺", "処", "灯"], "red", "noren"), ("eat", 3.1, (0.015, 0.035, 0.11), "喫茶ほし", ["珈", "琲"], "amber", "doors"),
        ("shut", 2.4, "文具", "green"), ("eat", 3.6, (0.02, 0.07, 0.04), "酒場みなと", ["酒", "肴", "宴"], "pink", "noren"),
        ("shut", 3.0, "写真館", "violet"), ("eat", 3.2, (0.13, 0.05, 0.01), "うどん", ["う", "ど", "ん"], "white", "noren"),
        ("shut", 3.5, "旅館", "red"), ("eat", 4.0, (0.015, 0.035, 0.11), "そば処", ["そ", "ば"], "cyan", "doors"))
right = (("shut", 1.9, "煙草", "amber"), ("eat", 3.5, (0.015, 0.035, 0.11), "寿司はる", ["寿", "司", "春"], "cyan", "noren"),
         ("shut", 2.5, "本と地図", "pink"), ("eat", 3.0, (0.16, 0.012, 0.012), "焼き鳥", ["焼", "鳥"], "amber", "doors"),
         ("eat", 3.2, (0.02, 0.07, 0.04), "茶房", ["お", "茶"], "green", "noren"), ("shut", 3.4, "時計修理", "white"),
         ("eat", 3.6, (0.16, 0.012, 0.012), "餃子", ["餃", "子", "軒"], "red", "noren"), ("shut", 3.8, "宿泊", "blue"),
         ("eat", 3.4, (0.015, 0.035, 0.11), "酒", ["地", "酒"], "violet", "noren"))


def build(entry, i):
    wall = walls[i % len(walls)] if i % 3 else tiles
    if entry[0] == "eat":
        _, width, paint, name, words, colour, style = entry
        eatery(width, paint, wall, name, words, colour, style)
    else:
        _, width, name, colour = entry
        closed(width, wall, name, colour)


y = -3.2
for i, entry in enumerate(left):
    kit.place(lambda: build(entry, i), (-HALF, y, 0), math.pi / 2)
    y += entry[1] + 0.06
y = -1.6
for i, entry in enumerate(right):
    kit.place(lambda: build(entry, i + 1), (HALF, y + entry[1], 0), -math.pi / 2)
    y += entry[1] + 0.06

# vending machines, signs across the way, lanterns
for x, y_, turn in ((-HALF + 0.5, 4.4, math.pi / 2 - 0.65), (HALF - 0.5, -0.1, -math.pi / 2 + 0.7), (HALF - 0.45, 7.9, -math.pi / 2 + 0.6)):
    kit.place(lambda: vending(0.0, 0.0), (x, y_, 0), turn)
signs = ((-1, 0.6, 3.0, 5.0, "pink", "カラオケ"), (1, 3.2, 2.9, 4.6, "cyan", "居酒屋"), (-1, 5.6, 3.1, 5.6, "amber", "喫茶室"),
         (1, 7.4, 3.2, 5.9, "red", "ラーメン"), (-1, 9.8, 2.9, 4.4, "white", "旅の宿"), (1, 11.6, 3.0, 4.8, "violet", "音楽堂"),
         (-1, 13.4, 3.3, 5.8, "green", "薬と本"), (1, 16.2, 3.1, 5.2, "pink", "夜食"), (-1, 18.4, 3.0, 5.0, "cyan", "湯屋"),
         (1, 21.0, 3.2, 5.6, "amber", "天ぷら"), (-1, 24.0, 3.0, 4.6, "red", "餃子"), (1, 3.9, 5.2, 7.0, "white", "貸間"))
for side, y_, z0, z1, colour, words in signs:
    vertical_sign(side * (HALF - 0.55), y_, z0, z1, colour, list(words), 0.44)
for i, (x, y_, z) in enumerate(((-1.72, -0.55, 2.25), (-1.72, 0.35, 2.25), (1.72, 2.15, 2.25), (-1.72, 7.3, 2.25), (1.72, 5.9, 2.25), (1.72, 9.9, 2.25))):
    lantern(x, y_, z, "red" if i % 3 else "amber", ["酒", "味", "処", "麺", "鳥", "茶"][i], 0.15, group=i + 1 if i < 3 else None)
# far end: a crossing with a lit tower block
kit.place(lambda: upper(14.0, 0.0, 12.0, walls[2]), (-7.0, 38.0, 0), 0.0)
for x, z, w, h, colour, words in ((-2.4, 3.2, 2.0, 0.6, "cyan", "ホテル"), (1.6, 4.5, 1.8, 0.55, "pink", "映画館"), (0.2, 2.2, 1.6, 0.45, "amber", "駅前通り")):
    board_sign(x, z, w, h, colour, words, y=37.7)
# poles and cables
for x, y_ in ((-HALF + 0.42, 1.9), (HALF - 0.4, 10.4), (-HALF + 0.42, 20.0)):
    lib.tube((x, y_, 0.0), (x, y_, 8.5), 0.11, pipe, 0.08, sides=14)
    for z in (6.4, 7.2, 7.9):
        lib.box((1.1, 0.07, 0.07), (x, y_, z), dark)
    lib.box((0.34, 0.3, 0.46), (x + 0.2, y_ - 0.1, 5.4), pipe, bevel=0.04)
    lib.model("security_light" if (lib.CACHE / "models" / "security_light").exists() else "utility_box_01", (x, y_ - 0.12, 2.0), height=0.4)
for _ in range(46):
    y0, y1 = random.uniform(-2, 30), random.uniform(-2, 30)
    a = Vector((random.choice((-1, 1)) * (HALF - 0.1), y0, random.uniform(4.4, 8.0)))
    b = Vector((-a.x if random.random() < 0.65 else a.x, y0 + random.uniform(-5, 5), random.uniform(4.4, 8.0)))
    previous = a
    sag = random.uniform(0.15, 0.55)
    for i in range(1, 15):
        t = i / 14
        p = a.lerp(b, t) - Vector((0, 0, math.sin(t * math.pi) * sag))
        lib.tube(previous, p, random.uniform(0.006, 0.014), cable, sides=4)
        previous = p
# things leaning about
lib.model("metal_trash_can", (1.75, 1.55, 0), height=0.7)
lib.model("planter_pot_clay", (-1.82, 1.35, 0), height=0.32)
cafe.bush((-1.82, 1.35, 0.58), 0.24, 110, None, (0.03, 0.06))
for x, y_ in ((1.8, -0.7), (-1.75, 3.0), (1.78, 4.9)):
    lib.model("planter_pot_clay", (x, y_, 0), height=0.28)
    cafe.bush((x, y_, 0.46), 0.18, 80, None, (0.025, 0.05))
lib.model("cardboard_box_01", (1.7, 6.4, 0), rotation_z=0.4, height=0.3)

lib.light("AREA", (0, 8, 12), 160, (0.3, 0.4, 1.0), size=6, target=(0, 12, 0))
lib.light("AREA", (0.5, -7, 3.5), 14, (0.5, 0.55, 1.0), size=2, target=(0, 2, 1))
lib.haze((9, 46, 10), (0, 17, 5), 0.017, color=(0.75, 0.75, 1.0), anisotropy=0.45)
cam = lib.camera((0.28, -4.9, 1.62), (-0.05, 8.0, 2.25), lens=29, focus=8.0, aperture=3.2)
bpy.context.view_layer.update()
for i, (x, y_, z) in enumerate(((-1.72, -0.55, 2.25), (-1.72, 0.35, 2.25), (1.72, 2.15, 2.25))):
    kit.screen(scene, cam, f"pivot{i}", (x, y_, z + 0.285))
    kit.screen(scene, cam, f"low{i}", (x, y_, z - 0.25))
    kit.screen(scene, cam, f"side{i}", (x + 0.17, y_, z))
kit.finish(scene, "tokyo-midnight", 0.65, (3.0, 32.0), samples=384)
lib.bloom("tokyo-midnight", amount=0.55, threshold=0.7, radius=16)
