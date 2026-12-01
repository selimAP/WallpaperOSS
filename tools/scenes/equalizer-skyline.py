"""A city seen from across the bay at blue hour: towers in several rows, lit windows and a quay.

Only what stands above the water is rendered; the wallpaper builds the water and its reflections.
The masks: g = buildings, b = a number per building (which music band drives its lights).
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib
from mathutils import Vector

scene = lib.reset(seed=23)
lib.sky("qwantani_dusk_2_puresky", strength=0.085, rotation=math.radians(205), tint=(0.5, 0.64, 1.0), contrast=1.25)
WATERLINE = 0.64  # share of the picture height, from the top


def facade(name, wall, warm, floor_high, bay, share, glass):
    mat = bpy.data.materials.new(name)
    tree, new, link = lib._nodes(mat)
    out, bsdf, where = new("ShaderNodeOutputMaterial"), new("ShaderNodeBsdfPrincipled"), new("ShaderNodeNewGeometry")
    info = new("ShaderNodeObjectInfo")
    split = new("ShaderNodeSeparateXYZ")
    link(where.outputs["Position"], split.inputs[0])

    def math_node(operation, a, b=None):
        node = new("ShaderNodeMath")
        node.operation = operation
        for index, value in enumerate((a, b)):
            if value is None:
                continue
            if isinstance(value, (int, float)):
                node.inputs[index].default_value = value
            else:
                link(value, node.inputs[index])
        return node.outputs[0]

    u = math_node("DIVIDE", math_node("ADD", split.outputs["X"], split.outputs["Y"]), bay)
    v = math_node("DIVIDE", split.outputs["Z"], floor_high)
    cell, row = new("ShaderNodeCombineXYZ"), new("ShaderNodeCombineXYZ")
    link(math_node("FLOOR", u), cell.inputs[0])
    link(math_node("FLOOR", v), cell.inputs[1])
    link(math_node("MULTIPLY", info.outputs["Random"], 97.0), cell.inputs[2])
    link(math_node("FLOOR", v), row.inputs[1])
    link(math_node("MULTIPLY", info.outputs["Random"], 53.0), row.inputs[2])
    chance, floors = new("ShaderNodeTexWhiteNoise"), new("ShaderNodeTexWhiteNoise")
    chance.noise_dimensions = floors.noise_dimensions = "3D"
    link(cell.outputs[0], chance.inputs["Vector"])
    link(row.outputs[0], floors.inputs["Vector"])
    pick = new("ShaderNodeSeparateColor")
    link(chance.outputs["Color"], pick.inputs[0])
    # single lit windows plus whole floors where somebody still works
    lit = math_node("MAXIMUM", math_node("GREATER_THAN", pick.outputs[0], 1.0 - share),
                    math_node("MULTIPLY", math_node("GREATER_THAN", floors.outputs["Value"], 0.9), math_node("GREATER_THAN", pick.outputs[1], 0.18)))
    fu, fv = math_node("FRACT", u), math_node("FRACT", v)
    frame = math_node("MULTIPLY", math_node("MULTIPLY", math_node("GREATER_THAN", fu, 0.12), math_node("LESS_THAN", fu, 0.86)),
                      math_node("MULTIPLY", math_node("GREATER_THAN", fv, 0.24), math_node("LESS_THAN", fv, 0.8)))
    power = math_node("MULTIPLY", math_node("MULTIPLY", frame, lit), math_node("ADD", math_node("POWER", pick.outputs[1], 2.0), 0.12))
    power = math_node("MULTIPLY", power, 2.1)
    hue = new("ShaderNodeMix")
    hue.data_type = "RGBA"
    link(math_node("GREATER_THAN", pick.outputs[2], 0.74), hue.inputs[0])
    hue.inputs[6].default_value = (*warm, 1)
    hue.inputs[7].default_value = (0.55, 0.75, 1.0, 1)
    link(hue.outputs[2], bsdf.inputs["Emission Color"])
    link(power, bsdf.inputs["Emission Strength"])
    base = new("ShaderNodeMix")
    base.data_type = "RGBA"
    link(frame, base.inputs[0])
    base.inputs[6].default_value = (*wall, 1)
    base.inputs[7].default_value = (*glass, 1)
    link(base.outputs[2], bsdf.inputs["Base Color"])
    link(math_node("SUBTRACT", 0.55, math_node("MULTIPLY", frame, 0.47)), bsdf.inputs["Roughness"])
    link(math_node("MULTIPLY", frame, 0.75), bsdf.inputs["Metallic"])
    link(bsdf.outputs[0], out.inputs[0])
    return mat


facades = [facade(f"facade{i}", *values) for i, values in enumerate((
    ((0.12, 0.11, 0.1), (1.0, 0.66, 0.32), 3.6, 2.6, 0.3, (0.1, 0.14, 0.2)),
    ((0.03, 0.045, 0.065), (1.0, 0.78, 0.5), 3.3, 1.7, 0.22, (0.16, 0.24, 0.34)),
    ((0.2, 0.15, 0.11), (1.0, 0.55, 0.2), 3.9, 3.4, 0.34, (0.08, 0.09, 0.12)),
    ((0.05, 0.06, 0.07), (0.92, 0.88, 0.75), 3.2, 6.5, 0.2, (0.22, 0.3, 0.38)),
    ((0.28, 0.27, 0.25), (1.0, 0.7, 0.38), 3.5, 2.1, 0.26, (0.09, 0.12, 0.17))))]
steel = lib.material("steel", (0.2, 0.22, 0.25), rough=0.35, metal=0.9)
roof = lib.material("roof", (0.025, 0.028, 0.035), rough=0.6)
beacon = lib.material("beacon", (1, 0.05, 0.02), emission=(1.0, 0.04, 0.01), strength=22)
crown = [lib.material(f"crown{i}", c, emission=c, strength=5) for i, c in enumerate(((0.3, 0.7, 1.0), (1.0, 0.6, 0.25), (0.85, 0.9, 1.0)))]


def tower(x, y, wide, deep, high, number):
    mask = (1.0, number)
    mat = random.choice(facades)
    style = random.random()
    parts = []
    if style < 0.3:  # stepped
        z = 0.0
        for k, share in enumerate((0.55, 0.28, 0.17)):
            s = 1.0 - k * 0.22
            parts.append(lib.box((wide * s, deep * s, high * share), (x, y, z + high * share / 2), mat, mask=mask))
            z += high * share
    elif style < 0.5:  # round
        parts.append(lib.tube((x, y, 0), (x, y, high), wide * 0.52, mat, sides=40, mask=mask))
    elif style < 0.62:  # tapering
        parts.append(lib.tube((x, y, 0), (x, y, high), wide * 0.66, mat, wide * 0.3, sides=8, mask=mask))
    else:
        parts.append(lib.box((wide, deep, high), (x, y, high / 2), mat, mask=mask))
        if random.random() < 0.6:
            parts.append(lib.box((wide * 0.55, deep * 0.55, high * 0.08), (x + wide * 0.12, y, high * 1.04), mat, mask=mask))
    top = high * (1.08 if style >= 0.62 else 1.0)
    if high > 48 and random.random() < 0.55:
        lib.box((wide * 0.3, deep * 0.3, 3.0), (x, y, top + 1.5), roof, mask=mask)
        if random.random() < 0.55:
            height = random.uniform(8, 28)
            lib.tube((x, y, top), (x, y, top + height), 0.45, steel, 0.08, sides=8, mask=mask)
            lib.sphere((x, y, top + height + 0.4), 0.55, beacon, mask=mask, rings=6)
    if high > 70 and random.random() < 0.5:
        light = random.choice(crown)
        for dx, dy, sx, sy in ((0, -1, 1, 0), (-1, 0, 0, 1), (1, 0, 0, 1)):
            s = 0.62 if style < 0.3 else 1.0
            lib.box((wide * s * sx + 0.5, deep * s * sy + 0.5, 0.8), (x + dx * wide * s / 2, y + dy * deep * s / 2, high - 0.6), light, mask=mask)


# the camera looks along +y; the shore lies 420 m away and runs across the whole view
SHORE = 420.0
for row, (distance, low, tall, gap) in enumerate(((SHORE + 22, 12, 54, 3.0), (SHORE + 75, 28, 100, 6.0),
                                                   (SHORE + 160, 40, 138, 9.0), (SHORE + 300, 25, 115, 12.0))):
    x = -300.0 - row * 60
    while x < 300 + row * 60:
        wide = random.uniform(13, 30)
        centre = math.exp(-((x - 35) / 170) ** 2)  # downtown stands in the middle right
        high = random.uniform(low, low + (tall - low) * (0.25 + 0.75 * centre)) * (1.0 if random.random() > 0.06 else 1.3)
        tower(x + wide / 2, distance + random.uniform(-14, 14), wide, random.uniform(13, 28), high, random.uniform(0.08, 1.0))
        x += wide + random.uniform(0.5, gap * 3.5)
for x, high in ((-6, 172), (96, 146)):  # two landmarks
    lib.tube((x, SHORE + 130, 0), (x, SHORE + 130, high * 0.82), 17, facades[1], 10, sides=48, mask=(1, 0.45))
    lib.tube((x, SHORE + 130, high * 0.82), (x, SHORE + 130, high), 10, facades[3], 3, sides=48, mask=(1, 0.45))
    lib.tube((x, SHORE + 130, high), (x, SHORE + 130, high + 34), 1.1, steel, 0.1, sides=8, mask=(1, 0.45))
    lib.sphere((x, SHORE + 130, high + 34.5), 0.8, beacon, mask=(1, 0.45), rings=6)
    for k in range(3):
        z = high * (0.82 + k * 0.06)
        r = 10.6 - k * 2.2
        lib.tube((x, SHORE + 130, z), (x, SHORE + 130, z + 0.9), r, crown[2], sides=48, mask=(1, 0.45))
# a suspension bridge in front of the left half of the city
deck = SHORE - 25
lib.box((240, 7, 1.4), (-175, deck, 9), roof)
for x in (-165.0, -82.0):
    for dy in (-3.2, 3.2):
        lib.box((2.4, 1.4, 44), (x, deck + dy, 22), steel)
    for z in (27, 42):
        lib.box((2.0, 8, 1.6), (x, deck, z), steel)
    lib.sphere((x, deck, 45.5), 0.6, beacon, rings=6)
lamp = lib.material("bridge lamp", (1, 0.75, 0.45), emission=(1.0, 0.65, 0.3), strength=14)
for a, b, start, end, sag in ((-215, -165, 10, 43, 5), (-165, -82, 43, 43, 31), (-82, -32, 43, 10, 5)):
    previous = None
    for i in range(33):
        t = i / 32
        p = (a + (b - a) * t, deck - 3.2, start + (end - start) * t - sag * 4 * t * (1 - t))
        if previous:
            lib.tube(previous, p, 0.22, steel, sides=5)
            lib.tube((p[0], deck - 3.2, 9), p, 0.08, steel, sides=4)
        if i % 2 == 0:
            lib.sphere((p[0], deck - 3.4, p[2]), 0.32, lamp, rings=4)
        previous = p
for x in range(-290, -32, 8):
    lib.sphere((x, deck - 3.6, 10.2), 0.38, lamp, rings=4)
# quay: wall, promenade lamps, trees and low houses at the water
lib.box((900, 30, 3.0), (0, SHORE + 12, 1.0), lib.material("quay", (0.06, 0.055, 0.05), rough=0.8))
orange = lib.material("quay lamp", (1, 0.6, 0.25), emission=(1.0, 0.48, 0.12), strength=26)
white = lib.material("quay lamp white", (0.8, 0.9, 1.0), emission=(0.7, 0.85, 1.0), strength=20)
x = -330.0
while x < 340:
    lib.tube((x, SHORE - 2, 2.5), (x, SHORE - 2, 6.5), 0.12, steel, sides=5)
    lib.sphere((x, SHORE - 2, 6.8), random.uniform(0.35, 0.55), orange if random.random() < 0.82 else white, rings=6)
    x += random.uniform(4.5, 9.0)
leaf = lib.material("tree", (0.012, 0.03, 0.018), rough=0.9)
for _ in range(240):
    x = random.uniform(-330, 330)
    lib.sphere((x, SHORE + random.uniform(1, 6), random.uniform(3.4, 4.6)), random.uniform(1.2, 2.6), leaf, scale=(1, 1, 0.9), rings=7)
for _ in range(90):
    x, wide, high = random.uniform(-340, 340), random.uniform(6, 18), random.uniform(5, 13)
    tower_y = SHORE + random.uniform(8, 18)
    lib.box((wide, 8, high), (x, tower_y, high / 2 + 2), random.choice(facades), mask=(1, random.uniform(0.08, 1.0)))
# hills behind
hill = lib.material("hill", (0.012, 0.018, 0.03), rough=1.0)
for x, y, r, h in ((-620, 1250, 420, 85), (-150, 1500, 520, 130), (520, 1300, 430, 95), (900, 1100, 330, 120)):
    lib.sphere((x, y, 0), 1.0, hill, scale=(r, 120, h), rings=40)
for x, power, colour in ((-200, 9e5, (1.0, 0.55, 0.3)), (40, 1.5e6, (0.45, 0.6, 1.0)), (260, 9e5, (1.0, 0.5, 0.35))):
    lib.light("AREA", (x, SHORE - 90, 40), power * 0.035, colour, size=60, target=(x, SHORE + 80, 40))
lib.haze((1400, 900, 120), (0, SHORE + 500, 55), 0.00075, color=(0.5, 0.65, 1.0), anisotropy=0.25)

cam = lib.camera((0, 0, 9.0), (0, SHORE, 9.0), lens=36)
cam.data.shift_y = (WATERLINE - 0.5) * 9 / 16
cam.data.clip_end = 5000.0
lib.render("equalizer-skyline", samples=192, exposure=0.05, depth_range=(300.0, 1400.0), aux_exact=False)
