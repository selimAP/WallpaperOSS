"""Building blocks for cosy streets and shops: facades, lit shop fronts with real rooms behind
them, wet cobblestones, awnings, hanging signs and the picture layer of things which swing.

Masks used by the wallpapers: g = lamps and flames, b = the ground.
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

M = {}


def start(seed, sky_color=(0.012, 0.022, 0.05)):
    scene = lib.reset(seed=seed)  # removes all materials, so they are made afterwards
    M.clear()
    lib.sky(None, color=sky_color)
    M["brass"] = lib.material("brass", (0.62, 0.42, 0.15), rough=0.3, metal=1.0)
    M["iron"] = lib.material("iron", (0.012, 0.012, 0.013), rough=0.42, metal=0.8)
    M["soot"] = lib.material("soot", (0.005, 0.004, 0.004), rough=0.9)
    M["stone"] = lib.pbr("rock_wall_08", scale=0.8, tint=(0.42, 0.4, 0.38), bump=2.0)
    M["wood"] = lib.pbr("dark_wooden_planks", scale=1.1, tint=(0.55, 0.34, 0.2), rough_scale=0.75)
    M["floor"] = lib.pbr("old_wooden_floor_02", scale=0.7, tint=(0.55, 0.36, 0.22))
    M["bulb"] = glow("bulb", (1.0, 0.62, 0.26), 26)
    M["bread"] = lib.material("bread", (0.45, 0.2, 0.045), rough=0.6)
    M["china"] = lib.material("china", (0.7, 0.68, 0.62), rough=0.18)
    pane = bpy.data.materials.new("pane")
    tree, new, link = lib._nodes(pane)
    out, mix, clear, mirror = (new(t) for t in ("ShaderNodeOutputMaterial", "ShaderNodeMixShader",
                                                "ShaderNodeBsdfTransparent", "ShaderNodeBsdfGlossy"))
    mirror.inputs["Roughness"].default_value = 0.015
    mix.inputs[0].default_value = 0.055
    link(clear.outputs[0], mix.inputs[1])
    link(mirror.outputs[0], mix.inputs[2])
    link(mix.outputs[0], out.inputs[0])
    M["pane"] = pane
    return scene


def glow(name, colour, strength):
    return lib.material(name, colour, emission=colour, strength=strength)


def painted(name, colour, rough=0.42):
    """Painted timber: planks seen faintly through the lacquer."""
    mat = lib.pbr("green_rough_planks", scale=1.4, tint=(1, 1, 1), bump=0.6)
    tree = mat.node_tree
    bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    source = next(n for n in tree.nodes if n.type == "TEX_IMAGE")
    grey, level, tone = (tree.nodes.new(t) for t in ("ShaderNodeRGBToBW", "ShaderNodeMapRange", "ShaderNodeVectorMath"))
    tree.links.new(source.outputs[0], grey.inputs[0])
    level.inputs["From Max"].default_value = 0.4
    level.inputs["To Min"].default_value, level.inputs["To Max"].default_value = 0.65, 1.2
    tree.links.new(grey.outputs[0], level.inputs["Value"])
    tone.operation = "SCALE"
    tone.inputs[0].default_value = colour
    tree.links.new(level.outputs[0], tone.inputs["Scale"])
    for link_ in list(bsdf.inputs["Base Color"].links) + list(bsdf.inputs["Roughness"].links):
        tree.links.remove(link_)
    tree.links.new(tone.outputs[0], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = rough
    mat.name = name
    return mat


def lamp(at, power, colour=(1.0, 0.58, 0.25), size=0.04, seen=True, radius=0.035):
    """A warm light, with a visible glowing bulb unless it only fills the room."""
    obj = lib.light("POINT", at, power, colour, size=size)
    obj.visible_camera = obj.visible_glossy = obj.visible_transmission = False
    if seen:
        lib.sphere(at, radius, M["bulb"], mask=(1, 0), rings=8)
    return obj


def ground(x0, x1, y0, y1, wet=True, snow=False):
    """Cobbles. Wet: dark and shining with puddles in the hollows; snow: a thin trodden cover."""
    mat = bpy.data.materials.new("cobbles")
    tree, new, link = lib._nodes(mat)
    base = lib.CACHE / "textures" / "cobblestone_floor_08"
    out, bsdf, where, scale = (new(t) for t in ("ShaderNodeOutputMaterial", "ShaderNodeBsdfPrincipled",
                                                "ShaderNodeNewGeometry", "ShaderNodeVectorMath"))
    scale.operation = "SCALE"
    scale.inputs["Scale"].default_value = 0.45
    link(where.outputs["Position"], scale.inputs[0])

    def image(file, data):
        node = new("ShaderNodeTexImage")
        node.image = bpy.data.images.load(str(base / file), check_existing=True)
        if data:
            node.image.colorspace_settings.name = "Non-Color"
        link(scale.outputs[0], node.inputs[0])
        return node

    colour, rough = image("color.jpg", False), image("rough.jpg", True)
    patches = new("ShaderNodeTexNoise")
    patches.inputs["Scale"].default_value, patches.inputs["Detail"].default_value = 0.62, 3.0
    link(where.outputs["Position"], patches.inputs["Vector"])

    def ramp(source, low, high, to_low, to_high):
        node = new("ShaderNodeMapRange")
        node.interpolation_type = "SMOOTHSTEP"
        node.inputs["From Min"].default_value, node.inputs["From Max"].default_value = low, high
        node.inputs["To Min"].default_value, node.inputs["To Max"].default_value = to_low, to_high
        link(source, node.inputs["Value"])
        return node.outputs[0]

    mix = new("ShaderNodeMix")
    mix.data_type = "RGBA"
    link(colour.outputs[0], mix.inputs[6])
    bump = new("ShaderNodeBump")
    bump.inputs["Distance"].default_value = 0.035
    link(colour.outputs[0], bump.inputs["Height"])
    if snow:
        cover = ramp(patches.outputs["Fac"], 0.36, 0.56, 0.35, 1.0)
        mix.inputs[7].default_value = (0.72, 0.76, 0.82, 1)
        link(cover, mix.inputs[0])
        bsdf.inputs["Roughness"].default_value = 0.65
        link(ramp(cover, 0.35, 1.0, 0.8, 0.12), bump.inputs["Strength"])
    else:
        puddle = ramp(patches.outputs["Fac"], 0.47, 0.58, 0.0, 1.0)
        mix.blend_type = "MULTIPLY"
        mix.inputs[7].default_value = (0.36, 0.36, 0.4, 1) if wet else (0.8, 0.78, 0.76, 1)
        mix.inputs[0].default_value = 1.0
        link(ramp(puddle, 0.0, 1.0, 0.085 if wet else 0.7, 0.012 if wet else 0.7), bsdf.inputs["Roughness"])
        link(ramp(puddle, 0.0, 1.0, 0.5 if wet else 0.75, 0.012), bump.inputs["Strength"])
    link(mix.outputs[2], bsdf.inputs["Base Color"])
    link(bump.outputs[0], bsdf.inputs["Normal"])
    link(bsdf.outputs[0], out.inputs[0])
    lib.box((x1 - x0, y1 - y0, 0.2), ((x0 + x1) / 2, (y0 + y1) / 2, -0.1), mat, mask=(0, 1))


def window(x, z, wide, high, y, frame, lit=None, shutters=None, flowers=False):
    """An upstairs window set on a wall which faces the viewer at depth y."""
    if lit:
        warm = random.choice(((1.0, 0.42, 0.09), (1.0, 0.52, 0.16), (0.95, 0.34, 0.07)))
        lib.box((wide, 0.02, high), (x, y - 0.012, z), glow("room", warm, 0.36 * lit * random.uniform(0.6, 1.2)))
        # curtains and something standing inside
        cloth = lib.material("curtain", random.choice(((0.35, 0.12, 0.08), (0.5, 0.4, 0.26), (0.12, 0.16, 0.2))), rough=0.9,
                             emission=(0.4, 0.2, 0.08), strength=0.12)
        for side in (-1, 1):  # drawn back curtains in a soft curve
            points = [(x + side * wide / 2, y - 0.028, z + high / 2)]
            for k in range(13):
                t = k / 12
                inner_ = wide * (0.06 + 0.3 * (1 - t) ** 2.2 + 0.1 * math.sin(math.pi * t) ** 2 * 0.3)
                points.append((x + side * (wide / 2 - inner_), y - 0.028, z + high / 2 - high * t))
            points.append((x + side * wide / 2, y - 0.028, z - high / 2))
            lib.mesh("curtain", points, [tuple(range(len(points)))], cloth)
    else:
        lib.box((wide, 0.02, high), (x, y - 0.012, z), lib.material("dark glass", (0.006, 0.009, 0.016), rough=0.04))
    for dx in (-wide / 2, 0.0, wide / 2):
        lib.box((0.055 if dx else 0.03, 0.07, high + 0.06), (x + dx, y - 0.045, z), frame, bevel=0.008)
    for dz in (-high / 2, high * 0.18, high / 2):
        lib.box((wide + 0.06, 0.07, 0.055 if abs(dz) > high * 0.3 else 0.03), (x, y - 0.045, z + dz), frame, bevel=0.008)
    lib.box((wide + 0.3, 0.2, 0.08), (x, y - 0.1, z - high / 2 - 0.06), M["stone"], bevel=0.015)
    lib.box((wide + 0.24, 0.12, 0.12), (x, y - 0.06, z + high / 2 + 0.1), M["stone"], bevel=0.02)
    if shutters:
        for side in (-1, 1):
            cx = x + side * (wide / 2 + wide * 0.27)
            lib.box((wide * 0.46, 0.05, high), (cx, y - 0.04, z), shutters, bevel=0.012)
            for k in range(11):
                lib.box((wide * 0.36, 0.04, 0.03), (cx, y - 0.07, z - high * 0.4 + k * high * 0.08), shutters, rotation=(0.5, 0, 0))
    if flowers:
        flower_box((x, y - 0.2, z - high / 2 - 0.02), wide + 0.1)


def flower_box(at, wide):
    x, y, z = at
    lib.box((wide, 0.18, 0.14), (x, y, z + 0.02), M["wood"], bevel=0.015)
    leaf = lib.material("leaf", (0.025, 0.09, 0.018), rough=0.7)
    bloom = lib.material("bloom", random.choice(((0.55, 0.015, 0.02), (0.65, 0.12, 0.25), (0.75, 0.45, 0.03))), rough=0.6)
    for _ in range(int(wide * 150)):
        p = (x + random.uniform(-wide / 2, wide / 2), y + random.gauss(0, 0.06), z + 0.1 + abs(random.gauss(0, 0.06)))
        flower = random.random() < 0.28
        lib.sphere((p[0], p[1], p[2] + (0.03 if flower else 0)), random.uniform(0.014, 0.028) if flower else random.uniform(0.02, 0.045),
                   bloom if flower else leaf, scale=(1, 0.8, 0.45), rings=3)


def facade(x0, x1, y, z0, z1, wall, rows, columns, frame, lit_share=0.55, shutters=None, flowers=0.0, strength=2.2):
    """Upper storeys: a wall with cornices and a grid of windows."""
    lib.box((x1 - x0, 0.4, z1 - z0), ((x0 + x1) / 2, y + 0.2, (z0 + z1) / 2), wall)
    lib.box((x1 - x0 + 0.1, 0.22, 0.16), ((x0 + x1) / 2, y - 0.05, z0 + 0.08), M["stone"], bevel=0.04)
    high = (z1 - z0) / max(rows, 1)
    wide = (x1 - x0) / columns
    for r in range(rows):
        for c in range(columns):
            window(x0 + wide * (c + 0.5), z0 + high * (r + 0.52), min(0.95, wide * 0.5), min(1.35, high * 0.6), y, frame,
                   lit=strength if random.random() < lit_share else None, shutters=shutters, flowers=random.random() < flowers)
    # rain pipe
    lib.tube((x1 - 0.14, y - 0.09, 0.0 if z0 < 4 else z0), (x1 - 0.14, y - 0.09, z1), 0.055, M["iron"], sides=10)


def awning(x0, x1, y, z, depth, drop, colours, stripe=0.32):
    """Striped cloth over a shop front with a scalloped edge; returns the height and depth of the edge."""
    mats = [lib.material(f"awning{i}", c, rough=0.8) for i, c in enumerate(colours)]
    n = max(1, round((x1 - x0) / stripe))
    wide = (x1 - x0) / n
    for i in range(n):
        a, b = x0 + i * wide, x0 + (i + 1) * wide
        mat = mats[i % len(mats)]
        verts, faces, steps = [], [], 8
        for j in range(steps + 1):
            t = j / steps
            sag = -math.sin(t * math.pi) * 0.03
            for x in (a, (a + b) / 2, b):
                verts.append((x, y - depth * t, z - drop * t + sag - (0.014 if x == (a + b) / 2 else 0.0) * math.sin(t * math.pi)))
        for j in range(steps):
            k = j * 3
            faces += [(k, k + 1, k + 4, k + 3), (k + 1, k + 2, k + 5, k + 4)]
        lib.mesh("awning", verts, faces, mat, smooth=True)
        edge_z, edge_y = z - drop, y - depth
        points = [(a, edge_y, edge_z), (b, edge_y, edge_z)]
        for j in range(7):
            u = 1 - j / 6
            points.append((a + (b - a) * u, edge_y - 0.004, edge_z - 0.15 - math.sin(u * math.pi) * 0.07))
        lib.mesh("valance", points, [tuple(range(len(points)))], mat)
    lib.tube((x0, y - depth, z - drop), (x1, y - depth, z - drop), 0.022, M["iron"], sides=8)
    for x in (x0 + 0.05, x1 - 0.05):
        lib.tube((x, y - 0.03, z - drop - 0.35), (x, y - depth, z - drop), 0.016, M["iron"], sides=8)
    return z - drop - 0.2, y - depth


def shelves(x0, x1, y, kinds, levels=(0.9, 1.4, 1.9)):
    """Shelves on a back wall filled with jars, bottles, loaves, cups or books."""
    jar = lib.material("jar", (0.75, 0.8, 0.85), rough=0.1, transmission=0.85, ior=1.45)
    fills = [lib.material(f"fill{i}", c, rough=0.7) for i, c in enumerate(
        ((0.35, 0.14, 0.03), (0.6, 0.45, 0.22), (0.16, 0.05, 0.02), (0.42, 0.05, 0.03), (0.12, 0.18, 0.05)))]
    for z in levels:
        lib.box((x1 - x0, 0.28, 0.04), ((x0 + x1) / 2, y - 0.14, z), M["wood"], bevel=0.008)
        x = x0 + 0.1
        while x < x1 - 0.12:
            kind = random.choice(kinds)
            if kind == "jar":
                h = random.uniform(0.14, 0.26)
                lib.tube((x, y - 0.14, z + 0.02), (x, y - 0.14, z + h), 0.055, jar, sides=16)
                lib.tube((x, y - 0.14, z + 0.025), (x, y - 0.14, z + h * random.uniform(0.4, 0.85)), 0.047, random.choice(fills), sides=12)
                lib.tube((x, y - 0.14, z + h), (x, y - 0.14, z + h + 0.025), 0.04, M["brass"], sides=12)
                x += random.uniform(0.14, 0.2)
            elif kind == "bottle":
                mat = random.choice(fills)
                lib.tube((x, y - 0.14, z + 0.02), (x, y - 0.14, z + 0.22), 0.036, mat, sides=12)
                lib.tube((x, y - 0.14, z + 0.22), (x, y - 0.14, z + 0.31), 0.036, mat, 0.012, sides=12)
                x += random.uniform(0.09, 0.14)
            elif kind == "loaf":
                lib.sphere((x + 0.05, y - 0.15, z + 0.09), 0.085, M["bread"], scale=(random.uniform(1.0, 1.6), 0.9, 0.7), rings=10)
                x += random.uniform(0.2, 0.3)
            elif kind == "cup":
                for k in range(random.randint(1, 3)):
                    lib.tube((x, y - 0.14, z + 0.02 + k * 0.055), (x, y - 0.14, z + 0.085 + k * 0.055), 0.034, M["china"], 0.048, sides=14)
                x += 0.13
            else:  # books
                for _ in range(random.randint(3, 8)):
                    thick, h = random.uniform(0.028, 0.06), random.uniform(0.2, 0.34)
                    lib.box((thick * 0.94, 0.2, h), (x, y - 0.14, z + 0.02 + h / 2), random.choice(M["books"]), bevel=0.004)
                    if random.random() < 0.5:
                        lib.box((thick * 0.95, 0.202, 0.016), (x, y - 0.14, z + 0.02 + h * 0.8), M["brass"])
                    x += thick
                x += random.uniform(0.01, 0.09)


def book_leathers():
    M["books"] = [lib.material(f"book{i}", c, rough=0.55) for i, c in enumerate(
        ((0.2, 0.025, 0.018), (0.025, 0.08, 0.05), (0.02, 0.035, 0.1), (0.2, 0.1, 0.028), (0.09, 0.05, 0.03),
         (0.42, 0.32, 0.18), (0.12, 0.02, 0.06), (0.02, 0.02, 0.022)))]


def room(x0, x1, y, deep, top, wall):
    """Floor, walls and ceiling of the room behind a shop front standing at depth y."""
    mid, wide = (x0 + x1) / 2, x1 - x0
    lib.box((wide, deep, 0.06), (mid, y + deep / 2 + 0.1, 0.03), M["floor"])
    lib.box((wide + 0.2, 0.15, top), (mid, y + deep + 0.15, top / 2), wall)
    for x in (x0 - 0.06, x1 + 0.06):
        lib.box((0.12, deep, top), (x, y + deep / 2 + 0.12, top / 2), wall)
    lib.box((wide + 0.2, deep, 0.12), (mid, y + deep / 2 + 0.12, top + 0.06), M["wood"])


def front(x0, x1, y, paint, door=None, top=2.75, riser=0.55, panes=3, board=0.55):
    """The joinery of a shop front: stall riser, glazing bars, door and sign board."""
    mid = (x0 + x1) / 2
    lib.box((x1 - x0 + 0.3, 0.2, board), (mid, y - 0.02, top + board / 2), paint, bevel=0.02)
    lib.box((x1 - x0 + 0.5, 0.34, 0.09), (mid, y - 0.1, top + board + 0.04), paint, bevel=0.025)
    lib.box((x1 - x0 - 0.2, 0.05, board - 0.2), (mid, y - 0.13, top + board / 2), paint, bevel=0.012)
    for x in (x0 - 0.09, x1 + 0.09):
        lib.box((0.22, 0.26, top), (x, y - 0.03, top / 2), paint, bevel=0.025)
        lib.box((0.27, 0.31, 0.14), (x, y - 0.05, 0.07), M["stone"], bevel=0.02)
    spans = [(x0, x1)] if door is None else [(x0, door[0]), (door[1], x1)]
    for a, b in spans:
        if b - a < 0.2:
            continue
        lib.box((b - a, 0.14, riser), ((a + b) / 2, y, riser / 2), paint, bevel=0.012)
        for k in range(max(1, int((b - a) / 0.8))):
            wide = (b - a) / max(1, int((b - a) / 0.8))
            lib.box((wide - 0.16, 0.03, riser - 0.2), (a + wide * (k + 0.5), y - 0.08, riser / 2), paint, bevel=0.02)
        lib.box((b - a + 0.05, 0.2, 0.05), ((a + b) / 2, y - 0.03, riser + 0.02), paint, bevel=0.012)
        count = max(1, round((b - a) / ((x1 - x0) / panes)))
        for k in range(count + 1):
            lib.box((0.06, 0.09, top - riser), (a + (b - a) * k / count, y, (top + riser) / 2), paint, bevel=0.008)
        for z in (top - 0.52, top - 0.02):
            lib.box((b - a, 0.08, 0.05), ((a + b) / 2, y, z), paint, bevel=0.008)
        for k in range(count * 4 + 1):  # small panes above the transom
            lib.box((0.022, 0.05, 0.5), (a + (b - a) * k / (count * 4), y, top - 0.27), paint)
        lib.mesh("glass", [(a, y + 0.02, riser), (b, y + 0.02, riser), (b, y + 0.02, top), (a, y + 0.02, top)],
                 [(0, 1, 2, 3)], M["pane"])
    if door:
        a, b = door
        for x in (a + 0.06, b - 0.06):
            lib.box((0.12, 0.09, top - 0.55), (x, y + 0.04, (top - 0.55) / 2), paint, bevel=0.01)
        for z, h in ((0.2, 0.4), (0.95, 0.12), (top - 0.6, 0.14)):
            lib.box((b - a, 0.08, h), ((a + b) / 2, y + 0.04, z), paint, bevel=0.01)
        lib.box((0.03, 0.05, top - 0.6), ((a + b) / 2, y + 0.04, (top - 0.6) / 2 + 0.35), paint)
        lib.box((b - a, 0.09, 0.06), ((a + b) / 2, y, top - 0.5), paint, bevel=0.008)
        lib.mesh("glass", [(a, y + 0.05, 0.4), (b, y + 0.05, 0.4), (b, y + 0.05, top), (a, y + 0.05, top)],
                 [(0, 1, 2, 3)], M["pane"])
        lib.sphere((a + 0.17, y - 0.03, 1.05), 0.035, M["brass"], rings=10)
        lib.box((b - a + 0.1, 0.4, 0.1), ((a + b) / 2, y - 0.15, 0.05), M["stone"], bevel=0.02)


def pendant(at, top, power=22):
    x, y, z = at
    lib.tube((x, y, z + 0.12), (x, y, top), 0.006, M["iron"], sides=6)
    lib.tube((x, y, z + 0.14), (x, y, z - 0.03), 0.045, M["brass"], 0.16, sides=24)
    lamp((x, y, z - 0.01), power, radius=0.045)


def wall_lantern(x, y, z, power=16):
    lib.tube((x, y, z + 0.2), (x, y - 0.24, z + 0.24), 0.014, M["iron"], sides=8)
    cx, cy = x, y - 0.24
    for dx in (-0.07, 0.07):
        for dy in (-0.07, 0.07):
            lib.tube((cx + dx, cy + dy, z - 0.16), (cx + dx * 1.35, cy + dy * 1.35, z + 0.11), 0.008, M["iron"], sides=6)
    lib.box((0.17, 0.17, 0.025), (cx, cy, z - 0.17), M["iron"])
    lib.tube((cx, cy, z + 0.11), (cx, cy, z + 0.22), 0.14, M["iron"], 0.02, sides=4)
    lamp((cx, cy, z - 0.04), power, radius=0.042)


def table_setting(at, cup=True):
    x, y, z = at
    if cup:
        lib.tube((x, y, z), (x, y, z + 0.008), 0.075, M["china"], sides=24)
        lib.tube((x, y, z + 0.008), (x, y, z + 0.08), 0.034, M["china"], 0.052, sides=24)
        lib.tube((x, y, z + 0.074), (x, y, z + 0.081), 0.046, lib.material("coffee", (0.07, 0.025, 0.008), rough=0.2), sides=24)


def swinging(objects, group):
    for obj in objects:
        obj["swing"] = group


def sign_board(scene_objects_before, pivot, kind, paint):
    """A board hanging on two rings below a bracket, with a simple painted emblem. It swings."""
    x, y, z = pivot
    before = set(bpy.context.scene.collection.objects)
    for dx in (-0.2, 0.2):
        lib.tube((x + dx, y, z), (x + dx, y, z - 0.14), 0.008, M["iron"], sides=6)
    lib.tube((x, y - 0.025, z - 0.46), (x, y + 0.025, z - 0.46), 0.34, M["brass"], sides=48)
    lib.tube((x, y - 0.034, z - 0.46), (x, y + 0.034, z - 0.46), 0.3, paint, sides=48)
    gold = lib.material("emblem", (0.85, 0.62, 0.25), rough=0.3, metal=0.9, emission=(0.8, 0.55, 0.2), strength=0.25)
    f = y - 0.045
    if kind == "cup":
        lib.mesh("cup", [(x - 0.14, f, z - 0.44), (x + 0.1, f, z - 0.44), (x + 0.06, f, z - 0.61), (x - 0.1, f, z - 0.61)],
                 [(0, 1, 2, 3)], gold)
        for k in range(14):
            a, b = -1.3 + k * 0.2, -1.1 + k * 0.2
            lib.tube((x + 0.1 + math.cos(a) * 0.075, f, z - 0.5 + math.sin(a) * 0.065),
                     (x + 0.1 + math.cos(b) * 0.075, f, z - 0.5 + math.sin(b) * 0.065), 0.011, gold, sides=6)
        lib.box((0.34, 0.01, 0.022), (x - 0.02, f, z - 0.635), gold)
        for i, dx in enumerate((-0.08, -0.02, 0.04)):
            for k in range(8):
                a, b = k / 8, (k + 1) / 8
                lib.tube((x + dx + math.sin(a * 6 + i) * 0.018, f, z - 0.41 + a * 0.15),
                         (x + dx + math.sin(b * 6 + i) * 0.018, f, z - 0.41 + b * 0.15), 0.008, gold, sides=5)
    elif kind == "bread":
        lib.sphere((x, f, z - 0.48), 0.13, gold, scale=(1.5, 0.12, 0.8), rings=16)
        for dx in (-0.09, 0.0, 0.09):
            lib.tube((x + dx - 0.035, f - 0.022, z - 0.545), (x + dx + 0.035, f - 0.022, z - 0.425), 0.012, paint, sides=6)
    else:  # an open book
        for side in (-1, 1):
            lib.mesh("page", [(x, f, z - 0.58), (x + side * 0.19, f, z - 0.54), (x + side * 0.19, f, z - 0.34), (x, f, z - 0.39)],
                     [(0, 1, 2, 3)], gold)
            for k in range(3):
                lib.tube((x + side * 0.03, f - 0.006, z - 0.44 - k * 0.045), (x + side * 0.16, f - 0.006, z - 0.41 - k * 0.045),
                         0.006, paint, sides=5)
    swinging(set(bpy.context.scene.collection.objects) - before, 1)


def bracket(x, wall_y, out_y, z):
    lib.tube((x, wall_y, z + 0.03), (x, out_y - 0.25, z + 0.03), 0.018, M["iron"], sides=8)
    lib.tube((x, wall_y, z - 0.35), (x, wall_y - (wall_y - out_y) * 0.8, z + 0.03), 0.012, M["iron"], sides=8)


def place(build, origin, turn):
    """Builds something facing the viewer around the origin, then sets it into the scene turned."""
    before = set(bpy.context.scene.collection.objects)
    build()
    holder = lib.link_object("holder", None)
    for obj in set(bpy.context.scene.collection.objects) - before - {holder}:
        if obj.parent is None:
            obj.parent = holder
    holder.location, holder.rotation_euler = origin, (0, 0, turn)
    return holder


def screen(scene, cam, label, point):
    at = world_to_camera_view(scene, cam, Vector(point))
    print("RENDERED", label, round(at.x, 4), round(1 - at.y, 4))


def finish(scene, name, exposure, depth_range, samples=320):
    """Renders the swinging things as a transparent layer of their own, then the scene without them."""
    movers = [o for o in scene.collection.objects if o.get("swing")]
    if movers:
        volumes = [o for o in scene.collection.objects if o.get("volume")]
        for obj in scene.collection.objects:
            if obj.type != "LIGHT" and not obj.get("swing"):
                obj.is_holdout = True
        for obj in volumes:
            obj.hide_render = True
        scene.render.engine = "CYCLES"
        lib._use_gpu(scene)
        scene.render.resolution_x, scene.render.resolution_y = (960, 540) if lib.DRAFT else (2560, 1440)
        scene.cycles.samples = 32 if lib.DRAFT else 128
        scene.cycles.use_denoising = True
        scene.render.film_transparent = True
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Medium High Contrast"
        scene.view_settings.exposure = exposure
        scene.render.image_settings.file_format = "PNG"
        scene.render.image_settings.color_mode = "RGBA"
        target = lib.out_dir(name)
        scene.render.filepath = str(target / "sprites.png")
        bpy.ops.render.render(write_still=True)
        scene.render.film_transparent = False
        for obj in scene.collection.objects:
            obj.is_holdout = False
        for obj in volumes:
            obj.hide_render = False
        for obj in movers:
            obj.hide_render = True
    if "--layer-only" not in sys.argv:
        lib.render(name, samples=samples, exposure=exposure, depth_range=depth_range)
