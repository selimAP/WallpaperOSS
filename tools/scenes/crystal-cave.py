"""A deep limestone cavern: a winding passage through three chambers, a still stream and crystals
which grow out of the rock. Depth comes from dark teeth close to the camera, lit chambers behind
each other and thin haze between them.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

scene = lib.reset(seed=21)
lib.sky(None, color=(0.0004, 0.0006, 0.0012))

rock = lib.pbr("rock_wall_08", scale=0.22, tint=(0.9, 0.76, 0.7), bump=16.0, rough_scale=0.5)
wet = lib.pbr("rock_wall_08", scale=0.42, tint=(0.2, 0.18, 0.22), bump=10.0, rough_scale=0.3)
FAR, WATER = 62.0, -0.62


def along(points, y):
    for (a, va), (b, vb) in zip(points, points[1:]):
        if y <= b:
            t = max(0.0, (y - a) / (b - a))
            return va + (vb - va) * t * t * (3 - 2 * t)
    return points[-1][1]


# half width, height and sideways drift of the passage along its length
def width(y):
    return along(((-9, 6.5), (2, 8.0), (9, 9.5), (17, 4.8), (28, 10.5), (37, 4.2), (48, 9.0), (FAR, 3.0)), y)


def top(y):
    return along(((-9, 5.0), (2, 5.8), (9, 7.4), (17, 4.1), (28, 9.5), (37, 4.4), (48, 8.0), (FAR, 4.0)), y)


def centre(y):
    return along(((-9, 0.0), (5, 0.0), (17, 1.6), (28, -0.4), (37, -2.4), (48, 0.5), (FAR, 3.5)), y)


def passage(u, y):
    """A point of the wall; u runs round the cross section, starting at the floor."""
    a = u * math.tau - math.pi / 2
    c, s = math.cos(a), math.sin(a)
    p = Vector((centre(y) + c * width(y), y, s * top(y) if s > 0 else s * 1.5))
    broad = noise.noise(p * 0.23) * 1.4 + noise.noise(p * 0.55 + Vector((3, 1, 7))) * 0.7
    folds = (1 - abs(noise.noise(Vector((p.x * 0.8, p.y * 0.8, p.z * 0.22))))) ** 4 * 0.85
    strata = abs(noise.noise(Vector((p.x * 0.18, p.y * 0.18, p.z * 2.3 + 5)))) * 0.45
    fine = noise.noise(p * 2.4) * 0.1 + noise.noise(p * 6.0) * 0.03
    flat = 1.0 if s > -0.3 else 0.5
    return p + Vector((c, 0, s)) * ((broad - folds + strata + fine) * flat)


rows, cols = 520, 300
verts = [passage(i / cols, -9 + (FAR + 9) * j / rows) for j in range(rows + 1) for i in range(cols)]
faces = [(j * cols + i, (j + 1) * cols + i, (j + 1) * cols + (i + 1) % cols, j * cols + (i + 1) % cols)
         for j in range(rows) for i in range(cols)]
faces.append(tuple(rows * cols + i for i in range(cols)))
lib.mesh("cave", verts, faces, rock, smooth=False)
walls = BVHTree.FromPolygons(verts, faces)

water = lib.material("water", (0.0015, 0.006, 0.011), rough=0.016, ior=1.33)
lib.box((40, FAR + 12, 0.05), (0, (FAR - 9) / 2, WATER - 0.025), water, mask=(0, 1))


def surface(y, u):
    """Rock seen from the middle of the passage in direction u (0 down, .5 up), and the way inwards."""
    start = Vector((centre(y), y, max(0.6, top(y) * 0.35)))
    a = u * math.tau - math.pi / 2
    hit, normal, _, _ = walls.ray_cast(start, Vector((math.cos(a), 0, math.sin(a))))
    if hit is None:
        return None, None
    return hit, normal if normal.dot(start - hit) > 0 else -normal


def crystal_material(name, color, glow, strength, group):
    mat = lib.material(name, color, rough=0.045, transmission=0.9, ior=1.6, emission=glow, strength=strength)
    tree = mat.node_tree
    bsdf = [n for n in tree.nodes if n.type == "BSDF_PRINCIPLED"][0]
    # light collects at the root of every crystal and fades towards the tip, with clouds inside
    coords, split, cloud = (tree.nodes.new(t) for t in
                            ("ShaderNodeTexCoord", "ShaderNodeSeparateXYZ", "ShaderNodeTexNoise"))
    fade, spread, product = (tree.nodes.new(t) for t in
                             ("ShaderNodeMapRange", "ShaderNodeMapRange", "ShaderNodeMath"))
    tree.links.new(coords.outputs["UV"], split.inputs[0])
    tree.links.new(split.outputs["Y"], fade.inputs["Value"])
    fade.inputs["To Min"].default_value, fade.inputs["To Max"].default_value = strength * 2.4, strength * 0.03
    tree.links.new(coords.outputs["Object"], cloud.inputs["Vector"])
    cloud.inputs["Scale"].default_value = 3.5
    cloud.inputs["Detail"].default_value = 5.0
    spread.inputs["From Min"].default_value, spread.inputs["From Max"].default_value = 0.35, 0.7
    spread.inputs["To Min"].default_value, spread.inputs["To Max"].default_value = 0.25, 1.9
    tree.links.new(cloud.outputs["Fac"], spread.inputs["Value"])
    product.operation = "MULTIPLY"
    tree.links.new(fade.outputs[0], product.inputs[0])
    tree.links.new(spread.outputs[0], product.inputs[1])
    tree.links.new(product.outputs[0], bsdf.inputs["Emission Strength"])
    mat["group"] = group
    return mat


violet = crystal_material("violet", (0.55, 0.36, 0.98), (0.2, 0.04, 0.85), 0.36, 1.0)
teal = crystal_material("teal", (0.42, 0.93, 0.93), (0.0, 0.5, 0.5), 0.3, 0.5)
clear = crystal_material("clear", (0.86, 0.88, 0.97), (0.22, 0.28, 0.75), 0.08, 0.75)


def crystal(base, direction, length, radius, mat):
    """A six sided prism with a pointed tip; the UV height runs from root to tip."""
    turn = direction.normalized().to_track_quat("Z", "Y")
    twist = random.uniform(0, math.tau)
    radii = [radius * random.uniform(0.82, 1.12) for _ in range(6)]
    verts, heights = [], []
    for z, s in ((-0.1, 1.05), (0.78, 0.93)):
        for k in range(6):
            a = twist + k / 6 * math.tau
            verts.append(base + turn @ Vector((math.cos(a) * radii[k] * s, math.sin(a) * radii[k] * s,
                                               length * (z + random.uniform(-0.02, 0.02)))))
            heights.append(max(0.0, z))
    verts.append(base + turn @ Vector((random.uniform(-0.2, 0.2) * radius, random.uniform(-0.2, 0.2) * radius, length)))
    heights.append(1.0)
    faces = [(k, (k + 1) % 6, (k + 1) % 6 + 6, k + 6) for k in range(6)]
    faces += [(6 + k, 6 + (k + 1) % 6, 12) for k in range(6)]
    faces.append(tuple(range(5, -1, -1)))
    obj = lib.mesh("crystal", verts, faces, mat, mask=(mat["group"], 0))
    uv = obj.data.uv_layers.new()
    for loop in obj.data.loops:
        uv.data[loop.index].uv = (0.5, heights[loop.vertex_index])
    bevel = obj.modifiers.new("bevel", "BEVEL")
    bevel.width, bevel.segments = radius * 0.05, 1


def rubble(centre_, size, count):
    for _ in range(count):
        offset = Vector((random.gauss(0, 0.4), random.gauss(0, 0.4), random.gauss(-0.12, 0.12))) * size
        lib.model(random.choice(("rock_moss_set_01", "rock_moss_set_02")), centre_ + offset, ground=False,
                  rotation=(random.uniform(0, 6), random.uniform(0, 6), random.uniform(0, 6)),
                  scale=size * random.uniform(0.14, 0.34), only=random.randrange(6))


def cluster(y, u, size, mat, count=18, light=0.0, lean=(0, 0, 0)):
    """A druse rooted in the rock: long points in the middle, short ones round it, rubble at the foot."""
    hit, up = surface(y, u)
    if hit is None:
        return
    if hit.z < WATER:  # on the floor under water: stand on the water line instead
        hit = Vector((hit.x, hit.y, WATER))
        up = Vector((0, 0, 1))
    up = (up + Vector(lean) + Vector((0, -0.15, 0.25 if u < 0.2 or u > 0.8 else 0))).normalized()
    base = hit - up * size * 0.14
    for i in range(count):
        spread = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1)))
        spread -= up * spread.dot(up)
        spread.normalize()
        t = 0.0 if i == 0 else random.random() ** 0.8
        direction = (up + spread * t * 0.9).normalized()
        length = size * (1.3 - t * 0.85) * random.uniform(0.55, 1.12)
        crystal(base + spread * t * size * 0.5, direction, length, length * random.uniform(0.065, 0.12),
                mat if random.random() < 0.84 else clear)
    rubble(base, size, 7)
    if light:
        color = (0.32, 0.1, 1.0) if mat == violet else (0.03, 0.75, 0.72)
        lib.light("POINT", base + up * size * 1.1, light * size * size, color, size=size * 0.35)


# the first chamber: two great druses frame the view
cluster(6.2, 0.11, 3.0, violet, 26, 55, (-0.25, -0.1, 0.45))
cluster(6.6, 0.875, 2.6, teal, 24, 50, (0.3, -0.1, 0.45))
cluster(10.5, 0.2, 2.4, teal, 18, 40)
cluster(11.5, 0.77, 2.6, violet, 20, 40)
cluster(13.5, 0.79, 1.6, teal, 14, 28)
cluster(12.5, 0.22, 1.5, violet, 14, 28)
cluster(3.6, 0.07, 0.9, teal, 11, 10)
cluster(4.0, 0.925, 0.8, violet, 10, 8)
# further chambers, each with its own colour, smaller on screen and softened by the haze
for y, u, size, mat in ((24, 0.14, 3.0, teal), (27, 0.83, 3.4, teal), (30, 0.27, 2.6, violet), (31, 0.72, 2.2, teal),
                        (45, 0.17, 3.4, violet), (47, 0.82, 3.0, violet), (50, 0.26, 2.6, violet), (52, 0.07, 2.0, teal)):
    cluster(y, u, size, mat, 18, 70)
for _ in range(130):
    y = random.uniform(5, 55)
    cluster(y, random.uniform(-0.27, 0.27) % 1.0, random.uniform(0.2, 0.75) * (1.0 if y > 14 else 0.7), random.choice((violet, teal, clear)),
            count=7, light=14 if random.random() < 0.12 else 0)

# boulders along the water
for _ in range(240):
    y = random.uniform(-2, 55)
    side = random.choice((-1, 1))
    x = centre(y) + side * width(y) * random.uniform(0.42, 0.95)
    lib.model(random.choice(("rock_moss_set_01", "rock_moss_set_02")), (x, y, WATER - 0.22),
              rotation_z=random.uniform(0, 6), scale=random.uniform(0.25, 0.95 if y > 8 else 0.55), only=random.randrange(6))


def tooth(root, tip, radius, mat):
    """Stalactite or stalagmite with a lumpy profile."""
    root, tip = Vector(root), Vector(tip)
    steps, sides = 22, 14
    turn = (tip - root).normalized().to_track_quat("Z", "Y")
    length = (tip - root).length
    verts = []
    for j in range(steps + 1):
        t = j / steps
        r = radius * ((1 - t) ** 1.3 + 0.015) * (1 + 0.28 * noise.noise(Vector((t * 9, radius * 7, root.y))))
        for i in range(sides):
            a = i / sides * math.tau
            lump = 1 + 0.22 * noise.noise(Vector((math.cos(a) * 2.2, math.sin(a) * 2.2, t * 6 + root.x)))
            verts.append(root + turn @ Vector((math.cos(a) * r * lump, math.sin(a) * r * lump, t * length)))
    faces = [(j * sides + i, j * sides + (i + 1) % sides, (j + 1) * sides + (i + 1) % sides, (j + 1) * sides + i)
             for j in range(steps) for i in range(sides)]
    lib.mesh("tooth", verts, faces, mat, smooth=False)


for _ in range(330):  # hanging from the roof all along the passage
    y = random.uniform(0.5, 56)
    hit, normal = surface(y, random.uniform(0.33, 0.67))
    if hit is None:
        continue
    length = random.uniform(0.25, 1.0) ** 1.5 * min(3.2, top(y) * 0.45)
    if hit.z - length < 2.6 and abs(hit.x - centre(y)) < 2.5:
        length *= 0.4
    tooth(hit + Vector((0, 0, 0.25)), hit - Vector((0, 0, length)), length * random.uniform(0.1, 0.2), rock)
# close to the camera: dark, wet and soft, so that everything else lies behind them
for x, y, z, length, radius in ((-3.9, 0.6, 6.0, -3.4, 0.55), (-2.7, 1.4, 6.1, -1.9, 0.3), (4.2, 0.9, 5.9, -2.8, 0.5),
                                (3.1, 2.2, 6.2, -1.5, 0.25), (-4.4, 0.2, WATER - 0.2, 2.5, 0.75), (-3.1, -0.4, WATER - 0.2, 1.2, 0.5),
                                (4.5, 0.7, WATER - 0.2, 2.1, 0.8), (3.5, -0.3, WATER - 0.2, 0.9, 0.5)):
    tooth((x, y, z), (x + random.uniform(-0.2, 0.2), y, z + length), radius, wet)

for _ in range(70):  # a low shore of wet boulders right in front of the viewer
    side = random.choice((-1, -1, 1))
    x, y = side * random.uniform(1.6, 5.5), random.uniform(-1.2, 3.2)
    lib.model(random.choice(("rock_moss_set_01", "rock_moss_set_02")), (x, y, WATER - 0.28 + max(0.0, abs(x) - 3) * 0.16),
              rotation_z=random.uniform(0, 6), scale=random.uniform(0.2, 0.55), only=random.randrange(6))
lib.light("POINT", (-3.2, 0.4, 1.6), 45, (0.45, 0.7, 1.0), size=0.5)
lib.light("AREA", (-1.0, -4.5, 3.8), 120, (0.65, 0.55, 0.9), size=2.0, target=(0, 6, 0.5))
lib.light("AREA", (1.5, 9, 6.0), 260, (0.35, 0.45, 1.0), size=2.0, target=(0, 10, 0))
lib.light("AREA", (-0.5, 28, 8.0), 1500, (0.25, 0.75, 0.9), size=3.0, target=(0, 30, 0))
lib.light("AREA", (0.5, 47, 6.5), 2800, (0.62, 0.35, 1.0), size=3.0, target=(0, 49, 0))
lib.light("SPOT", (-1.0, 31, 8.6), 3500, (0.6, 0.85, 1.0), size=0.2, target=(1.0, 25, -0.6), angle=0.5)
lib.light("POINT", (3.5, 59, 3.0), 2500, (0.55, 0.8, 1.0), size=1.5)
# grazing lamps along the walls bring out the folds of the rock
for y, side, color, power in ((3, -1, (1.0, 0.62, 0.45), 130), (8, 1, (0.55, 0.5, 1.0), 170), (15, -1, (1.0, 0.65, 0.5), 140),
                              (21, 1, (0.3, 0.8, 0.9), 260), (33, -1, (0.7, 0.45, 1.0), 300), (41, 1, (1.0, 0.6, 0.45), 260),
                              (55, -1, (0.45, 0.7, 1.0), 300)):
    lib.light("POINT", (centre(y) + side * width(y) * 0.55, y, top(y) * 0.72), power, color, size=0.4)
lib.haze((30, FAR + 6, 14), (0, (FAR - 6) / 2 + 3, 4), 0.0065, color=(0.6, 0.68, 1.0), anisotropy=0.45)
for obj in scene.objects:
    if obj.type == "LIGHT":  # lamps only light the scene, they never appear in it
        obj.visible_camera = obj.visible_glossy = obj.visible_transmission = False
lib.camera((0.2, -4.6, 1.55), (0.5, 12, 1.75), lens=21, focus=9.0, aperture=1.4)
lib.render("crystal-cave", samples=384, exposure=0.75, depth_range=(2.0, 45.0))
