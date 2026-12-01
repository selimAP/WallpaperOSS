"""3D objects rendered with Cycles into transparent sprite sheets.

  Blender -b --factory-startup --python tools/scenes/props.py -- lanterns|lighthouse

Each object is lit by the panorama of the place it will be shown in, so light matches.
"""
import math
import os
import pathlib
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib
import numpy as np
from mathutils import Vector


def sheet(wallpaper, frames, cell, columns, hdri, build, camera, exposure=0.0, strength=1.0, samples=96,
          rotation=0.0):
    """Renders build(i) for every frame and packs the pictures into sprites.png."""
    width, height = cell
    rows = (frames + columns - 1) // columns
    atlas = np.zeros((rows * height, columns * width, 4), np.float32)
    work = pathlib.Path(tempfile.mkdtemp(prefix="woss-props-"))
    for i in range(frames):
        scene = lib.reset(seed=100 + i)
        lib.sky(hdri, strength=strength, rotation=rotation)
        build(i)
        camera(i)
        scene.render.engine = "CYCLES"
        lib._use_gpu(scene)
        scene.render.film_transparent = True
        scene.render.resolution_x, scene.render.resolution_y = cell
        scene.cycles.samples = samples
        scene.cycles.use_denoising = True
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Medium High Contrast"
        scene.view_settings.exposure = exposure
        scene.render.image_settings.file_format = "PNG"
        scene.render.image_settings.color_mode = "RGBA"
        scene.render.filepath = str(work / f"{i}.png")
        bpy.ops.render.render(write_still=True)
        image = bpy.data.images.load(scene.render.filepath)
        pixels = np.empty(width * height * 4, np.float32)
        image.pixels.foreach_get(pixels)
        # Blender stores rows bottom up
        row, column = i // columns, i % columns
        top = atlas.shape[0] - (row + 1) * height
        atlas[top:top + height, column * width:(column + 1) * width] = pixels.reshape(height, width, 4)
    out = bpy.data.images.new("atlas", columns * width, rows * height, alpha=True)
    out.pixels.foreach_set(atlas.ravel())
    out.filepath_raw = str(lib.out_dir(wallpaper) / "sprites.png")
    out.file_format = "PNG"
    out.save()
    print("RENDERED", out.filepath_raw)
    return atlas


def look_at(location, target, lens):
    return lib.camera(location, target, lens=lens)


# ---------------------------------------------------------------- paper lanterns

def lantern(i):
    paper = lib.material("paper", (0.8, 0.45, 0.2), rough=0.9, emission=(1.0, 0.36, 0.07), strength=2.2)
    tree = paper.node_tree
    bsdf = [n for n in tree.nodes if n.type == "BSDF_PRINCIPLED"][0]
    coords, split = tree.nodes.new("ShaderNodeTexCoord"), tree.nodes.new("ShaderNodeSeparateXYZ")
    glow = tree.nodes.new("ShaderNodeMapRange")
    glow.inputs["From Min"].default_value, glow.inputs["From Max"].default_value = 0.1, 1.15
    glow.inputs["To Min"].default_value, glow.inputs["To Max"].default_value = 4.6, 0.55
    noise = tree.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 11.0
    mottled = tree.nodes.new("ShaderNodeMath")
    mottled.operation = "MULTIPLY"
    spread = tree.nodes.new("ShaderNodeMapRange")
    spread.inputs["From Min"].default_value, spread.inputs["From Max"].default_value = 0.3, 0.7
    spread.inputs["To Min"].default_value, spread.inputs["To Max"].default_value = 0.65, 1.25
    tree.links.new(coords.outputs["Object"], split.inputs[0])
    tree.links.new(split.outputs["Z"], glow.inputs["Value"])
    tree.links.new(coords.outputs["Object"], noise.inputs["Vector"])
    tree.links.new(noise.outputs["Fac"], spread.inputs["Value"])
    tree.links.new(glow.outputs[0], mottled.inputs[0])
    tree.links.new(spread.outputs[0], mottled.inputs[1])
    tree.links.new(mottled.outputs[0], bsdf.inputs["Emission Strength"])
    frame = lib.material("bamboo", (0.07, 0.035, 0.012), rough=0.6)
    w, h = (0.46, 1.05) if i % 2 == 0 else (0.52, 0.85)
    top = w * (1.12 if i < 2 else 0.9)
    corners = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    low = [Vector((x * w, y * w, 0.14)) for x, y in corners]
    high = [Vector((x * top, y * top, 0.14 + h)) for x, y in corners]
    for k in range(4):
        n = (k + 1) % 4
        lib.mesh("side", [low[k], low[n], high[n], high[k]], [(0, 1, 2, 3)], paper)
        lib.tube(low[k], high[k], 0.022, frame, sides=8)
        lib.tube(low[k], low[n], 0.025, frame, sides=8)
        lib.tube(high[k], high[n], 0.025, frame, sides=8)
    lib.box((2.7 * w, 2.7 * w, 0.14), (0, 0, 0.06), lib.pbr("dark_wooden_planks", scale=2.0, tint=(0.4, 0.25, 0.15)),
            bevel=0.03)
    lib.light("POINT", (0, 0, 0.5), 14, (1.0, 0.45, 0.1), size=0.15)


