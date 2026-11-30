import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector, noise

scene = lib.reset(seed=17)

# turn the photographed sky so that the sun stands over the sea, ahead and to the left
image = bpy.data.images.load(str(lib.CACHE / "hdris" / "qwantani_sunset_puresky" / "sky.hdr"))
width, height = image.size
pixels = np.empty(width * height * 4, np.float32)
image.pixels.foreach_get(pixels)
bright = pixels.reshape(height, width, 4)[..., :3].sum(axis=2)
row, column = np.unravel_index(np.argmax(bright), bright.shape)
sun_azimuth = (0.5 - column / width) * math.tau
sun_elevation = (row / height - 0.5) * math.pi
bpy.data.images.remove(image)
wanted = math.pi / 2 + math.radians(17)
lib.sky("qwantani_sunset_puresky", strength=2.4, camera_strength=1.0, rotation=sun_azimuth - wanted,
        tint=(1.08, 0.86, 0.7))
print("RENDERED sun elevation", round(math.degrees(sun_elevation), 2))

SEA = -7.0


def road_x(y):
    return 0.0011 * max(0.0, y - 12) ** 2 * math.exp(-max(0.0, y - 12) / 130) + 7.0 * math.sin(max(0.0, y - 55) / 48)


def step(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def land_height(x, y):
    d = x - road_x(y)
    rough = noise.noise(Vector((x * 0.09, y * 0.09, 1))) * 1.6 + noise.noise(Vector((x * 0.42, y * 0.42, 4))) * 0.42
    if d > 4.4:  # mountain side
        rise = (d - 4.4) * 0.62 * (0.65 + 0.5 * noise.noise(Vector((y * 0.025, 3.3, 0))))
        crags = abs(noise.noise(Vector((x * 0.06, y * 0.05, 9)))) * 9 + abs(noise.noise(Vector((x * 0.19, y * 0.17, 2)))) * 3
        crags += (1 - abs(noise.noise(Vector((x * 0.55, y * 0.4, 5))))) ** 3 * 1.5
        crags += abs(noise.noise(Vector((x * 1.6, y * 1.4, 8)))) * 0.45
        return -0.06 + min(rise, 26 + d * 0.06) + (rough + crags - 1.2) * step(4.6, 14, d)
    if d < -5.2:  # drop towards the sea
        fall = step(5.2, 17, -d) * (SEA - 2.0)
        return -0.06 + fall + rough * step(5.4, 9, -d)
    return -0.06


rock = lib.pbr("rock_wall_08", scale=0.16, tint=(0.55, 0.43, 0.32), bump=8.0)
lib.grid(220, 460, 620, 1100, lambda x, y: land_height(x, y + 200), rock, (0, 200, 0), smooth=False)


def ribbon(offset, half, z, mat, y0=-8.0, y1=420.0, step_size=0.6, dash=None, mask=(0, 0)):
    y, index = y0, 0
    verts, faces = [], []
    while y <= y1:
        slope = (road_x(y + 0.2) - road_x(y - 0.2)) / 0.4
        side = Vector((1, -slope, 0)).normalized()
        centre = Vector((road_x(y), y, z)) + side * offset
        verts += [centre - side * half, centre + side * half]
        if index and (dash is None or (y % (dash[0] + dash[1])) < dash[0]):
            faces.append((len(verts) - 4, len(verts) - 3, len(verts) - 1, len(verts) - 2))
        y += step_size
        index += 1
    lib.mesh("ribbon", verts, faces, mat, mask=mask)


ribbon(0, 4.3, 0.0, lib.pbr("asphalt_02", scale=0.35, tint=(0.2, 0.2, 0.22), rough_scale=1.05))
white = lib.material("paint white", (0.62, 0.6, 0.55), rough=0.55)
yellow = lib.material("paint yellow", (0.75, 0.42, 0.02), rough=0.55)
ribbon(-3.55, 0.07, 0.006, white)
ribbon(3.55, 0.07, 0.006, white)
ribbon(-0.12, 0.055, 0.006, yellow)
ribbon(0.12, 0.055, 0.006, yellow, dash=(3.0, 4.0), step_size=0.25)

steel = lib.material("steel", (0.45, 0.46, 0.48), rough=0.3, metal=1.0)
post = lib.material("post", (0.22, 0.22, 0.23), rough=0.45, metal=1.0)
reflector = lib.material("reflector", (1.0, 0.3, 0.02), rough=0.2, emission=(1.0, 0.25, 0.01), strength=0.6)
y = -6.0
previous = None
while y < 260:
    here = Vector((road_x(y) - 4.62, y, 0))
    lib.box((0.09, 0.14, 0.82), here + Vector((0, 0, 0.38)), post)
    top = here + Vector((0.07, 0, 0.0))
    if previous:
        for z, r in ((0.72, 0.075), (0.56, 0.075)):
            lib.tube(previous + Vector((0, 0, z)), top + Vector((0, 0, z)), r * 0.55, steel, sides=10)
    if int(y / 2.0) % 4 == 0:
        lib.box((0.02, 0.07, 0.07), here + Vector((0.1, -0.08, 0.86)), reflector)
    previous = top
    y += 2.0

# ocean
water = lib.material("water", (0.004, 0.022, 0.034), rough=0.13, ior=1.33)
tree = water.node_tree
bsdf = [n for n in tree.nodes if n.type == "BSDF_PRINCIPLED"][0]
coords = tree.nodes.new("ShaderNodeTexCoord")
chain = None
for scale, strength, distance in ((0.055, 0.55, 2.2), (0.31, 0.5, 0.5), (1.5, 0.35, 0.09)):
    wave, mapping, bump = (tree.nodes.new(t) for t in ("ShaderNodeTexNoise", "ShaderNodeMapping", "ShaderNodeBump"))
    mapping.inputs["Scale"].default_value = (scale, scale * 1.7, scale)
    wave.inputs["Scale"].default_value = 1.0
    wave.inputs["Detail"].default_value = 3.0
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = strength, distance
    tree.links.new(coords.outputs["Object"], mapping.inputs[0])
    tree.links.new(mapping.outputs[0], wave.inputs["Vector"])
    tree.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    if chain:
        tree.links.new(chain.outputs[0], bump.inputs["Normal"])
    chain = bump
tree.links.new(chain.outputs[0], bsdf.inputs["Normal"])
lib.box((9000, 9000, 0.1), (0, 4000, SEA), water, mask=(0, 1))

# rocks along the shore and the slope
for _ in range(240):
    y = random.uniform(2, 230) ** 1.0
    d = -random.uniform(8, 22)
    x = road_x(y) + d
    lib.model("rock_moss_set_01", (x, y, land_height(x, y) - 0.6), rotation_z=random.uniform(0, 6),
              scale=random.uniform(0.35, 1.4), only=random.randrange(6))
for _ in range(110):
    y = random.uniform(5, 200)
    x = road_x(y) + random.uniform(4.9, 11)
    lib.model("rock_moss_set_02", (x, y, land_height(x, y) - 0.35), rotation_z=random.uniform(0, 6),
              scale=random.uniform(0.25, 1.1), only=random.randrange(7))
for _ in range(260):
    y = 4 + random.random() ** 1.4 * 200
    x = road_x(y) + random.uniform(9, 55)
    lib.model("rock_moss_set_01", (x, y, land_height(x, y) - 0.9), rotation_z=random.uniform(0, 6),
              scale=random.uniform(0.6, 2.4), only=random.randrange(6))
for _ in range(160):
    y = 120 + random.random() * 220
    x = road_x(y) + random.uniform(6, 40)
    lib.model("rock_moss_set_02", (x, y, land_height(x, y) - 0.8), rotation_z=random.uniform(0, 6),
              scale=random.uniform(1.0, 3.4), only=random.randrange(7))
# headlands far out
for x, y, s, r in ((-150, 520, 3.4, 0.4), (-60, 640, 2.8, 2.1), (-420, 900, 5.0, 1.0)):
    lib.model("coast_rocks_03", (x, y, SEA - 2), rotation_z=r, scale=s)
    for i in range(14):
        lib.model("rock_moss_set_01", (x + random.uniform(-26, 26), y + random.uniform(-30, 30), SEA - 4),
                  rotation_z=random.uniform(0, 6), scale=random.uniform(5, 13), only=random.randrange(6))
# scrub covering the far slopes
for _ in range(5000):
    y = 60 + random.random() * 300
    x = road_x(y) + random.uniform(5.2, 60)
    lib.model("shrub_02", (x, y, land_height(x, y - 0) - 0.3), rotation_z=random.uniform(0, 6),
              scale=random.uniform(0.35, 1.0), only=random.randrange(4))
# dry bushes and grass
for _ in range(4200):
    y = 3 + random.random() ** 1.6 * 230
    side = 1 if random.random() < 0.72 else -1
    d = side * (random.uniform(4.9, 48) if side > 0 else random.uniform(5.3, 11))
    x = road_x(y) + d
    lib.model("shrub_02", (x, y, land_height(x, y) - 0.15), rotation_z=random.uniform(0, 6),
              scale=random.uniform(0.18, 0.62), only=random.randrange(4))
for _ in range(7000):
    y = 1 + random.random() ** 2 * 60
    side = random.choice((1, 1, -1))
    d = side * (random.uniform(4.35, 8.5) if side > 0 else random.uniform(4.85, 7.5))
    x = road_x(y) + d
    lib.model("grass_medium_01", (x, y, land_height(x, y) - 0.02), rotation_z=random.uniform(0, 6),
              scale=random.uniform(0.8, 2.0), only=random.randrange(0, 12))

cam = lib.camera((1.75, -3.0, 1.75), (-0.4, 30.0, 1.15), lens=28)
bpy.context.view_layer.update()
sun = Vector((math.cos(wanted) * math.cos(sun_elevation), math.sin(wanted) * math.cos(sun_elevation),
              math.sin(sun_elevation))) * 1000
at = world_to_camera_view(scene, cam, sun)
print("RENDERED sun at", round(at.x, 4), round(at.y, 4))
at = world_to_camera_view(scene, cam, Vector((-1000, 3000, SEA)))
print("RENDERED horizon", round(at.y, 4))
lib.render("coastal-drive", samples=256, exposure=-1.75, look="AgX - High Contrast", depth_range=(1.0, 300.0))
