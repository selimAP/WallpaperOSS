import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector, noise

scene = lib.reset(seed=11)
lib.sky("rogland_clear_night", strength=0.06, camera_strength=0.3, rotation=math.radians(-80),
        tilt=math.radians(12), contrast=2.3, tint=(0.7, 0.82, 1.2))
# Only the direct view shows the starry sky. For light and mirrors it is an even night blue:
# single bright stars would otherwise stand on the lake as glaring white columns above the fire.
tree = scene.world.node_tree
background = next(n for n in tree.nodes if n.type == "BACKGROUND")
colour = background.inputs[0].links[0].from_socket
path, mix = (tree.nodes.new(t) for t in ("ShaderNodeLightPath", "ShaderNodeMix"))
mix.data_type = "RGBA"
tree.links.new(path.outputs["Is Camera Ray"], mix.inputs[0])
mix.inputs[6].default_value = (0.5, 0.8, 1.6, 1)
tree.links.new(colour, mix.inputs[7])
tree.links.new(mix.outputs[2], background.inputs[0])


def ground_height(x, y):
    d = math.hypot(x, y)
    lumps = noise.noise(Vector((x * 0.7, y * 0.7, 0.3))) * 0.12 + noise.noise(Vector((x * 3, y * 3, 2))) * 0.025
    # the meadow runs down into a lake; the far shore rises into wooded hills
    shore = y + noise.noise(Vector((x * 0.11, 0.3, 7))) * 2.6
    down = max(0.0, min(1.0, (shore - 5.6) / 2.2))
    far = max(0.0, y - 31.0)
    hills = far ** 1.15 * 0.2 * (0.8 + 0.7 * noise.noise(Vector((x * 0.07, y * 0.02, 5))))
    return lumps * min(1.0, max(0.0, d - 0.9)) * (1.0 - down) - 1.5 * down + hills - 0.02


soil = lib.pbr("forrest_ground_01", scale=0.55, tint=(0.42, 0.3, 0.19), rough_scale=1.3)
lib.grid(90, 90, 600, 600, ground_height, soil)

lib.model("stone_fire_pit", (0, 0, -0.17), scale=0.95)
bark = lib.pbr("bark_brown_02", scale=3.5, tint=(0.35, 0.24, 0.18), bump=3.0)
# the ends in the middle of the fire have burnt black
charred = lib.pbr("bark_brown_02", scale=5.0, tint=(0.025, 0.018, 0.015), bump=6.0, rough_scale=1.4)
ember = lib.material("ember", (0.02, 0.005, 0.0), emission=(1.0, 0.09, 0.004), strength=1.5)
hot = lib.material("hot", (0.02, 0.005, 0.0), emission=(1.0, 0.22, 0.015), strength=3.2)
for i in range(7):
    a = i / 7 * math.tau + random.uniform(-0.2, 0.2)
    start = Vector((math.cos(a) * 0.46, math.sin(a) * 0.46, 0.08))
    end = Vector((math.cos(a + 2.6) * 0.07, math.sin(a + 2.6) * 0.07, random.uniform(0.27, 0.4)))
    burnt = start.lerp(end, 0.62)
    lib.tube(start, burnt, 0.058, bark, 0.048, sides=14)
    lib.tube(burnt, end, 0.047, charred, 0.02, sides=14)
for i in range(2600):
    a, r = random.uniform(0, math.tau), random.random() ** 0.7 * 0.4
    p = (math.cos(a) * r, math.sin(a) * r, 0.025 + random.random() * 0.06 * (1 - r * 2))
    glowing = random.random() < 0.4 * (1 - r)
    coal = lib.sphere(p, random.uniform(0.004, 0.015), (hot if r < 0.13 else ember) if glowing else bark,
                      scale=(random.uniform(0.9, 1.8), random.uniform(0.7, 1.2), 0.6), rings=3, mask=(1 if glowing else 0, 0))
    coal.rotation_euler = (random.uniform(-0.5, 0.5), random.uniform(-0.5, 0.5), random.uniform(0, 6))
    for polygon in coal.data.polygons:
        polygon.use_smooth = False

