"""Two rooms with a window, built from CC0 models.

  tools/scenes/render.sh [--draft] interiors   renders all (or set WOSS_ROOM=<id>)

The masks: g = lamp bulbs and flames, b = the view through the window.
"""
import json
import math
import os
import random
import subprocess
import sys
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

HALF, TOP, WALL = 2.8, 3.1, 1.7
SILL, HEAD, WIDE = 0.98, 2.35, 1.15


def panorama(source):
    """The tone mapped picture of a panorama, downloaded when it is not cached yet."""
    path = lib.CACHE / "photos" / f"{source}__panorama.jpg"
    if not path.exists():
        def get(url):
            return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "scene-fetcher/1.0"}),
                                          timeout=600).read()
        path.parent.mkdir(parents=True, exist_ok=True)
        part = path.with_suffix(".part")
        part.write_bytes(get(json.loads(get(f"https://api.polyhaven.com/files/{source}"))["tonemapped"]["url"]))
        part.rename(path)
    return path


def view_picture(source, view):
    """A flat view out of a night panorama, used as what lies outside."""
    target = lib.CACHE / "views" / f"{source}-{view[0]}.jpg"
    if not target.exists():
        target.parent.mkdir(parents=True, exist_ok=True)
        yaw, pitch, fov = view
        vfov = math.degrees(2 * math.atan(math.tan(math.radians(fov) / 2) * 9 / 16))
        photo = panorama(source)
        ffmpeg = "/opt/homebrew/bin/ffmpeg" if os.path.exists("/opt/homebrew/bin/ffmpeg") else "ffmpeg"
        subprocess.run([ffmpeg, "-v", "error", "-y", "-i", str(photo), "-vf",
                        f"v360=e:flat:yaw={yaw}:pitch={pitch}:h_fov={fov}:v_fov={vfov:.2f}:w=1920:h=1080",
                        "-frames:v", "1", str(target)], check=True, stdin=subprocess.DEVNULL)
    return target


def picture_wall(path, distance, width, strength, centre_z):
    mat = bpy.data.materials.new("outside")
    tree, new, link = lib._nodes(mat)
    out, emission, image, coords = (new(t) for t in
                                    ("ShaderNodeOutputMaterial", "ShaderNodeEmission", "ShaderNodeTexImage", "ShaderNodeTexCoord"))
    image.image = bpy.data.images.load(str(path))
    image.extension = "EXTEND"
    link(coords.outputs["UV"], image.inputs[0])
    link(image.outputs[0], emission.inputs[0])
    emission.inputs[1].default_value = strength
    link(emission.outputs[0], out.inputs[0])
    h = width * 9 / 16
    obj = lib.mesh("view", [(-width / 2, distance, centre_z - h / 2), (width / 2, distance, centre_z - h / 2),
                            (width / 2, distance, centre_z + h / 2), (-width / 2, distance, centre_z + h / 2)],
                   [(0, 1, 2, 3)], mat)
    uv = obj.data.uv_layers.new()
    for loop, corner in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop.uv = corner
    obj.visible_shadow = False
    return obj


def room(seed, make_wall, make_floor):
    scene = lib.reset(seed=seed)  # removes all materials, so they are made afterwards
    wall_mat, floor_mat = make_wall(), make_floor()
    lib.sky(None, color=(0.002, 0.004, 0.012))
    lib.box((2 * HALF, 5.2, 0.1), (0, -0.9, -0.05), floor_mat)
    for x0, x1 in ((-HALF, -WIDE), (WIDE, HALF)):
        lib.box((x1 - x0, 0.2, TOP), ((x0 + x1) / 2, WALL + 0.1, TOP / 2), wall_mat)
    lib.box((2 * WIDE, 0.2, SILL), (0, WALL + 0.1, SILL / 2), wall_mat)
    lib.box((2 * WIDE, 0.2, TOP - HEAD), (0, WALL + 0.1, (TOP + HEAD) / 2), wall_mat)
    for side in (-1, 1):
        lib.box((0.1, 5.2, TOP), (side * (HALF + 0.05), -0.9, TOP / 2), wall_mat)
    lib.box((2 * HALF, 5.2, 0.1), (0, -0.9, TOP + 0.05), wall_mat)
    return scene, wall_mat


