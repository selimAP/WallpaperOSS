import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

scene = lib.reset(seed=4)
lib.sky("rogland_clear_night", strength=0.2, camera_strength=0.34, rotation=math.radians(-88),
        tilt=math.radians(31), contrast=2.5, tint=(0.62, 0.78, 1.25))

HALF, KNEE, RIDGE, BACK, FRONT = 3.0, 1.05, 3.35, 2.4, -4.6
SLOPE = math.atan((RIDGE - KNEE) / HALF)


def roof_z(x):
    return RIDGE - abs(x) * (RIDGE - KNEE) / HALF


floor = lib.pbr("old_wooden_floor_02", scale=0.55, tint=(0.75, 0.62, 0.5))
planks = lib.pbr("wood_plank_wall", scale=0.6, tint=(0.62, 0.5, 0.4))
beam = lib.pbr("dark_wooden_planks", scale=0.7, tint=(0.7, 0.55, 0.42))
plaster = lib.pbr("white_rough_plaster", scale=0.5, tint=(0.62, 0.56, 0.48))

lib.box((2 * HALF + 0.4, BACK - FRONT, 0.1), (0, (BACK + FRONT) / 2, -0.05), floor)
for side in (-1, 1):
    lib.box((0.12, BACK - FRONT, KNEE), (side * (HALF + 0.06), (BACK + FRONT) / 2, KNEE / 2), planks)
    length = math.hypot(HALF, RIDGE - KNEE) + 0.2
    lib.box((length, BACK - FRONT, 0.08), (side * HALF / 2, (BACK + FRONT) / 2, (RIDGE + KNEE) / 2 + 0.06),
            planks, rotation=(0, side * SLOPE, 0))
    # rafters and the purlin they rest on
    for y in (-3.1, -1.55, 0.0, 1.35, BACK - 0.12):
        lib.box((length, 0.14, 0.16), (side * HALF / 2, y, (RIDGE + KNEE) / 2 - 0.07),
                beam, rotation=(0, side * SLOPE, 0), bevel=0.012)
    lib.box((0.16, BACK - FRONT, 0.16), (side * 1.55, (BACK + FRONT) / 2, roof_z(1.55) - 0.2), beam, bevel=0.015)
    lib.box((0.15, 0.15, roof_z(1.55) - 0.2), (side * 1.55, 1.35, (roof_z(1.55) - 0.2) / 2), beam, bevel=0.015)
lib.box((0.18, BACK - FRONT, 0.18), (0, (BACK + FRONT) / 2, RIDGE - 0.12), beam, bevel=0.015)
lib.box((2 * HALF, 0.1, RIDGE), (0, FRONT, RIDGE / 2), plaster)

# gable wall with a large window
WL, WB, WT = 1.2, 0.72, 2.55


