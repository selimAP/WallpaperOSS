# 4 x 4 atlas of autumn leaves with transparency, used for the falling leaves.
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib

scene = lib.reset(seed=8)
lib.sky(None, color=(0.75, 0.72, 0.7), strength=0.55)


def leaf_material(index, base, spot):
    mat = bpy.data.materials.new(f"leaf{index}")
    mat.use_nodes = True
    tree = mat.node_tree
    new, link = tree.nodes.new, tree.links.new
    bsdf = tree.nodes["Principled BSDF"]
    coords, noise, ramp = new("ShaderNodeTexCoord"), new("ShaderNodeTexNoise"), new("ShaderNodeValToRGB")
    noise.inputs["Scale"].default_value = 2.6
    noise.inputs["Detail"].default_value = 11
    noise.inputs["Roughness"].default_value = 0.72
    noise.noise_dimensions = "4D"
    noise.inputs["W"].default_value = index * 3.7
    link(coords.outputs["Object"], noise.inputs["Vector"])
    elements = ramp.color_ramp.elements
    elements[0].position, elements[0].color = 0.38, (*base, 1)
    elements[1].position, elements[1].color = 0.68, (*spot, 1)
    link(noise.outputs["Fac"], ramp.inputs[0])
    link(ramp.outputs[0], bsdf.inputs["Base Color"])
    bump = new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.5
    bump.inputs["Distance"].default_value = 0.04
    link(noise.outputs["Fac"], bump.inputs["Height"])
    link(bump.outputs[0], bsdf.inputs["Normal"])
    bsdf.inputs["Roughness"].default_value = 0.55
    return mat


colors = [((0.42, 0.09, 0.008), (0.12, 0.025, 0.005)), ((0.62, 0.24, 0.01), (0.25, 0.06, 0.005)),
          ((0.7, 0.42, 0.02), (0.33, 0.11, 0.008)), ((0.24, 0.07, 0.012), (0.075, 0.022, 0.006))]
for cell in range(16):
    column, row = cell % 4, cell // 4
    centre = ((column - 1.5) * 2.0, (1.5 - row) * 2.0)
    width = random.uniform(0.42, 0.55)
    teeth = random.randint(9, 13)
    curl = random.uniform(0.1, 0.3)
    bend = random.uniform(-0.14, 0.14)

    def half_width(t):
        outline = math.sin(math.pi * min(1.0, t * 0.96 + 0.02)) ** 0.78 * (1.0 - 0.34 * t * t)
        return width * outline * (1.0 + 0.055 * abs(math.sin(t * teeth * math.pi)))

    def point(t, s):
        x = s * half_width(t) + bend * math.sin(t * math.pi)
        y = (t - 0.5) * 1.5
        z = curl * s * s + 0.07 * math.sin(t * 6.0 + cell) * s - 0.012 * math.exp(-s * s * 700)
        return x, y, z

    nt, ns = 90, 36
    verts = [point(j / nt, i / ns * 2 - 1) for j in range(nt + 1) for i in range(ns + 1)]
    faces = [(j * (ns + 1) + i, j * (ns + 1) + i + 1, (j + 1) * (ns + 1) + i + 1, (j + 1) * (ns + 1) + i)
             for j in range(nt) for i in range(ns)]
    base, spot = colors[cell % 4]
    leaf = lib.mesh("leaf", verts, faces, leaf_material(cell, base, spot), smooth=True)
    vein = lib.material(f"vein{cell}", tuple(c * 0.45 for c in base), rough=0.6)
    stem = [(0, -0.92, 0.03)] + [(bend * math.sin(t * math.pi), (t - 0.5) * 1.5, 0.006) for t in
                                 (i / 12 for i in range(12))]
    pieces = [(a, b, 0.016 * (1 - i / 13)) for i, (a, b) in enumerate(zip(stem, stem[1:]))]
    for i in range(1, 7):
        t = i / 8
        for side in (-1, 1):
            start = (bend * math.sin(t * math.pi), (t - 0.5) * 1.5, 0.008)
            mid = point(t + 0.07, side * 0.45)
            end = point(t + 0.13, side * 0.82)
            pieces.append((start, (mid[0], mid[1], mid[2] + 0.008), 0.006))
            pieces.append(((mid[0], mid[1], mid[2] + 0.008), (end[0], end[1], end[2] + 0.006), 0.0038))
    objects = [leaf] + [lib.tube(a, b, r, vein, r * 0.7, sides=8) for a, b, r in pieces]
    angle = random.uniform(-0.5, 0.5)
    tip = random.uniform(-0.35, 0.35)
    for obj in objects:
        from mathutils import Matrix
        turn = Matrix.Translation((centre[0], centre[1], 0)) @ Matrix.Rotation(angle, 4, "Z") @ Matrix.Rotation(tip, 4, "Y")
        obj.data.transform(turn)

lib.light("SUN", (3, 3, 5), 3.6, (1.0, 0.9, 0.74), target=(0, 0, 0))
cam = lib.camera((0, 0, 12), (0, 0, 0))
cam.data.type, cam.data.ortho_scale = "ORTHO", 8.0
scene.render.engine = "CYCLES"
lib._use_gpu(scene)
scene.render.resolution_x = scene.render.resolution_y = 1024
scene.cycles.samples = 64
scene.render.film_transparent = True
scene.view_settings.view_transform = "Standard"
settings = scene.render.image_settings
settings.file_format, settings.color_mode = "PNG", "RGBA"
scene.render.filepath = str(lib.out_dir("autumn-leaves") / "sprites.png")
bpy.ops.render.render(write_still=True)
print("RENDERED sprites")