def window(frame_mat, mullions=(-0.38, 0.38), rail=1.9):
    for x in (-WIDE, *mullions, WIDE):
        lib.box((0.09 if abs(x) >= WIDE else 0.04, 0.09, HEAD - SILL), (x, WALL + 0.09, (HEAD + SILL) / 2), frame_mat, bevel=0.008)
    for z in (SILL, rail, HEAD):
        lib.box((2 * WIDE + 0.09, 0.09, 0.09 if z != rail else 0.04), (0, WALL + 0.09, z), frame_mat, bevel=0.008)
    lib.box((2 * WIDE + 0.24, 0.3, 0.06), (0, WALL - 0.06, SILL - 0.02), frame_mat, bevel=0.012)
    pane = lib.mesh("pane", [(-WIDE, WALL + 0.1, SILL), (WIDE, WALL + 0.1, SILL), (WIDE, WALL + 0.1, HEAD),
                             (-WIDE, WALL + 0.1, HEAD)], [(0, 1, 2, 3)], lib.material("pane", (0, 0, 0)), mask=(0, 1))
    pane["aux_only"], pane.hide_render = True, True


def lamp_light(location, power, color=(1.0, 0.58, 0.26), size=0.05):
    obj = lib.light("POINT", location, power, color, size=size)
    obj.visible_camera = False
    return obj


def bulb(location, radius=0.02, strength=30):
    lib.sphere(location, radius, lib.material("bulb", (1, 0.7, 0.3), emission=(1.0, 0.6, 0.24), strength=strength),
               mask=(1, 0), rings=8)


def report(scene, cam, label, point):
    at = world_to_camera_view(scene, cam, Vector(point))
    print("RENDERED", label, round(at.x, 4), round(1 - at.y, 4))


def desk_lamp(at, turn):
    lib.model("desk_lamp_arm_01", at, rotation_z=turn, height=0.55)


def rainy_desk():
    scene, wall = room(51, lambda: lib.pbr("white_rough_plaster", scale=0.6, tint=(0.2, 0.24, 0.22)),
                       lambda: lib.pbr("old_wooden_floor_02", scale=0.6, tint=(0.5, 0.36, 0.24)))
    wood = lib.pbr("dark_wooden_planks", scale=1.3, tint=(0.55, 0.38, 0.25))
    window(wood)
    picture_wall(view_picture("zwinger_night", (45, 12, 75)), 9.0, 11.0, 0.28, 2.0)
    T = 0.76
    lib.model("WoodenTable_02", (0, 1.08, 0), rotation_z=0.0, height=T)
    lib.box((2.3, 0.82, 0.045), (0, 1.1, T - 0.015), lib.pbr("wood_table_worn", scale=0.9, tint=(0.7, 0.48, 0.3), rough_scale=0.7), bevel=0.008)
    T = 0.768
    desk_lamp((-0.83, 1.22, T), math.radians(-35))
    lamp_light((-0.6, 1.06, T + 0.36), 24)
    lib.model("book_encyclopedia_set_01", (0.78, 1.32, T), rotation_z=-0.15, height=0.24, only=[0, 1, 2, 3, 4])
    lib.model("tea_set_01", (0.38, 0.9, T), rotation_z=0.5, height=0.13, only=[1])
    lib.model("potted_plant_02", (1.02, 1.25, T), height=0.45)
    lib.model("alarm_clock_01", (-1.0, 0.92, T), rotation_z=0.35, height=0.14)
    paper = lib.material("paper", (0.66, 0.58, 0.42), rough=0.9)
    for i, (x, y, a) in enumerate(((-0.12, 0.88, 0.08), (0.02, 0.92, -0.17), (-0.45, 0.98, 0.3))):
        lib.box((0.25, 0.18, 0.003), (x, y, T + 0.003 + i * 0.004), paper, rotation=(0, 0, a))
    lib.tube((-0.18, 0.84, T + 0.02), (0.03, 0.86, T + 0.02), 0.006, lib.material("pen", (0.02, 0.02, 0.03), rough=0.2, metal=0.6))
    lib.model("book_encyclopedia_set_01", (-0.52, 1.34, T), rotation_z=1.45, height=0.2, only=[5, 6])
    lib.model("wooden_bookshelf_worn", (2.15, 1.35, 0), height=1.9)
    for z in (0.5, 1.0, 1.48):
        lib.model("book_encyclopedia_set_01", (2.15, 1.3, z), height=0.24)
    lib.model("ArmChair_01", (-1.95, 0.7, 0), rotation_z=0.7, height=1.0)
    lamp_light((2.0, -0.4, 2.0), 9, size=0.3)
    lib.light("AREA", (0, WALL + 0.5, 1.9), 16, (0.4, 0.55, 0.9), size=2.0, target=(0, 0, 0.8))
    lib.light("AREA", (0.5, -2.4, 2.2), 7, (1.0, 0.72, 0.5), size=1.5, target=(0, 1, 0.8))
    cam = lib.camera((0.08, -1.25, 1.42), (0.0, 1.5, 1.16), lens=31, focus=2.3, aperture=2.4)
    bpy.context.view_layer.update()
    report(scene, cam, "lamp", (-0.62, 1.12, T + 0.4))
    report(scene, cam, "cup", (0.38, 0.9, T + 0.14))
    lib.render("rainy-desk", samples=320, exposure=0.5, depth_range=(1.0, 10.0))


