"""A log cabin in deep snow at dusk, warm windows, a forest of spruces and a high range of peaks.

Masks: g = windows, lamps and flames, b = the snow on the ground.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib
import streetkit as kit
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector, noise

scene = kit.start(113)
M = kit.M
lib.sky("qwantani_dusk_2_puresky", strength=0.14, rotation=math.radians(150), tint=(0.45, 0.62, 1.0), contrast=1.2)


def snow_material(name, sparkle=True, base=(0.78, 0.81, 0.87)):
    mat = lib.material(name, base, rough=0.58)
    tree = mat.node_tree
    bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Subsurface Weight"].default_value = 0.35
    bsdf.inputs["Subsurface Radius"].default_value = (0.12, 0.18, 0.28)
    bsdf.inputs["Subsurface Scale"].default_value = 0.5
    where = tree.nodes.new("ShaderNodeNewGeometry")
    previous = None
    for scale, depth in ((0.9, 0.16), (7.0, 0.025), (60.0, 0.004)):
        grain, bump = tree.nodes.new("ShaderNodeTexNoise"), tree.nodes.new("ShaderNodeBump")
        grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value = scale, 4.0
        bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.6, depth
        tree.links.new(where.outputs["Position"], grain.inputs["Vector"])
        tree.links.new(grain.outputs["Fac"], bump.inputs["Height"])
        if previous:
            tree.links.new(previous.outputs[0], bump.inputs["Normal"])
        previous = bump
    tree.links.new(previous.outputs[0], bsdf.inputs["Normal"])
    return mat


snow = snow_material("snow")
log = lib.pbr("bark_brown_02", scale=1.6, tint=(0.46, 0.27, 0.15), rough_scale=0.9, relief=0.012)
log_end = lib.pbr("weathered_brown_planks", scale=3.0, tint=(0.8, 0.5, 0.28))
plank = lib.pbr("weathered_brown_planks", scale=0.8, tint=(0.42, 0.25, 0.15), relief=0.008)
stone = lib.pbr("rock_wall_08", scale=0.9, tint=(0.5, 0.47, 0.44), relief=0.05)
frame = kit.painted("frame", (0.1, 0.045, 0.018), 0.4)
shutter = kit.painted("shutter", (0.16, 0.018, 0.012), 0.4)
CAB = Vector((3.1, 6.0, 0.0))

# ------------------------------------------------------------ ground
PATH = ((0.4, -9.0), (0.1, -3.0), (1.1, 1.0), (1.9, 3.6))


def path_distance(x, y):
    best = 99.0
    for (ax, ay), (bx, by) in zip(PATH, PATH[1:]):
        dx, dy = bx - ax, by - ay
        t = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
        best = min(best, math.hypot(x - ax - dx * t, y - ay - dy * t))
    return best


def ground_height(x, y):
    h = noise.noise(Vector((x * 0.09, y * 0.09, 1.0))) * 1.1 + noise.noise(Vector((x * 0.35, y * 0.35, 4.0))) * 0.28
    near_cabin = math.exp(-(((x - CAB.x) / 6.0) ** 2 + ((y - CAB.y) / 5.0) ** 2) ** 1.5)
    h = h * (1 - near_cabin)
    # a frozen brook runs across the foreground
    brook = y - (-1.0 + math.sin(x * 0.35) * 1.4 - x * 0.15)
    h -= 0.55 * math.exp(-(brook / 0.9) ** 2) * (1.0 if x < -1.0 else math.exp(-((x + 1.0) / 1.2) ** 2))
    trodden = math.exp(-(path_distance(x, y) / 0.5) ** 4)
    h -= 0.16 * trodden
    # land falls away behind the cabin into a valley and rises again far off
    if y > 16:
        h -= min(1.0, (y - 16) / 30.0) * 5.0
    return h


NX, NY = 420, 520
verts = []
for j in range(NY + 1):
    t = j / NY
    y = -12 + 190 * t ** 2.0
    half = 24 + 150 * t ** 1.4
    for i in range(NX + 1):
        x = (i / NX * 2 - 1) * half
        z = ground_height(x, y)
        step = path_distance(x, y)
        if step < 0.45 and y < 4:  # footprints
            k = (y + 9.0) / 0.55
            side = 0.17 if int(k) % 2 else -0.17
            offset = math.hypot((step - abs(side)) * 1.0, (k % 1.0 - 0.5) * 0.55)
            z -= 0.06 * math.exp(-(offset / 0.11) ** 4)
        verts.append((x, y, z))
w = NX + 1
faces = [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for j in range(NY) for i in range(NX)]
lib.mesh("snowfield", verts, faces, snow, smooth=True, mask=(0, 1))
ice = lib.material("ice", (0.02, 0.05, 0.075), rough=0.07)
lib.box((20, 7, 0.04), (-10.5, -0.6, -0.5), ice)
for _ in range(90):  # stones breaking through
    x, y = random.uniform(-14, 14), random.uniform(-6, 30)
    if path_distance(x, y) < 0.9 or math.hypot(x - CAB.x, y - CAB.y) < 4.5:
        continue
    z = ground_height(x, y)
    s = random.uniform(0.08, 0.5) * (1.5 if random.random() < 0.08 else 1)
    lib.model(random.choice(("rock_moss_set_01", "rock_moss_set_02")), (x, y, z - s * 0.5), rotation_z=random.uniform(0, 6),
              scale=s, only=random.randrange(6))
    lib.sphere((x, y, z + s * 0.12), s * 0.75, snow, scale=(1.1, 0.95, 0.35), mask=(0, 1), rings=10)
for _ in range(420):  # dry grass poking out
    x, y = random.uniform(-13, 13), random.uniform(-8, 14)
    if path_distance(x, y) > 0.8 and math.hypot(x - CAB.x, y - CAB.y) > 4.2:
        lib.model("grass_medium_01", (x, y, ground_height(x, y) - random.uniform(0.05, 0.16)), rotation_z=random.uniform(0, 6),
                  scale=random.uniform(0.35, 0.8), only=random.randrange(3, 12))

# ------------------------------------------------------------ the cabin, built facing -y around the origin
W, D, EAVE, RIDGE = 5.2, 4.2, 2.75, 4.75


def lumpy_snow(corners, thick, name="roof snow"):
    """A soft snow load over a roof surface given by four corners (eave left, eave right, ridge right, ridge left)."""
    a, b, c, d = (Vector(p) for p in corners)
    nu, nv = 70, 36
    verts = []
    for j in range(nv + 1):
        v = j / nv
        for i in range(nu + 1):
            u = i / nu
            p = a.lerp(b, u).lerp(d.lerp(c, u), v)
            edge = min(u, 1 - u) * 14.0
            lip = min(v * 10.0, 1.0)
            h = thick * min(1.0, edge + 0.25) * (0.45 + 0.55 * lip) * (1 + 0.35 * noise.noise(Vector((u * 7, v * 5, p.x))))
            drip = (noise.noise(Vector((u * 18, 3.0, p.x))) * 0.07 + 0.04) * max(0.0, 1 - v * 7)
            verts.append(p + Vector((0, -drip * 0.7, h - drip)))
    row = nu + 1
    faces = [(j * row + i, j * row + i + 1, (j + 1) * row + i + 1, (j + 1) * row + i) for j in range(nv) for i in range(nu)]
    lib.mesh(name, verts, faces, snow, smooth=True)


def icicles(x0, x1, y, z, count):
    clear = lib.material("icicle", (0.75, 0.86, 0.95), rough=0.05, transmission=0.9, ior=1.31)
    for _ in range(count):
        x = random.uniform(x0, x1)
        length = random.uniform(0.06, 0.42) ** 1.2
        lib.tube((x, y + random.uniform(-0.02, 0.02), z), (x, y, z - length), length * 0.07 + 0.006, clear, 0.001, sides=8)


def cabin_window(x, z, wide, high, y):
    room = kit.glow(f"inside {x:.1f}{z:.1f}", (1.0, 0.52, 0.16), 2.3)
    lib.box((wide, 0.02, high), (x, y + 0.02, z), room, mask=(1, 0))
    for side in (-1, 1):  # curtains, a candle, a plant
        pts = [(x + side * wide / 2, y, z + high / 2)]
        for k in range(11):
            t = k / 10
            pts.append((x + side * (wide / 2 - wide * (0.04 + 0.27 * (1 - t) ** 2)), y, z + high / 2 - high * t))
        pts.append((x + side * wide / 2, y, z - high / 2))
        lib.mesh("curtain", pts, [tuple(range(len(pts)))], lib.material("check", (0.32, 0.03, 0.02), rough=0.9, emission=(0.5, 0.08, 0.03), strength=0.25))
    lib.tube((x + wide * 0.16, y - 0.01, z - high / 2), (x + wide * 0.16, y - 0.01, z - high / 2 + 0.16), 0.015, M["china"], sides=10)
    lib.sphere((x + wide * 0.16, y - 0.012, z - high / 2 + 0.19), 0.017, kit.glow("flame", (1.0, 0.7, 0.3), 40), scale=(1, 1, 2), mask=(1, 0), rings=6)
    lib.sphere((x - wide * 0.14, y - 0.02, z - high / 2 + 0.09), 0.08, M["soot"], scale=(1, 0.5, 1.2), rings=8)
    for dx in (-wide / 2, 0.0, wide / 2):
        lib.box((0.07 if dx else 0.035, 0.1, high + 0.07), (x + dx, y - 0.04, z), frame, bevel=0.008)
    for dz in (-high / 2, 0.0, high / 2):
        lib.box((wide + 0.07, 0.1, 0.07 if dz else 0.035), (x, y - 0.04, z + dz), frame, bevel=0.008)
    lib.box((wide + 0.3, 0.24, 0.07), (x, y - 0.11, z - high / 2 - 0.06), plank, bevel=0.012)
    lumpy_snow(((x - wide / 2 - 0.15, y - 0.22, z - high / 2 - 0.03), (x + wide / 2 + 0.15, y - 0.22, z - high / 2 - 0.03),
                (x + wide / 2 + 0.15, y - 0.03, z - high / 2 - 0.02), (x - wide / 2 - 0.15, y - 0.03, z - high / 2 - 0.02)), 0.07, "sill snow")
    for side in (-1, 1):
        cx = x + side * (wide / 2 + wide * 0.27)
        lib.box((wide * 0.42, 0.05, high + 0.04), (cx, y - 0.07, z), shutter, bevel=0.012)
        for k in (-1, 1):
            lib.box((wide * 0.4, 0.07, 0.07), (cx, y - 0.09, z + k * high * 0.32), shutter, bevel=0.01)
    light = lib.light("AREA", (x, y - 0.2, z), 15 * wide * high, (1.0, 0.55, 0.2), size=wide, target=(x, y - 3, z - 1.4))
    light.visible_camera = light.visible_glossy = False


def build_cabin():
    front, back = -D / 2, D / 2
    # stone footing and log walls with crossing ends
    lib.box((W + 0.2, D + 0.2, 0.5), (0, 0, 0.1), stone, bevel=0.06)
    radius = 0.125
    level, i = 0.46, 0
    while level < EAVE:
        for y in (front, back):
            lib.tube((-W / 2 - 0.26, y, level), (W / 2 + 0.26, y, level), radius * random.uniform(0.92, 1.05), log, sides=24)
            for sx in (-1, 1):
                lib.tube((sx * (W / 2 + 0.26), y, level), (sx * (W / 2 + 0.275), y, level), radius * 0.9, log_end, sides=24)
        for x in (-W / 2, W / 2):
            lib.tube((x, front - 0.26, level + radius), (x, back + 0.26, level + radius), radius * random.uniform(0.92, 1.05), log, sides=24)
            lib.tube((x, front - 0.275, level + radius), (x, front - 0.26, level + radius), radius * 0.9, log_end, sides=24)
        level += radius * 1.85
        i += 1
    lib.box((W - 0.1, D - 0.1, EAVE - 0.5), (0, 0, (EAVE + 0.5) / 2), M["soot"])
    # gable of upright boards towards the viewer
    rise = RIDGE - EAVE
    for k in range(34):
        x = -W / 2 + (k + 0.5) * W / 34
        top = EAVE + rise * (1 - abs(x) / (W / 2 + 0.05))
        for y in (front + 0.02, back - 0.02):
            lib.box((W / 34 - 0.012, 0.09, top - EAVE + 0.1), (x, y, (top + EAVE - 0.1) / 2), plank, bevel=0.008)
    lib.box((W + 0.5, 0.16, 0.16), (0, front - 0.03, EAVE), log_end, bevel=0.03)
    cabin_window(0.0, EAVE + 0.72, 0.85, 0.72, front - 0.05)
    # roof: boards, beams under the eaves, thick snow
    over = 0.62
    for side in (-1, 1):
        outer = side * (W / 2 + over)
        low = EAVE - over * rise / (W / 2)
        a = (outer, front - over, low)
        b = (outer, back + over, low)
        c = (0.0, back + over, RIDGE + 0.04)
        d = (0.0, front - over, RIDGE + 0.04)
        lib.mesh("roof", [a, b, c, d], [(0, 1, 2, 3)], plank)
        angle = math.atan2(rise, W / 2)
        length = (W / 2 + over) / math.cos(angle)
        lib.box((length, 0.14, 0.2), (outer / 2, front - over + 0.05, (low + RIDGE) / 2 - 0.06), log_end,
                rotation=(0, side * angle, 0), bevel=0.025)
        for y in (front - over + 0.3, front + 0.2, 0.0, back - 0.2, back + over - 0.3):
            lib.tube((outer * 0.99, y, low - 0.09), (side * W / 2 * 0.9, y, low - 0.02 + 0.1), 0.06, log, sides=10)
        if side > 0:
            lumpy_snow(((outer, front - over, low + 0.05), (outer, back + over, low + 0.05), (0.0, back + over, RIDGE + 0.08), (0.0, front - over, RIDGE + 0.08)), 0.34)
        else:
            lumpy_snow(((outer, back + over, low + 0.05), (outer, front - over, low + 0.05), (0.0, front - over, RIDGE + 0.08), (0.0, back + over, RIDGE + 0.08)), 0.34)
        clear_y = front - over
        for _ in range(46):
            t = random.random()
            x = outer * (1 - t)
            z = low + (RIDGE - low) * t - 0.1
            icicles(x - 0.01, x + 0.01, clear_y, z, 1)
        edge_x = outer
        for _ in range(60):
            y = random.uniform(front - over, back + over)
            length = random.uniform(0.05, 0.4)
            lib.tube((edge_x, y, low - 0.01), (edge_x, y, low - length), length * 0.07 + 0.006,
                     lib.material("icicle2", (0.75, 0.86, 0.95), rough=0.05, transmission=0.9, ior=1.31), 0.001, sides=6)
    # chimney
    cx, cy = -1.25, -0.3
    base = EAVE + rise * (1 - abs(cx) / (W / 2))
    lib.box((0.62, 0.62, 1.5), (cx, cy, base + 0.55), stone, bevel=0.05)
    lib.box((0.74, 0.74, 0.12), (cx, cy, base + 1.34), stone, bevel=0.035)
    lumpy_snow(((cx - 0.37, cy - 0.37, base + 1.41), (cx + 0.37, cy - 0.37, base + 1.41), (cx + 0.37, cy + 0.37, base + 1.41), (cx - 0.37, cy + 0.37, base + 1.41)), 0.12)
    # door, porch lamp and windows
    lib.box((1.12, 0.14, 2.16), (-1.0, front - 0.09, 1.45), frame, bevel=0.025)
    for k in range(6):
        lib.box((0.15, 0.05, 1.98), (-1.4 + k * 0.158, front - 0.175, 1.42), plank, bevel=0.012)
    for z in (0.75, 1.95):
        lib.box((0.9, 0.04, 0.07), (-1.02, front - 0.21, z), M["iron"], bevel=0.008)
    lib.sphere((-0.68, front - 0.23, 1.35), 0.04, M["brass"], rings=10)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.19, minor_radius=0.055, location=(-1.0, front - 0.23, 1.82), rotation=(math.pi / 2, 0, 0))
    wreath = bpy.context.object
    wreath.data.materials.append(lib.material("fir green", (0.012, 0.075, 0.025), rough=0.7))
    wreath["mask_g"], wreath["mask_b"] = 0.0, 0.0
    for _ in range(40):
        a = random.uniform(0, 6.3)
        lib.sphere((-1.0 + math.cos(a) * 0.19, front - 0.29, 1.82 + math.sin(a) * 0.19), 0.017,
                   lib.material("berries", (0.45, 0.01, 0.01), rough=0.25), rings=5)
    lib.box((1.5, 0.75, 0.22), (-1.0, front - 0.4, 0.2), stone, bevel=0.05)
    lib.model("Lantern_01", (-0.18, front - 0.32, 1.72), height=0.36)
    lib.tube((-0.18, front - 0.1, 2.14), (-0.18, front - 0.32, 2.1), 0.012, M["iron"], sides=8)
    kit.lamp((-0.18, front - 0.34, 1.88), 22, radius=0.025)
    cabin_window(1.12, 1.55, 1.15, 1.0, front - 0.14)
    # firewood stacked against the right of the front, and tools
    for row in range(6):
        x = 2.05 + (row % 2) * 0.06
        while x < 2.85:
            r = random.uniform(0.055, 0.085)
            z = 0.12 + row * 0.13
            lib.tube((x, front - 0.55, z), (x, front - 0.14, z), r, log, sides=14)
            lib.tube((x, front - 0.562, z), (x, front - 0.55, z), r * 0.9, log_end, sides=14)
            x += r * 2.05
    lumpy_snow(((2.0, front - 0.58, 0.9), (2.92, front - 0.58, 0.9), (2.92, front - 0.14, 0.93), (2.0, front - 0.14, 0.93)), 0.09)
    lib.model("wooden_axe", (3.0, front - 0.5, 0.35), rotation=(math.radians(-14), math.radians(8), 0.2))
    lib.model("wine_barrel_01", (-2.35, front - 0.42, 0.05), height=0.85)
    lumpy_snow(((-2.65, front - 0.7, 0.88), (-2.05, front - 0.7, 0.88), (-2.05, front - 0.15, 0.89), (-2.65, front - 0.15, 0.89)), 0.07)


kit.place(build_cabin, (CAB.x, CAB.y, ground_height(CAB.x, CAB.y) - 0.08), math.radians(24))
smoke_at = Matrix.Rotation(math.radians(24), 4, "Z") @ Vector((-1.25, -0.3, 5.35)) + Vector((CAB.x, CAB.y, ground_height(CAB.x, CAB.y) - 0.08))

# fence along the path and a lantern on a post
post = lib.pbr("weathered_brown_planks", scale=1.2, tint=(0.3, 0.19, 0.12), relief=0.006)
previous = None
for i, (x, y) in enumerate(((-2.1, -5.4), (-1.75, -3.5), (-1.45, -1.9), (-0.55, 0.2), (-0.15, 1.7), (0.25, 3.2))):
    z = ground_height(x, y)
    lib.tube((x, y, z - 0.2), (x + random.uniform(-0.04, 0.04), y, z + 0.85), 0.065, post, 0.05, sides=10)
    lib.sphere((x, y, z + 0.88), 0.085, snow, scale=(1, 1, 0.6), rings=8)
    if previous and i != 3:
        for h in (0.42, 0.68):
            lib.tube((previous[0], previous[1], previous[2] + h), (x, y, z + h), 0.035, post, sides=8)
            lib.tube((previous[0], previous[1], previous[2] + h + 0.045), (x, y, z + h + 0.045), 0.022, snow, sides=6)
    previous = (x, y, z)
z = ground_height(1.15, -0.4)
lib.tube((1.15, -0.4, z - 0.2), (1.15, -0.4, z + 1.25), 0.05, post, sides=10)
lib.model("wooden_lantern_01", (1.15, -0.4, z + 1.25), height=0.38)
kit.lamp((1.15, -0.4, z + 1.42), 14, radius=0.02)

# ------------------------------------------------------------ forest
frost = lib.material("needle snow", (0.6, 0.66, 0.74), rough=0.7)


def spruce(x, y, h, kind=2):
    z = ground_height(x, y)
    near_ = math.hypot(x, y) < 40
    for k in range(3 if near_ else 1):  # several crowns into one another make a dense spruce
        lib.model("fir_tree_01", (x + k * 0.05, y, z - 0.25 - k * h * 0.06), rotation_z=random.uniform(0, 6.3),
                  height=h * (1.0 - k * 0.1), only=kind if k < 2 else 1)
    if math.hypot(x, y) < 40:  # snow resting on the branches
        for _ in range(int(h * 55)):
            t = random.random() ** 0.9
            a = random.uniform(0, 6.3)
            r = (1 - t) * h * 0.19 * math.sqrt(random.random())
            s = random.uniform(0.02, 0.075) * (1.1 - t * 0.5)
            lib.sphere((x + math.cos(a) * r, y + math.sin(a) * r, z + h * (0.2 + 0.78 * t) - 0.2), s, frost,
                       scale=(1.4, 1.4, 0.4), rings=3)


for x, y, h in ((-8.5, 3.0, 7.5), (-11, 9, 9), (-6.8, 10.5, 6.5), (-9.5, 15, 8), (10.5, 9, 8.5), (8.2, 13, 6.5), (13, 3, 9.5),
                (-14, -1, 8), (12, 17, 7.5), (-5.2, 17, 5.5), (6.5, 18.5, 5.0)):
    spruce(x, y, h)
for _ in range(900):
    y = 16 + random.random() ** 1.3 * 110
    x = random.uniform(-80, 80)
    if abs(x) < 3 + max(0, y - 20) * 0.12 and y < 75 and random.random() < 0.93:
        continue
    spruce(x, y, random.uniform(2.8, 7.5))

# ------------------------------------------------------------ the range of peaks
rock = lib.pbr("rock_face", scale=0.018, tint=(0.26, 0.27, 0.3), relief=2.5)
alpine = bpy.data.materials.new("alpine")
tree = rock.node_tree
bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
geo, split, rough_, level, mix = (tree.nodes.new(t) for t in ("ShaderNodeNewGeometry", "ShaderNodeSeparateXYZ", "ShaderNodeTexNoise",
                                                              "ShaderNodeMapRange", "ShaderNodeMix"))
tree.links.new(geo.outputs["True Normal"], split.inputs[0])
rough_.inputs["Scale"].default_value, rough_.inputs["Detail"].default_value = 0.09, 8.0
tree.links.new(geo.outputs["Position"], rough_.inputs["Vector"])
add = tree.nodes.new("ShaderNodeMath")
add.operation = "ADD"
tree.links.new(split.outputs["Z"], add.inputs[0])
scaled = tree.nodes.new("ShaderNodeMapRange")
scaled.inputs["From Min"].default_value, scaled.inputs["From Max"].default_value = 0.3, 0.7
scaled.inputs["To Min"].default_value, scaled.inputs["To Max"].default_value = -0.45, 0.45
tree.links.new(rough_.outputs["Fac"], scaled.inputs["Value"])
tree.links.new(scaled.outputs[0], add.inputs[1])
level.interpolation_type = "SMOOTHSTEP"
level.inputs["From Min"].default_value, level.inputs["From Max"].default_value = 0.4, 0.62
tree.links.new(add.outputs[0], level.inputs["Value"])
mix.data_type = "RGBA"
source = bsdf.inputs["Base Color"].links[0].from_socket
tree.links.new(source, mix.inputs[6])
mix.inputs[7].default_value = (0.8, 0.85, 0.96, 1)
tree.links.new(level.outputs[0], mix.inputs[0])
tree.links.new(mix.outputs[2], bsdf.inputs["Base Color"])


def peaks(x, y):
    h = 0.0
    for px, py, height, wide in ((-210, 620, 190, 170), (-40, 700, 262, 190), (170, 640, 210, 160), (370, 600, 150, 150), (-420, 560, 150, 180),
                                 (60, 520, 90, 120), (-170, 450, 70, 110), (290, 470, 75, 100)):
        d = math.hypot((x - px) / wide, (y - py) / (wide * 0.8))
        h = max(h, height * max(0.0, 1 - d * 0.82) ** 1.15)
    if h <= 0.0:
        return -8.0
    p = Vector((x * 0.012, y * 0.012, 3.0))
    ridge, amp = 0.0, 0.85
    for octave in range(6):
        ridge += (1 - abs(noise.noise(p * (1.9 ** octave)))) ** 2 * amp
        amp *= 0.5
    return -8.0 + h * (0.5 + 0.38 * ridge)


PX, PY = 640, 260
verts = []
for j in range(PY + 1):
    y = 330 + 520 * j / PY
    for i in range(PX + 1):
        x = -620 + 1240 * i / PX
        verts.append((x, y, peaks(x, y)))
w = PX + 1
faces = [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for j in range(PY) for i in range(PX)]
lib.mesh("range", verts, faces, rock, smooth=False)

# the last sun still touches the peaks
sun = lib.light("SUN", (200, 380, 220), 2.6, (1.0, 0.4, 0.22), target=(-40, 700, 120))
sun.data.angle = math.radians(1.0)
lib.light("AREA", (-6, -9, 9), 120, (0.42, 0.58, 1.0), size=6, target=(1, 3, 0))
lib.haze((1400, 700, 90), (0, 390, 20), 0.0011, color=(0.55, 0.7, 1.0), anisotropy=0.3)
cam = lib.camera((-0.55, -8.6, 2.15), (0.45, 6.0, 2.95), lens=31, focus=13.0, aperture=4.0)
cam.data.clip_end = 5000.0
bpy.context.view_layer.update()
at = world_to_camera_view(scene, cam, smoke_at)
print("RENDERED smoke", round(at.x, 4), round(1 - at.y, 4))
kit.screen(scene, cam, "postlamp", (1.15, -0.4, ground_height(1.15, -0.4) + 1.42))
lib.render("alpine-cabin", samples=384, exposure=0.55, depth_range=(4.0, 120.0))
lib.bloom("alpine-cabin", amount=0.45, threshold=0.78, radius=14)
