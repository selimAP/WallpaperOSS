"""A lighthouse on a rocky headland in the blue hour."""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector, noise

scene = lib.reset(seed=23)
lib.sky("qwantani_moonrise_puresky", strength=0.42, camera_strength=0.27, rotation=math.radians(-35),
        tint=(0.68, 0.76, 1.18))

SEA = 0.0
BASE = Vector((9.0, 62.0, 0.0))


def headland(x, y):
    d = math.hypot((x - BASE.x - 8) / 1.55, y - BASE.y)
    h = 12.5 * max(0.0, 1.0 - (d / 22.0) ** 2) ** 0.55
    crags = abs(noise.noise(Vector((x * 0.16, y * 0.16, 2)))) * 4.5 + abs(noise.noise(Vector((x * 0.5, y * 0.5, 9)))) * 1.4 \
        + noise.noise(Vector((x * 1.6, y * 1.6, 4))) * 0.35
    flat = math.exp(-(math.hypot(x - BASE.x, y - BASE.y) / 5.0) ** 4)
    return (h + crags * min(1.0, h / 4) - 1.4) * (1 - flat) + 11.4 * flat


rock = lib.pbr("rock_wall_08", scale=0.14, tint=(0.55, 0.46, 0.38), bump=11.0)
lib.grid(80, 56, 520, 360, lambda x, y: headland(x + BASE.x + 8, y + BASE.y), rock, (BASE.x + 8, BASE.y, 0), smooth=False)
BASE.z = 11.3
for _ in range(900):
    a, r = random.uniform(0, math.tau), random.uniform(7, 25)
    x, y = BASE.x + 8 + math.cos(a) * r * 1.55, BASE.y + math.sin(a) * r
    kind = random.choice(("rock_moss_set_01", "rock_moss_set_02"))
    lib.model(kind, (x, y, max(headland(x, y), SEA - 0.4) - 0.7), rotation_z=random.uniform(0, 6),
              scale=random.uniform(0.35, 1.7), only=random.randrange(6))
for x, y, s in ((-13, 20, 1.3), (-16, 27, 1.9), (15, 18, 1.1), (-8, 44, 0.9), (22, 29, 1.6)):
    lib.model("rock_moss_set_01", (x, y, SEA - 1.0), rotation_z=x, scale=s * 1.5, only=abs(x) % 6)
for _ in range(2600):
    a, r = random.uniform(0, math.tau), random.uniform(3.0, 19)
    x, y = BASE.x + math.cos(a) * r, BASE.y + math.sin(a) * r
    lib.model("grass_medium_01", (x, y, headland(x, y) - 0.1), rotation_z=random.uniform(0, 6),
              scale=random.uniform(1.2, 2.6), only=random.randrange(12))

white = lib.pbr("white_rough_plaster", scale=0.55, tint=(0.82, 0.8, 0.76), bump=2.0)
red = lib.pbr("white_rough_plaster", scale=0.55, tint=(0.34, 0.025, 0.018), bump=2.0)
iron = lib.material("iron", (0.02, 0.022, 0.025), rough=0.4, metal=0.8)
glass = lib.material("lantern glass", (0.8, 0.9, 1.0), emission=(1.0, 0.82, 0.48), strength=17)
warm = lib.material("window", (1.0, 0.7, 0.35), emission=(1.0, 0.6, 0.22), strength=6)
z, radius = BASE.z, 2.5
for i, mat in enumerate((white, white, red, white, white)):
    lib.tube((BASE.x, BASE.y, z), (BASE.x, BASE.y, z + 3.0), radius, mat, radius - 0.2, sides=48)
    z += 3.0
    radius -= 0.2
lib.tube((BASE.x, BASE.y, z), (BASE.x, BASE.y, z + 0.28), 2.15, iron, sides=48)
for k in range(28):
    a = k / 28 * math.tau
    p = Vector((BASE.x + math.cos(a) * 2.05, BASE.y + math.sin(a) * 2.05, z + 0.28))
    lib.tube(p, p + Vector((0, 0, 0.95)), 0.035, iron, sides=6)
    q = Vector((BASE.x + math.cos(a + math.tau / 28) * 2.05, BASE.y + math.sin(a + math.tau / 28) * 2.05, z + 1.23))
    lib.tube(p + Vector((0, 0, 0.95)), q, 0.045, iron, sides=6)