def prism(points, y=BACK, depth=0.18, mat=planks):
    n = len(points)
    verts = [(x, y, z) for x, z in points] + [(x, y + depth, z) for x, z in points]
    faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    faces += [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    lib.mesh("wall", verts, faces, mat)


prism([(-HALF, 0), (-WL, 0), (-WL, roof_z(WL)), (-HALF, KNEE)])
prism([(WL, 0), (HALF, 0), (HALF, KNEE), (WL, roof_z(WL))])
prism([(-WL, 0), (WL, 0), (WL, WB), (-WL, WB)])
prism([(-WL, WT), (WL, WT), (WL, roof_z(WL)), (0, RIDGE), (-WL, roof_z(WL))])
frame = lib.pbr("dark_wooden_planks", scale=1.4, tint=(0.55, 0.42, 0.32))
for x in (-WL, -0.4, 0.4, WL):
    lib.box((0.1 if abs(x) > 1 else 0.045, 0.11, WT - WB), (x, BACK + 0.07, (WT + WB) / 2), frame, bevel=0.008)
for z in (WB, 1.9, WT):
    lib.box((2 * WL + 0.1, 0.11, 0.1 if z != 1.9 else 0.045), (0, BACK + 0.07, z), frame, bevel=0.008)
lib.box((2 * WL + 0.3, 0.34, 0.07), (0, BACK - 0.08, WB - 0.02), beam, bevel=0.012)

# furniture
lib.model("WoodenTable_01", (-1.55, 0.55, 0), rotation_z=math.radians(12), height=0.76)
TABLE = 0.76
lamp_at = Vector((-1.78, 0.7, TABLE))
lib.model("vintage_oil_lamp", lamp_at, rotation_z=0.4, height=0.44)
lib.model("book_encyclopedia_set_01", (-1.25, 0.82, TABLE), rotation_z=math.radians(-8), height=0.24, only=[0, 1, 2, 3])
lib.model("pocket_watch", (-1.35, 0.35, TABLE + 0.002), rotation_z=1.0, scale=1.2)
lib.model("seadogs_compass", (-1.05, 0.45, TABLE), rotation_z=0.3, scale=1.0)
lib.model("magnifying_glass_01", (-1.58, 0.3, TABLE + 0.002), rotation_z=2.2)
lib.model("wooden_stool_01", (-1.05, -0.1, 0), height=0.46)
lib.model("wooden_bookshelf_worn", (-2.05, BACK - 0.32, 0), rotation_z=0.0, height=1.55)
for z, offset in ((0.43, -0.1), (0.83, 0.08), (1.2, -0.02)):
    lib.model("book_encyclopedia_set_01", (-2.05 + offset, BACK - 0.36, z), height=0.22)
lib.model("Rockingchair_01", (1.75, 0.55, 0), rotation_z=math.radians(-38), height=1.08)
lib.model("wicker_basket_01", (2.15, 1.45, 0), height=0.32)
lib.model("vintage_suitcase", (1.9, 1.95, 0), rotation_z=-0.15, height=0.34)
lib.model("wooden_crate_01", (2.45, 1.0, 0), rotation_z=0.5, height=0.36)
lib.model("potted_plant_01", (0.98, BACK - 0.2, WB + 0.015), height=0.34)
lib.model("brass_vase_01", (-0.95, BACK - 0.14, WB + 0.015), height=0.22)
lib.model("vintage_oil_lamp", (2.45, 1.0, 0.36), rotation_z=2.0, height=0.4)
lib.model("vintage_grandfather_clock_01", (2.2, BACK - 0.28, 0), height=1.5)
lib.model("wooden_crate_01", (-2.45, -0.7, 0), rotation_z=-0.3, height=0.42)
lib.model("book_encyclopedia_set_01", (-2.4, -0.7, 0.42), rotation_z=1.2, height=0.2, only=[4, 5, 6])

# small things that make the desk look lived in
paper = lib.material("paper", (0.62, 0.52, 0.34), rough=0.9)
wax = lib.material("wax", (0.75, 0.65, 0.45), rough=0.45, emission=(1.0, 0.5, 0.2), strength=0.04)
for i, (x, y, angle) in enumerate(((-1.5, 0.47, 0.25), (-1.42, 0.52, -0.12), (-0.95, 0.66, 0.5))):
    lib.box((0.3, 0.21, 0.002), (x, y, TABLE + 0.003 + i * 0.0025), paper, rotation=(0, 0, angle))
roll = Vector((-1.75, 0.38, TABLE + 0.03))
lib.tube(roll, roll + Vector((0.33, 0.09, 0)), 0.028, paper)
lib.model("tea_set_01", (-0.98, 0.7, TABLE), rotation_z=0.8, height=0.17, only=[0])
for x, y, h in ((-2.02, 0.5, 0.17), (-1.97, 0.42, 0.11)):
    lib.tube((x, y, TABLE), (x, y, TABLE + h), 0.022, wax)
    lib.sphere((x, y, TABLE + h + 0.022), 0.007, lib.material("candle", (1, 0.5, 0.1), emission=(1, 0.5, 0.15),
               strength=30), scale=(1, 1, 2.4), mask=(1, 0))
    lib.light("POINT", (x, y - 0.03, TABLE + h + 0.05), 2.5, (1.0, 0.5, 0.2), size=0.02)

# rug
rug = lib.material("rug", (0.09, 0.016, 0.012), rough=0.95)
edge = lib.material("rug edge", (0.2, 0.12, 0.05), rough=0.95)
lib.box((2.5, 1.9, 0.012), (0.15, 0.0, 0.006), edge, rotation=(0, 0, 0.06))
lib.box((2.28, 1.7, 0.014), (0.15, 0.0, 0.008), rug, rotation=(0, 0, 0.06))

# brass telescope on a wooden tripod, aimed at the sky
brass = lib.material("brass", (0.72, 0.47, 0.16), rough=0.24, metal=1.0)
lacquer = lib.material("lacquer", (0.012, 0.014, 0.02), rough=0.18)
legwood = lib.pbr("dark_wooden_planks", scale=2.5, tint=(0.8, 0.5, 0.3))
hub = Vector((0.52, 0.95, 1.06))
for angle in (0.5, 2.6, 4.7):
    foot = Vector((hub.x + math.cos(angle) * 0.46, hub.y + math.sin(angle) * 0.46, 0.0))
    lib.tube(foot, hub, 0.017, legwood, 0.028)
    lib.tube(foot, foot.lerp(hub, 0.06), 0.022, brass)
lib.sphere(hub + Vector((0, 0, 0.03)), 0.055, brass)
aim = Vector((-0.38, 0.72, 0.5)).normalized()
centre = hub + Vector((0, 0, 0.17))
lib.tube(hub, centre, 0.022, brass)
eye, front = centre - aim * 0.42, centre + aim * 0.62
lib.tube(eye, front, 0.062, lacquer, 0.082)
for t, r, w in ((0.0, 0.069, 0.04), (0.34, 0.075, 0.022), (0.68, 0.081, 0.022), (0.96, 0.096, 0.09)):
    p = eye.lerp(front, t)
    lib.tube(p, p + aim * w, r, brass, r + 0.003)
lib.tube(eye - aim * 0.09, eye, 0.026, brass)
lib.tube(eye - aim * 0.125, eye - aim * 0.09, 0.034, lacquer)
finder = Vector((0, 0, 0.105))
lib.tube(centre + finder - aim * 0.17, centre + finder + aim * 0.13, 0.019, brass)

# light
flame = lamp_at + Vector((0, 0, 0.23))
glow = lib.material("flame", (1, 0.5, 0.15), emission=(1.0, 0.45, 0.12), strength=38)
flame_obj = lib.sphere(flame, 0.013, glow, scale=(1, 1, 2.2), mask=(1, 0))
lib.light("POINT", flame + Vector((0.02, -0.12, 0.05)), 34, (1.0, 0.55, 0.22), size=0.05)
lib.light("POINT", (2.3, -0.5, 1.15), 14, (1.0, 0.5, 0.2), size=0.12)
lib.light("POINT", (-0.2, -1.4, 2.5), 20, (1.0, 0.66, 0.4), size=0.35)
lib.light("POINT", (-2.35, 1.6, 1.25), 5, (1.0, 0.5, 0.2), size=0.08)
lib.light("AREA", (1.2, -3.6, 2.0), 22, (1.0, 0.66, 0.42), size=1.6, target=(0, 0.5, 0.7))
moon = lib.light("SUN", (0, 6, 5), 0.9, (0.62, 0.74, 1.0), target=(0.5, 0.0, 1.0))
moon.data.angle = math.radians(1.5)
lib.light("AREA", (0, BACK + 0.45, 1.75), 9, (0.46, 0.58, 0.92), size=1.6, target=(0, 0, 0.8))
lib.haze((5.8, 5.0, 3.0), (0, -0.2, 1.5), 0.0024, anisotropy=0.6)

cam = lib.camera((0.12, -3.35, 1.52), (-0.05, 1.5, 1.22), lens=30, focus=4.6, aperture=4.5)

import bpy

bpy.context.view_layer.update()
at = world_to_camera_view(scene, cam, flame)
print("RENDERED flame at", round(at.x, 4), round(at.y, 4))
lib.render("attic-observatory", samples=384, exposure=0.6, depth_range=(2.0, 9.0))