# ---------------------------------------------------------------- a sailing ship

def ship(i):
    lib.model("dutch_ship_medium", (0, 0, 0), rotation_z=math.radians(34), height=10.0)
    sun = lib.light("SUN", (-20, -6, 9), 2.2, (1.0, 0.68, 0.4), target=(0, 0, 3))
    sun.data.angle = math.radians(1.0)


# ---------------------------------------------------------------- birds, one wing beat

def bird(i):
    phase = i / 8 * math.tau
    feathers = lib.material("feathers", (0.045, 0.035, 0.03), rough=0.75)
    lib.sphere((0, 0, 0), 0.2, feathers, scale=(0.55, 2.0, 0.55))
    lib.sphere((0, 0.45, 0.03), 0.09, feathers, scale=(0.9, 1.3, 0.9))
    lib.mesh("tail", [(0, -0.3, 0), (-0.17, -0.75, 0), (0.17, -0.75, 0)], [(0, 1, 2)], feathers)
    for side in (-1, 1):
        verts, faces = [], []
        steps = 14
        for j in range(steps + 1):
            t = j / steps
            # the outer wing lags behind the inner wing
            lift = math.sin(phase) * 0.55 * t + math.sin(phase - 1.1) * 0.35 * t * t
            x = side * (0.08 + t * 1.15 * math.cos(lift * 0.7))
            z = lift * 0.9 * t + 0.03
            chord = 0.34 * (1.0 - t * t * 0.85)
            sweep = -0.3 * t * t + 0.08 * t
            verts += [(x, sweep + chord * 0.55, z), (x, sweep - chord * 0.55 - 0.04 * (j % 2) * t, z)]
            if j:
                a = len(verts) - 4
                faces.append((a, a + 1, a + 3, a + 2))
        lib.mesh("wing", verts, faces, feathers, smooth=True)


def lighthouse_sprites():
    """Top: a ship under sail; bottom row: one wing beat of a gull flying to the right."""
    gulls = sheet("lighthouse", 8, (192, 128), 8, "kiara_1_dawn", bird,
                  lambda i: look_at((6.6, 2.2, 1.5), (0, 0, -0.08), 72), strength=0.6, samples=48)
    vessel = sheet("lighthouse", 1, (768, 768), 1, "kiara_1_dawn", ship,
                   lambda i: look_at((0, -52, 4.0), (0, 0, 4.9), 135), strength=0.35, rotation=0.6, exposure=-0.4)
    atlas = np.zeros((896, 1536, 4), np.float32)
    atlas[:128, :] = gulls  # Blender counts rows from the bottom
    atlas[128:, :768] = vessel
    out = bpy.data.images.new("both", 1536, 896, alpha=True)
    out.pixels.foreach_set(atlas.ravel())
    out.filepath_raw = str(lib.out_dir("lighthouse") / "sprites.png")
    out.file_format = "PNG"
    out.save()
    print("RENDERED", out.filepath_raw)


def main():
    what = sys.argv[sys.argv.index("--") + 1]
    if what == "lanterns":
        sheet("moon-bridge", 4, (256, 320), 4, "satara_night_no_lamps", lantern,
              lambda i: look_at((1.6, -6.2, 2.1), (0, 0, 0.64), 120), exposure=-0.2, strength=0.5)
    elif what == "lighthouse":
        lighthouse_sprites()
    else:
        sys.exit("unknown prop " + what)


main()