# the light of the flames
for z, power, size in ((0.6, 52, 0.2), (1.05, 42, 0.35)):
    lib.light("POINT", (0, -0.02, z), power, (1.0, 0.37, 0.07), size=size)

lib.model("tree_stump_01", (-1.55, 0.35, -0.05), rotation_z=1.1, scale=0.75)
lib.model("dead_tree_trunk", (1.65, 0.1, -0.02), rotation_z=math.radians(72), scale=0.9)
lib.model("dead_tree_trunk", (-0.5, 1.9, -0.02), rotation_z=math.radians(6), scale=0.8)
lib.model("wooden_axe", (-1.45, 0.25, 0.36), scale=1.0, rotation=(math.radians(28), math.radians(-12), 0.4))
lib.model("boulder_01", (3.2, 2.6, -0.2), rotation_z=0.7, scale=0.8)
lib.model("boulder_01", (-3.8, 1.2, -0.25), rotation_z=2.4, scale=0.9)
lib.model("wooden_crate_01", (1.9, 1.5, 0), rotation_z=0.5, height=0.4)
lib.model("vintage_oil_lamp", (1.9, 1.5, 0.4), height=0.34)

# a small canvas tent with a lamp inside
canvas = lib.material("canvas", (0.5, 0.2, 0.05), rough=0.85)
tree = canvas.node_tree
bsdf = [n for n in tree.nodes if n.type == "BSDF_PRINCIPLED"][0]
bsdf.inputs["Emission Color"].default_value = (1.0, 0.33, 0.05, 1)
creases, weave, fold, fine = (tree.nodes.new(t) for t in
                              ("ShaderNodeTexNoise", "ShaderNodeTexNoise", "ShaderNodeBump", "ShaderNodeBump"))
creases.inputs["Scale"].default_value, creases.inputs["Detail"].default_value = 2.6, 4.0
weave.inputs["Scale"].default_value = 90.0
fold.inputs["Strength"].default_value, fold.inputs["Distance"].default_value = 0.8, 0.12
fine.inputs["Strength"].default_value, fine.inputs["Distance"].default_value = 0.5, 0.006
place_ = tree.nodes.new("ShaderNodeNewGeometry")
tree.links.new(place_.outputs["Position"], creases.inputs["Vector"])
tree.links.new(place_.outputs["Position"], weave.inputs["Vector"])
tree.links.new(creases.outputs["Fac"], fold.inputs["Height"])
tree.links.new(weave.outputs["Fac"], fine.inputs["Height"])
tree.links.new(fold.outputs[0], fine.inputs["Normal"])
tree.links.new(fine.outputs[0], bsdf.inputs["Normal"])
stain = tree.nodes.new("ShaderNodeMapRange")
stain.inputs["From Min"].default_value, stain.inputs["From Max"].default_value = 0.3, 0.7
stain.inputs["To Min"].default_value, stain.inputs["To Max"].default_value = 0.55, 1.35
tree.links.new(creases.outputs["Fac"], stain.inputs["Value"])
coords, ramp = tree.nodes.new("ShaderNodeTexCoord"), tree.nodes.new("ShaderNodeVectorMath")
ramp.operation = "DISTANCE"
ramp.inputs[1].default_value = (0, 0, 0.35)
falloff = tree.nodes.new("ShaderNodeMapRange")
falloff.inputs["From Min"].default_value, falloff.inputs["From Max"].default_value = 0.2, 1.5
falloff.inputs["To Min"].default_value, falloff.inputs["To Max"].default_value = 0.34, 0.006
tree.links.new(coords.outputs["Object"], ramp.inputs[0])
tree.links.new(ramp.outputs["Value"], falloff.inputs["Value"])
mottle = tree.nodes.new("ShaderNodeMath")
mottle.operation = "MULTIPLY"
tree.links.new(falloff.outputs[0], mottle.inputs[0])
tree.links.new(stain.outputs[0], mottle.inputs[1])
tree.links.new(mottle.outputs[0], bsdf.inputs["Emission Strength"])