lamp_at = Vector((BASE.x, BASE.y, z + 1.45))
lib.tube((BASE.x, BASE.y, z + 0.28), (BASE.x, BASE.y, z + 0.6), 1.35, iron, sides=32)
lib.tube((BASE.x, BASE.y, z + 0.6), (BASE.x, BASE.y, z + 2.35), 1.12, glass, sides=16, mask=(1, 0))
for k in range(12):
    a = k / 12 * math.tau + 0.1
    p = Vector((BASE.x + math.cos(a) * 1.16, BASE.y + math.sin(a) * 1.16, z + 0.6))
    lib.tube(p, p + Vector((0, 0, 1.75)), 0.055, iron, sides=6)
lib.tube((BASE.x, BASE.y, z + 2.35), (BASE.x, BASE.y, z + 3.35), 1.5, red, 0.18, sides=32)
lib.sphere((BASE.x, BASE.y, z + 3.5), 0.22, iron)
for k, height in enumerate((2.4, 5.6, 8.6, 11.4)):
    r = 2.5 - 0.2 * (height / 3.0) + 0.03
    a = -math.pi / 2 - 0.28 + 0.12 * (k % 2)
    lib.box((0.42, 0.12, 0.66), (BASE.x + math.cos(a) * r, BASE.y + math.sin(a) * r, BASE.z + height), warm,
            rotation=(0, 0, a + math.pi / 2), mask=(1, 0))
# keeper's house
hx, hy = BASE.x + 6.0, BASE.y + 1.0
hz = headland(hx, hy) - 0.4
lib.box((5.2, 4.0, 3.1), (hx, hy, hz + 1.55), white)
for side in (-1, 1):
    lib.box((5.7, 2.75, 0.16), (hx, hy + side * 1.15, hz + 3.75), lib.material("roof", (0.12, 0.018, 0.012), rough=0.6),
            rotation=(-side * 0.62, 0, 0))
lib.mesh("gable", [(hx - 2.6, hy - 2.0, hz + 3.1), (hx - 2.6, hy + 2.0, hz + 3.1), (hx - 2.6, hy, hz + 4.5)], [(0, 1, 2)], white)
for dx in (-1.4, 0.7):
    lib.box((0.75, 0.1, 0.9), (hx + dx, hy - 2.02, hz + 1.55), warm, mask=(1, 0))
lib.light("POINT", (hx, hy - 3.0, hz + 1.6), 90, (1.0, 0.6, 0.25), size=0.5)

water = lib.material("sea", (0.002, 0.016, 0.028), rough=0.11, ior=1.33)
tree = water.node_tree
bsdf = [n for n in tree.nodes if n.type == "BSDF_PRINCIPLED"][0]
coords = tree.nodes.new("ShaderNodeNewGeometry")
chain = None
for scale, strength, distance in ((0.07, 0.5, 1.8), (0.33, 0.45, 0.45), (1.4, 0.35, 0.09)):
    wave, mapping, bump = (tree.nodes.new(t) for t in ("ShaderNodeTexNoise", "ShaderNodeMapping", "ShaderNodeBump"))
    mapping.inputs["Scale"].default_value = (scale, scale * 1.6, scale)
    wave.inputs["Scale"].default_value, wave.inputs["Detail"].default_value = 1.0, 3.0
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = strength, distance
    tree.links.new(coords.outputs["Position"], mapping.inputs[0])
    tree.links.new(mapping.outputs[0], wave.inputs["Vector"])
    tree.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    if chain:
        tree.links.new(chain.outputs[0], bump.inputs["Normal"])
    chain = bump
tree.links.new(chain.outputs[0], bsdf.inputs["Normal"])
lib.box((6000, 6000, 0.1), (0, 2800, SEA), water, mask=(0, 1))

lib.light("POINT", lamp_at + Vector((0, -2.4, 0)), 500, (1.0, 0.72, 0.4), size=0.6).visible_camera = False
lib.light("SUN", (-40, -10, 25), 0.75, (0.55, 0.7, 1.0), target=(10, 60, 5))
lib.haze((500, 380, 40), (0, 180, 12), 0.0022, color=(0.55, 0.68, 1.0), anisotropy=0.5)
cam = lib.camera((-2.0, -6.0, 7.5), (-1.5, 60.0, 15.0), lens=38)
cam.data.clip_end = 9000.0
bpy.context.view_layer.update()
for label, p in (("lamp", lamp_at), ("horizon", Vector((-2000, 6000, SEA)))):
    at = world_to_camera_view(scene, cam, p)
    print("RENDERED", label, round(at.x, 4), round(1 - at.y, 4))
lib.render("lighthouse", samples=256, exposure=0.3, depth_range=(5.0, 300.0))