def record_player():
    scene, wall = room(52, lambda: lib.pbr("brick_wall_02", scale=0.7, tint=(0.36, 0.22, 0.17), bump=3.0),
                       lambda: lib.pbr("old_wooden_floor_02", scale=0.6, tint=(0.45, 0.3, 0.2)))
    wood = lib.pbr("dark_wooden_planks", scale=1.5, tint=(0.5, 0.32, 0.2))
    window(wood, mullions=(0.0,))
    picture_wall(view_picture("shanghai_bund", (45, 15, 62)), 9.0, 11.0, 0.34, 2.1)
    T = 0.78
    lib.box((2.5, 0.85, 0.07), (0, 0.95, T - 0.035), lib.pbr("wood_table_worn", scale=0.8, tint=(0.62, 0.4, 0.24), rough_scale=0.6), bevel=0.012)
    for x in (-1.18, 1.18):
        lib.box((0.09, 0.75, T - 0.07), (x, 0.95, (T - 0.07) / 2), wood, bevel=0.01)
    centre = Vector((-0.08, 0.82, T + 0.115))
    black = lib.material("lacquer", (0.012, 0.012, 0.014), rough=0.22)
    steel = lib.material("steel", (0.6, 0.6, 0.62), rough=0.18, metal=1.0)
    brass = lib.material("brass", (0.7, 0.48, 0.18), rough=0.25, metal=1.0)
    lib.box((0.62, 0.45, 0.085), (centre.x + 0.05, centre.y, T + 0.048), lib.pbr("dark_wooden_planks", scale=2.4, tint=(0.72, 0.4, 0.2), rough_scale=0.4), bevel=0.012)
    lib.tube((centre.x - 0.04, centre.y, T + 0.09), (centre.x - 0.04, centre.y, T + 0.108), 0.19, steel, sides=96)
    disc = Vector((centre.x - 0.04, centre.y, centre.z))
    vinyl = lib.material("vinyl", (0.006, 0.006, 0.007), rough=0.24)
    tree = vinyl.node_tree
    bsdf = [n for n in tree.nodes if n.type == "BSDF_PRINCIPLED"][0]
    coords, wave, bump = (tree.nodes.new(t) for t in ("ShaderNodeTexCoord", "ShaderNodeTexWave", "ShaderNodeBump"))
    wave.wave_type, wave.rings_direction = "RINGS", "Z"
    wave.inputs["Scale"].default_value = 95.0
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.22, 0.0015
    tree.links.new(coords.outputs["Object"], wave.inputs["Vector"])
    tree.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    tree.links.new(bump.outputs[0], bsdf.inputs["Normal"])
    record = lib.tube((0, 0, -0.006), (0, 0, 0.0), 0.182, vinyl, sides=128, mask=(0.5, 0))
    record.location = disc
    lib.tube(disc, disc + Vector((0, 0, 0.0012)), 0.062, lib.material("label", (0.55, 0.07, 0.035), rough=0.55), sides=96, mask=(0.5, 0))
    lib.tube(disc, disc + Vector((0, 0, 0.022)), 0.005, steel, sides=16)
    pivot = Vector((centre.x + 0.28, centre.y + 0.13, T + 0.09))
    lib.tube(pivot, pivot + Vector((0, 0, 0.06)), 0.028, steel, sides=32)
    elbow = pivot + Vector((-0.02, -0.17, 0.07))
    needle = Vector((disc.x + 0.145, disc.y - 0.075, disc.z + 0.016))
    lib.tube(pivot + Vector((0, 0, 0.065)), elbow, 0.006, steel, sides=12)
    lib.tube(elbow, needle, 0.0055, steel, sides=12)
    lib.box((0.03, 0.055, 0.018), needle + Vector((-0.005, -0.015, -0.003)), black, rotation=(0, 0, -0.55), bevel=0.003)
    lib.tube(pivot + Vector((0, 0, 0.065)), pivot + Vector((0.01, 0.075, 0.062)), 0.017, brass, sides=24)
    for x in (0.2, 0.26):
        lib.tube((centre.x + x, centre.y - 0.17, T + 0.09), (centre.x + x, centre.y - 0.17, T + 0.11), 0.016, brass, sides=24)
    desk_lamp((-0.95, 1.12, T), math.radians(-28))
    lamp_light((-0.72, 0.94, T + 0.36), 20)
    for i in range(14):  # record sleeves leaning in a row
        hue = random.choice(((0.5, 0.09, 0.04), (0.04, 0.17, 0.3), (0.66, 0.45, 0.16), (0.05, 0.05, 0.06), (0.6, 0.56, 0.48), (0.1, 0.24, 0.13)))
        lib.box((0.007, 0.32, 0.32), (0.62 + i * 0.016, 1.12, T + 0.158), lib.material(f"sleeve{i}", hue, rough=0.6),
                rotation=(0, math.radians(-9), 0), bevel=0.001)
    lib.model("potted_plant_04", (1.05, 0.82, T), height=0.3)
    lib.model("tea_set_01", (-0.62, 0.65, T), rotation_z=2.2, height=0.12, only=[1])
    lib.model("vintage_radio_transceiver", (0.45, 1.25, T), rotation_z=-0.25, height=0.2)
    lib.model("book_encyclopedia_set_01", (-0.45, 1.24, T), rotation_z=1.4, height=0.16, only=[2, 3, 4])
    lamp_light((1.9, -0.2, 1.8), 12, size=0.3)
    lamp_light((0.9, 0.3, 1.75), 7, (1.0, 0.7, 0.45), size=0.2)
    lib.light("AREA", (0, WALL + 0.45, 1.9), 22, (0.45, 0.5, 1.0), size=2.0, target=(0, 0.6, 0.8))
    cam = lib.camera((0.05, -0.42, 1.55), (-0.04, 1.0, 0.99), lens=32, focus=1.35, aperture=2.2)
    bpy.context.view_layer.update()
    report(scene, cam, "disc", disc)
    report(scene, cam, "discx", disc + Vector((0.182, 0, 0)))
    report(scene, cam, "discy", disc + Vector((0, 0.182, 0)))
    report(scene, cam, "discfront", disc + Vector((0, -0.182, 0)))
    report(scene, cam, "lamp", (-0.74, 1.0, T + 0.4))
    lib.render("record-player", samples=320, exposure=0.45, depth_range=(0.5, 8.0))


ROOMS = {"rainy-desk": rainy_desk, "record-player": record_player}
for name in os.environ.get("WOSS_ROOM", ",".join(ROOMS)).split(","):
    ROOMS[name]()