def sag(u, v, side):
    # u along the tent, v from ground to ridge
    x = side * (1 - v) * 0.95
    z = v * 1.35 - math.sin(u * math.pi) * math.sin(v * math.pi) * 0.07
    x -= side * math.sin(v * math.pi) * (0.05 + 0.04 * math.sin(u * math.pi))
    # creases pulled from the pegs towards the ridge, and slack cloth between the seams
    slack = math.sin(v * math.pi)
    x += (noise.noise(Vector((u * 5.0, v * 3.0, side * 3.0))) * 0.055 + math.sin(u * 17 - v * 7) * 0.012) * slack
    x += math.sin((u * 2 % 1.0) * math.pi) * 0.03 * slack * side
    return (x, (u - 0.5) * 2.2, z)


parts = []
for side in (-1, 1):
    verts = [sag(i / 30, j / 20, side) for j in range(21) for i in range(31)]
    faces = [(j * 31 + i, j * 31 + i + 1, (j + 1) * 31 + i + 1, (j + 1) * 31 + i) for j in range(20) for i in range(30)]
    parts.append(lib.mesh("tent", verts, faces, canvas, smooth=True))
parts.append(lib.mesh("back", [(-0.95, 1.1, 0), (0.95, 1.1, 0), (0, 1.1, 1.35)], [(0, 1, 2)], canvas))
for side in (-1, 1):
    parts.append(lib.mesh("flap", [(side * 0.95, -1.1, 0), (side * 0.33, -1.14, 0.02), (0, -1.1, 1.35)],
                          [(0, 1, 2)], canvas))
for part in parts:
    part.location, part.rotation_euler = (-2.9, 4.2, -0.02), (0, 0, math.radians(-30))
lib.light("POINT", (-2.9, 4.0, 0.35), 14, (1.0, 0.45, 0.1), size=0.2)

# seams, ridge pole and guy ropes
seam = lib.material("seam", (0.035, 0.018, 0.008), rough=0.8)
rope = lib.material("rope", (0.3, 0.22, 0.12), rough=0.9)
place = parts[0].matrix_world.copy()
bpy.context.view_layer.update()
place = parts[0].matrix_world.copy()
for y in (-1.1, 0.0, 1.1):
    for side in (-1, 1):
        u = y / 2.2 + 0.5
        for j in range(12):
            a, b = sag(u, j / 12, side), sag(u, (j + 1) / 12, side)
            lib.tube(place @ Vector(a), place @ Vector(b), 0.008 if y else 0.004, seam, sides=6)
for i in range(16):
    a, b = sag(i / 16, 1, 1), sag((i + 1) / 16, 1, 1)
    lib.tube(place @ Vector(a), place @ Vector(b), 0.012, seam, sides=6)
for end in (-1, 1):
    top = place @ Vector((0, end * 1.1, 1.35))
    peg = place @ Vector((0, end * 2.1, 0.03))
    lib.tube(top, peg, 0.004, rope, sides=5)

# vegetation
for _ in range(11000):
    a, r = random.uniform(0, math.tau), 0.95 + 17.0 * random.random() ** 1.5
    x, y = math.cos(a) * r, math.sin(a) * r
    if y < -3.2 or ground_height(x, y) < -0.36 or math.hypot(x + 2.9, y - 4.2) < 1.4 or (y < -0.3 and abs(x) < 1.25):
        continue
    lib.model("grass_medium_01", (x, y, ground_height(x, y) - 0.015), rotation_z=random.uniform(0, math.tau),
              scale=random.uniform(0.7, 1.5), only=random.randrange(3, 12))
