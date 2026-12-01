import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib
from mathutils import Matrix, Vector, noise

scene = lib.reset(seed=21)
lib.sky(None, color=(0.003, 0.045, 0.075), strength=1.0)


def ground_height(x, y):
    bank = max(0.0, y + 0.6) * 0.16 + 0.12 * max(0.0, abs(x) - 1.4) * max(0.0, min(1.0, y + 1.2))
    return bank + noise.noise(Vector((x * 1.4, y * 1.4, 0))) * 0.07


lib.grid(16, 12, 320, 240, ground_height, lib.pbr("river_small_rocks", scale=0.85, tint=(1.0, 0.82, 0.6), bump=4.0), (0, 0, 0))

for x, y, s, r, index in ((-2.25, 0.8, 0.52, 0.4, 3), (-1.65, 0.35, 0.27, 2.0, 1), (-2.6, -0.35, 0.3, 1.0, 5),
                          (2.3, 0.9, 0.55, 2.6, 0), (1.75, 0.15, 0.25, 4.1, 2), (2.9, -0.2, 0.33, 0.3, 4),
                          (0.9, 2.6, 0.5, 1.4, 5), (-0.9, 3.1, 0.62, 5.0, 2), (-3.4, 2.4, 0.8, 3.3, 0),
                          (3.6, 2.7, 0.75, 1.1, 3)):
    lib.model("rock_moss_set_01", (x, y, ground_height(x, y) - 0.12), rotation_z=r, scale=s, only=index)
lib.model("root_cluster_01", (-1.05, 0.9, ground_height(-1.0, 0.9) - 0.08), rotation_z=math.radians(18), scale=0.55)
lib.model("dead_tree_trunk", (1.5, 1.5, 0.45), scale=0.65, rotation=(0.2, math.radians(-34), math.radians(14)))
for _ in range(500):
    x, y = random.uniform(-3.8, 3.8), random.uniform(-1.6, 1.2)
    lib.model("rock_moss_set_02", (x, y, ground_height(x, y) - 0.012), rotation_z=random.uniform(0, 6),
              scale=random.uniform(0.008, 0.035) ** 1.0, only=random.randrange(7))