for _ in range(60):
    x, y = random.uniform(-9, 9), random.uniform(2.5, 7)
    if abs(x + 2.9) < 1.8 and abs(y - 4.2) < 1.8:
        continue
    lib.model("fern_02", (x, y, ground_height(x, y) - 0.03), rotation_z=random.uniform(0, math.tau),
              scale=random.uniform(0.6, 1.1), only=random.randrange(4))
for x, y in ((-2.2, -0.3), (2.6, 0.9), (0.9, 2.9), (-4.5, 3.0)):
    lib.model("rock_moss_set_01", (x, y, -0.08), rotation_z=random.uniform(0, 6), scale=random.uniform(0.15, 0.28),
              only=random.randrange(6))
# still water between the shores
# a little rough, so that single bright stars do not show as hard white spots on it
water = lib.material("lake", (0.001, 0.003, 0.006), rough=0.11, ior=1.33)
[n for n in water.node_tree.nodes if n.type == "BSDF_PRINCIPLED"][0].inputs["Specular IOR Level"].default_value = 0.5
ripple, where, bump = (water.node_tree.nodes.new(t) for t in ("ShaderNodeTexNoise", "ShaderNodeNewGeometry", "ShaderNodeBump"))
ripple.inputs["Scale"].default_value = 0.8
bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.04, 0.2
water.node_tree.links.new(where.outputs["Position"], ripple.inputs["Vector"])
water.node_tree.links.new(ripple.outputs["Fac"], bump.inputs["Height"])
water.node_tree.links.new(bump.outputs[0], [n for n in water.node_tree.nodes if n.type == "BSDF_PRINCIPLED"][0].inputs["Normal"])
lib.box((90, 38, 0.1), (0, 23, -0.42), water, mask=(0, 1))
# trees frame the view at the sides and cover the far shore
for i in range(240):
    x = random.choice((-1, 1)) * random.uniform(6.0, 30)
    y = random.uniform(2, 30)
    if abs(x) < 5.0 + y * 0.42:
        continue
    lib.model("fir_tree_01", (x, y, ground_height(x, y) - 0.4), rotation_z=random.uniform(0, math.tau),
              height=random.uniform(3.5, 8.5), only=random.choice((1, 2, 2, 2)))
for i in range(900):
    x = random.uniform(-48, 48)
    y = random.uniform(31.5, 44)
    lib.model("fir_tree_01", (x, y, ground_height(x, y) - 0.35), rotation_z=random.uniform(0, math.tau),
              height=random.uniform(1.4, 3.6), only=random.choice((1, 2, 2, 2)))
for x, y, h in ((-7.5, 6.5, 9), (7.8, 7.5, 10), (-10, 3, 8), (6.8, 3.6, 5.5)):
    lib.model("fir_tree_01", (x, y, -0.3), rotation_z=x, height=h, only=2)
lib.light("SUN", (-5, -3, 8), 0.07, (0.35, 0.5, 1.0), target=(0, 3, 0))
far_light = lib.light("AREA", (0, 22, 14), 420, (0.3, 0.46, 1.0), size=14, target=(0, 30, 2))
far_light.visible_glossy = far_light.visible_camera = False  # it only lights the trees, the lake stays dark

cam = lib.camera((0.15, -4.45, 1.85), (0, 1.0, 1.2), lens=29, focus=4.5, aperture=2.8)
bpy.context.view_layer.update()
for label, point in (("base", (0, -0.05, 0.13)), ("top", (0, -0.05, 1.02))):
    at = world_to_camera_view(scene, cam, Vector(point))
    print("RENDERED fire", label, round(at.x, 4), round(at.y, 4), "near", round(1 - (at.z - 2.0) / 18.0, 4))
lib.render("campfire", samples=384, exposure=0.6, depth_range=(2.0, 20.0))