def leaf_material(name, color):
    mat = lib.material(name, color, rough=0.45, transmission=0.0)
    bsdf = [n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"][0]
    bsdf.inputs["Subsurface Weight"].default_value = 0.0
    bsdf.inputs["Emission Color"].default_value = (*color, 1)
    bsdf.inputs["Emission Strength"].default_value = 0.035
    tree = mat.node_tree
    coords, grain, mix = (tree.nodes.new(t) for t in ("ShaderNodeTexCoord", "ShaderNodeTexNoise", "ShaderNodeMix"))
    grain.inputs["Scale"].default_value = 14
    grain.inputs["Detail"].default_value = 6
    mix.data_type = "RGBA"
    mix.inputs[6].default_value = (*(c * 0.4 for c in color), 1)
    mix.inputs[7].default_value = (*(min(1, c * 1.5) for c in color), 1)
    tree.links.new(coords.outputs["Object"], grain.inputs["Vector"])
    tree.links.new(grain.outputs["Fac"], mix.inputs[0])
    tree.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    return mat


greens = [leaf_material(f"green{i}", c) for i, c in enumerate(
    ((0.06, 0.28, 0.025), (0.12, 0.36, 0.015), (0.03, 0.18, 0.05), (0.2, 0.34, 0.02)))]
reds = leaf_material("red", (0.34, 0.035, 0.02))


def blade(base, height, width, lean, twist, mat):
    """A long ribbon leaf (eelgrass)."""
    steps = 36
    verts, faces = [], []
    phase = random.uniform(0, 6)
    for j in range(steps + 1):
        t = j / steps
        centre = Vector(base) + Vector((lean[0] * t * t + math.sin(t * 5 + phase) * 0.05 * t,
                                        lean[1] * t * t, height * t))
        half = width * math.sin(math.pi * min(0.97, t * 0.9 + 0.07)) ** 0.5
        a = twist * t + phase
        side = Vector((math.cos(a), math.sin(a) * 0.5, 0)) * half
        fold = Vector((0, -half * 0.3, 0))
        verts += [centre - side, centre + fold, centre + side]
    for j in range(steps):
        k = j * 3
        faces += [(k, k + 1, k + 4, k + 3), (k + 1, k + 2, k + 5, k + 4)]
    lib.mesh("blade", verts, faces, mat, smooth=True, mask=(1, 0))


def oval(name, mat):
    verts = [(0, 0, 0)]
    for i in range(1, 8):
        t = i / 8
        verts += [(t, -0.3 * math.sin(math.pi * t), 0.12 * t * (1 - t)), (t, 0.3 * math.sin(math.pi * t), 0.12 * t * (1 - t))]
    verts.append((1, 0, 0))
    faces = [(0, 1, 2)] + [(2 * i - 1, 2 * i + 1, 2 * i + 2, 2 * i) for i in range(1, 7)] + [(13, 15, 14)]
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.materials.append(mat)
    return data


leaves = [oval(f"oval{i}", m) for i, m in enumerate(greens + [reds])]


def stem(base, height, size, kind):
    lean = Vector((random.uniform(-0.15, 0.15), random.uniform(-0.1, 0.1), 0))
    previous = Vector(base)
    for k in range(1, 23):
        t = k / 22
        point = Vector(base) + lean * t * t + Vector((math.sin(t * 6) * 0.025, 0, height * t))
        lib.tube(previous, point, 0.006, greens[2], sides=5, mask=(1, 0))
        previous = point
        for n in range(4):
            turn = n * math.tau / 4 + k * 0.8
            obj = lib.link_object("leaf", leaves[kind])
            obj.matrix_world = (Matrix.Translation(point) @ Matrix.Rotation(turn, 4, "Z")
                                @ Matrix.Rotation(random.uniform(-0.75, -0.2), 4, "Y")
                                @ Matrix.Scale(size * (1.1 - 0.5 * t) * random.uniform(0.8, 1.2), 4))
            obj["mask_g"], obj["mask_b"] = 1.0, 0.0


for cx, cy, count, tall in ((-3.1, 1.3, 70, 2.3), (-2.0, 2.3, 55, 1.8), (3.1, 1.5, 75, 2.4), (2.1, 2.7, 50, 1.9),
                            (0.2, 3.8, 45, 1.2), (-4.3, 3.2, 50, 2.6), (4.4, 3.4, 50, 2.6)):
    green = greens[random.randrange(4)]
    for _ in range(count):
        x, y = random.gauss(cx, 0.28), random.gauss(cy, 0.22)
        blade((x, y, ground_height(x, y) - 0.05), tall * random.uniform(0.5, 1.15), random.uniform(0.018, 0.038),
              (random.uniform(-0.35, 0.35), random.uniform(-0.2, 0.2)), random.uniform(-4, 4), green)
for cx, cy, count, height, kind in ((-1.75, 1.35, 30, 0.9, 4), (1.15, 1.9, 40, 1.05, 1), (2.6, 0.55, 20, 0.75, 4),
                                    (-2.75, 0.45, 24, 0.8, 3), (-0.35, 2.6, 30, 0.75, 0),
                                    (-3.2, 2.9, 30, 1.6, 1), (3.0, 2.9, 30, 1.5, 3)):
    for _ in range(count):
        x, y = random.gauss(cx, 0.2), random.gauss(cy, 0.15)
        stem((x, y, ground_height(x, y)), height * random.uniform(0.6, 1.2), random.uniform(0.07, 0.11), kind)
for _ in range(240):
    x, y = random.uniform(-3.5, 3.5), random.uniform(-1.0, 2.0)
    if abs(x) < 1.2 and y < 0.4:
        continue
    lib.model("grass_medium_01", (x, y, ground_height(x, y) - 0.02), rotation_z=random.uniform(0, 6),
              scale=random.uniform(0.35, 0.9), only=random.randrange(3, 12), mask=(1, 0))
for x, y, s in ((-0.95, 0.35, 0.45), (1.55, -0.35, 0.5), (-2.2, -0.65, 0.6), (2.45, -0.75, 0.55)):
    lib.model("fern_02", (x, y, ground_height(x, y) - 0.02), rotation_z=x, scale=s, only=1, mask=(1, 0))

# carpet of small plants around rocks and wood
for cx, cy, count in ((-2.0, -0.4, 160), (-0.6, 0.15, 90), (2.0, -0.15, 170), (1.0, 0.75, 120), (0.15, 1.5, 120),
                      (-2.9, 0.2, 100), (3.0, 0.2, 100), (-1.9, 1.0, 80)):
    # low cushions of fine leaves instead of single large ones
    for _ in range(count // 11):
        mx, my = random.gauss(cx, 0.28), random.gauss(cy, 0.17)
        wide, tall = random.uniform(0.07, 0.17), random.uniform(0.035, 0.1)
        colour = random.choice((0, 1, 1, 3))
        for _ in range(int(wide * 1500)):
            r, a = math.sqrt(random.random()) * wide, random.uniform(0, 6.3)
            x, y = mx + math.cos(a) * r, my + math.sin(a) * r
            point = Vector((x, y, ground_height(x, y) + tall * (1.0 - (r / wide) ** 2) * random.uniform(0.5, 1.1)))
            obj = lib.link_object("carpet", leaves[colour])
            obj.matrix_world = (Matrix.Translation(point) @ Matrix.Rotation(a + random.uniform(-1.2, 1.2), 4, "Z")
                                @ Matrix.Rotation(random.uniform(-1.2, 0.1), 4, "Y")
                                @ Matrix.Scale(random.uniform(0.016, 0.036), 4)
                                @ Matrix.Scale(random.uniform(0.45, 0.75), 4, (0, 1, 0)))
            obj["mask_g"], obj["mask_b"] = 0.35, 0.0
# moss cushions on the stones and roots
moss = leaf_material("moss", (0.07, 0.2, 0.015))
bpy.context.view_layer.update()
hosts = [o for o in scene.collection.objects if o.name.startswith(("rock_moss_set_01", "root_cluster"))]
for host in hosts:
    matrix, data = host.matrix_world, host.data
    turn = matrix.to_3x3()
    for polygon in random.sample(list(data.polygons), min(len(data.polygons), 2600)):
        normal = (turn @ polygon.normal).normalized()
        at = matrix @ polygon.center
        if normal.z < 0.55 or noise.noise(at * 2.7) < 0.08:
            continue
        for n in range(2):
            obj = lib.link_object("mossleaf", leaves[0])
            obj.data = leaves[2]
            obj.matrix_world = (Matrix.Translation(at) @ Matrix.Rotation(random.uniform(0, 6.3), 4, "Z")
                                @ Matrix.Rotation(random.uniform(-1.0, -0.1), 4, "Y")
                                @ Matrix.Scale(random.uniform(0.018, 0.04), 4))

# water and light from the surface
lib.haze((18, 9, 7), (0, 2.3, 2.2), 0.055, color=(0.1, 0.62, 0.82), anisotropy=0.35)
lib.light("AREA", (0, -0.1, 4.2), 330, (0.82, 0.96, 1.0), size=2.2, target=(0, 0.5, 0))
lib.light("AREA", (-3.0, 1.4, 3.6), 90, (0.6, 0.9, 1.0), size=0.8, target=(-1.6, 1.0, 0))
lib.light("AREA", (3.2, 1.8, 3.6), 90, (0.65, 1.0, 0.85), size=0.8, target=(1.8, 1.2, 0))
lib.light("AREA", (0.6, 6.0, 3.5), 160, (0.05, 0.55, 0.9), size=4.0, target=(0, 2, 0.5))
lib.light("AREA", (0, -4.0, 2.0), 25, (0.8, 0.92, 1.0), size=3.0, target=(0, 0, 0.5))

lib.camera((0, -4.4, 1.35), (0, 0.8, 0.95), lens=34, focus=4.9, aperture=2.0)
lib.render("aquarium", samples=320, exposure=0.15, look="AgX - High Contrast", depth_range=(2.0, 12.0))
