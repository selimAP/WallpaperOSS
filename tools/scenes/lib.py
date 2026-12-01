"""Shared helpers for the Blender scene scripts (run them through tools/scenes/render.sh).

Every scene writes two images into wallpapers/<id>/:
  scene.jpg  the photographic render
  aux.png    R = nearness (1 close, 0 far), G and B = effect masks painted by the scene
"""
import math
import os
import pathlib
import random
import subprocess
import sys

import bpy
from mathutils import Matrix, Vector

ROOT = pathlib.Path(__file__).resolve().parents[2]
CACHE = ROOT / ".asset-cache"

DRAFT = "--draft" in sys.argv


def out_dir(name):
    path = ROOT / "wallpapers" / name
    path.mkdir(parents=True, exist_ok=True)
    return path


def reset(seed=1):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _models.clear()  # the meshes were just removed
    _extents.clear()
    random.seed(seed)
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new("world")
    return scene


# ---------------------------------------------------------------- materials

def _nodes(material):
    material.use_nodes = True
    tree = material.node_tree
    tree.nodes.clear()
    return tree, tree.nodes.new, tree.links.new


def material(name, color=(0.5, 0.5, 0.5), rough=0.5, metal=0.0, emission=None, strength=0.0,
             transmission=0.0, ior=1.45):
    mat = bpy.data.materials.new(name)
    tree, new, link = _nodes(mat)
    out = new("ShaderNodeOutputMaterial")
    bsdf = new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["IOR"].default_value = ior
    bsdf.inputs["Transmission Weight"].default_value = transmission
    if emission:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1)
        bsdf.inputs["Emission Strength"].default_value = strength
    link(bsdf.outputs[0], out.inputs[0])
    return mat


def pbr(name, scale=1.0, tint=(1, 1, 1), rough_scale=1.0, bump=1.0, relief=0.0):
    """Box mapped PBR material from a downloaded texture set; scale = repeats per meter."""
    base = CACHE / "textures" / name
    mat = bpy.data.materials.new(f"{name}-{len(bpy.data.materials)}")
    tree, new, link = _nodes(mat)
    out = new("ShaderNodeOutputMaterial")
    bsdf = new("ShaderNodeBsdfPrincipled")
    coords = new("ShaderNodeTexCoord")
    mapping = new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (scale, scale, scale)
    link(coords.outputs["Object"], mapping.inputs["Vector"])

    def image(file, data):
        node = new("ShaderNodeTexImage")
        node.image = bpy.data.images.load(str(base / file), check_existing=True)
        if data:
            node.image.colorspace_settings.name = "Non-Color"
        node.projection = "BOX"
        node.projection_blend = 0.15
        link(mapping.outputs[0], node.inputs[0])
        return node

    color = image("color.jpg", False)
    multiply = new("ShaderNodeMix")
    multiply.data_type = "RGBA"
    multiply.blend_type = "MULTIPLY"
    multiply.inputs[0].default_value = 1.0
    link(color.outputs[0], multiply.inputs[6])
    multiply.inputs[7].default_value = (*tint, 1)
    link(multiply.outputs[2], bsdf.inputs["Base Color"])
    rough = new("ShaderNodeMath")
    rough.operation = "MULTIPLY"
    rough.inputs[1].default_value = rough_scale
    link(image("rough.jpg", True).outputs[0], rough.inputs[0])
    link(rough.outputs[0], bsdf.inputs["Roughness"])
    surface = new("ShaderNodeBump")
    if relief and (base / "disp.jpg").exists():  # the measured height of the surface, `relief` metres deep
        surface.inputs["Strength"].default_value = 1.0
        surface.inputs["Distance"].default_value = relief
        link(image("disp.jpg", True).outputs[0], surface.inputs["Height"])
    else:
        surface.inputs["Strength"].default_value = 0.35 * bump
        surface.inputs["Distance"].default_value = 0.02
        link(color.outputs[0], surface.inputs["Height"])
    link(surface.outputs[0], bsdf.inputs["Normal"])
    link(bsdf.outputs[0], out.inputs[0])
    return mat


# ---------------------------------------------------------------- geometry

def _finish(obj, mat=None, mask=(0, 0)):
    if mat:
        obj.data.materials.clear()
        obj.data.materials.append(mat)
    obj["mask_g"], obj["mask_b"] = float(mask[0]), float(mask[1])
    return obj


def link_object(name, data):
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def mesh(name, verts, faces, mat=None, smooth=False, mask=(0, 0)):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    if smooth:
        for polygon in data.polygons:
            polygon.use_smooth = True
    return _finish(link_object(name, data), mat, mask)


def box(size, location, mat=None, rotation=(0, 0, 0), bevel=0.0, mask=(0, 0), name="box"):
    x, y, z = (s / 2 for s in size)
    verts = [(i, j, k) for i in (-x, x) for j in (-y, y) for k in (-z, z)]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    obj = mesh(name, verts, faces, mat, mask=mask)
    obj.location, obj.rotation_euler = location, rotation
    if bevel:
        modifier = obj.modifiers.new("bevel", "BEVEL")
        modifier.width, modifier.segments = bevel, 2
    return obj


def tube(start, end, radius, mat, radius_end=None, sides=32, mask=(0, 0)):
    """Closed cylinder or cone between two points."""
    start, end = Vector(start), Vector(end)
    radius_end = radius if radius_end is None else radius_end
    axis = end - start
    turn = axis.to_track_quat("Z", "Y")
    verts = []
    for height, r in ((0, radius), (axis.length, radius_end)):
        for i in range(sides):
            a = i / sides * math.tau
            verts.append(start + turn @ Vector((math.cos(a) * r, math.sin(a) * r, height)))
    faces = [(i, (i + 1) % sides, (i + 1) % sides + sides, i + sides) for i in range(sides)]
    faces.append(tuple(range(sides - 1, -1, -1)))
    faces.append(tuple(range(sides, sides * 2)))
    obj = mesh("tube", verts, faces, mat, mask=mask)
    for polygon in obj.data.polygons:
        polygon.use_smooth = len(polygon.vertices) == 4
    return obj


def sphere(location, radius, mat, scale=(1, 1, 1), mask=(0, 0), rings=24):
    verts, faces, sides = [], [], rings * 2
    for j in range(rings + 1):
        t = j / rings * math.pi
        for i in range(sides):
            a = i / sides * math.tau
            verts.append((math.sin(t) * math.cos(a) * radius * scale[0],
                          math.sin(t) * math.sin(a) * radius * scale[1],
                          math.cos(t) * radius * scale[2]))
    for j in range(rings):
        for i in range(sides):
            a, b = j * sides + i, j * sides + (i + 1) % sides
            faces.append((a, a + sides, b + sides, b))
    obj = mesh("sphere", verts, faces, mat, smooth=True, mask=mask)
    obj.location = location
    return obj


def grid(size_x, size_y, nx, ny, height, mat, location=(0, 0, 0), smooth=True, mask=(0, 0)):
    """Terrain: height(x, y) in local coordinates."""
    verts = []
    for j in range(ny + 1):
        y = (j / ny - 0.5) * size_y
        for i in range(nx + 1):
            x = (i / nx - 0.5) * size_x
            verts.append((x, y, height(x, y)))
    w = nx + 1
    faces = [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i)
             for j in range(ny) for i in range(nx)]
    obj = mesh("grid", verts, faces, mat, smooth=smooth, mask=mask)
    obj.location = location
    return obj


# ---------------------------------------------------------------- downloaded models

_models = {}


def _load_model(name):
    if name not in _models:
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=str(CACHE / "models" / name / "model.gltf"))
        new = [o for o in bpy.data.objects if o not in before]
        bpy.context.view_layer.update()
        parts = []
        for obj in new:
            if obj.type == "MESH":
                parts.append((obj.data, obj.matrix_world.copy(), obj.name))
        for obj in new:
            bpy.data.objects.remove(obj)
        _models[name] = parts
    return _models[name]


def parts_of(name):
    return [p[2] for p in _load_model(name)]


def model(name, location=(0, 0, 0), rotation_z=0.0, scale=1.0, height=None, only=None,
          ground=True, mask=(0, 0), rotation=None):
    """Places an instance. The bottom centre of the chosen parts lands on `location`."""
    parts = _load_model(name)
    if only is not None:
        chosen = only if isinstance(only, (list, tuple)) else [only]
        parts = [parts[i % len(parts)] for i in chosen]
    points = [matrix @ Vector(corner) for data, matrix, _ in parts
              for corner in _bounds(data)]
    low = Vector(min(p[i] for p in points) for i in range(3))
    high = Vector(max(p[i] for p in points) for i in range(3))
    if height:
        scale = height / (high.z - low.z)
    pivot = Vector(((low.x + high.x) / 2, (low.y + high.y) / 2, low.z if ground else (low.z + high.z) / 2))
    turn = Matrix.Rotation(rotation_z, 4, "Z")
    if rotation:
        turn = (Matrix.Rotation(rotation[2], 4, "Z") @ Matrix.Rotation(rotation[1], 4, "Y")
                @ Matrix.Rotation(rotation[0], 4, "X"))
    place = Matrix.Translation(Vector(location)) @ turn @ Matrix.Scale(scale, 4) @ Matrix.Translation(-pivot)
    objects = []
    for data, matrix, part in parts:
        obj = link_object(part, data)
        obj.matrix_world = place @ matrix
        objects.append(_finish(obj, None, mask))
    return objects


_extents = {}


def _bounds(data):
    if data.name not in _extents:  # walking all vertices again for every instance is slow
        _extents[data.name] = _measure(data)
    return _extents[data.name]


def _measure(data):
    if not data.vertices:
        return [(0, 0, 0)]
    xs, ys, zs = zip(*(v.co for v in data.vertices))
    return [(x, y, z) for x in (min(xs), max(xs)) for y in (min(ys), max(ys)) for z in (min(zs), max(zs))]


# ---------------------------------------------------------------- light, sky, camera

def sky(name=None, strength=1.0, rotation=0.0, color=(0, 0, 0), camera_strength=None,
        tilt=0.0, contrast=1.0, tint=(1, 1, 1)):
    tree, new, link = _nodes(bpy.context.scene.world)
    out = new("ShaderNodeOutputWorld")
    background = new("ShaderNodeBackground")
    link(background.outputs[0], out.inputs[0])
    background.inputs[1].default_value = strength
    if not name:
        background.inputs[0].default_value = (*color, 1)
        return
    coords, mapping = new("ShaderNodeTexCoord"), new("ShaderNodeMapping")
    mapping.inputs["Rotation"].default_value = (tilt, 0, rotation)
    env = new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(str(CACHE / "hdris" / name / "sky.hdr"))
    link(coords.outputs["Generated"], mapping.inputs[0])
    link(mapping.outputs[0], env.inputs[0])
    gamma, grade = new("ShaderNodeGamma"), new("ShaderNodeMix")
    gamma.inputs[1].default_value = contrast
    link(env.outputs[0], gamma.inputs[0])
    grade.data_type, grade.blend_type = "RGBA", "MULTIPLY"
    grade.inputs[0].default_value = 1.0
    link(gamma.outputs[0], grade.inputs[6])
    grade.inputs[7].default_value = (*tint, 1)
    link(grade.outputs[2], background.inputs[0])
    if camera_strength is not None:
        # Brightness seen by the camera independent from the light the sky casts.
        path, mix = new("ShaderNodeLightPath"), new("ShaderNodeMix")
        link(path.outputs["Is Camera Ray"], mix.inputs[0])
        mix.inputs[2].default_value, mix.inputs[3].default_value = strength, camera_strength
        link(mix.outputs[0], background.inputs[1])


def light(kind, location, power, color=(1, 1, 1), size=0.1, target=None, angle=None):
    data = bpy.data.lights.new(kind.lower(), kind)
    data.energy, data.color = power, color
    if kind == "AREA":
        data.size = size
    elif kind in ("POINT", "SPOT"):
        data.shadow_soft_size = size
    if kind == "SPOT" and angle:
        data.spot_size, data.spot_blend = angle, 0.6
    obj = link_object(kind.lower(), data)
    obj.location = location
    if target:
        obj.rotation_euler = (Vector(target) - Vector(location)).to_track_quat("-Z", "Y").to_euler()
    return obj


def camera(location, target, lens=35.0, focus=None, aperture=None):
    data = bpy.data.cameras.new("camera")
    data.lens, data.sensor_width = lens, 36.0
    obj = link_object("camera", data)
    obj.location = location
    obj.rotation_euler = (Vector(target) - Vector(location)).to_track_quat("-Z", "Y").to_euler()
    if aperture:
        data.dof.use_dof = True
        data.dof.focus_distance = focus or (Vector(target) - Vector(location)).length
        data.dof.aperture_fstop = aperture
    bpy.context.scene.camera = obj
    return obj


def haze(size, location, density, color=(1, 1, 1), anisotropy=0.4):
    """A box of thin volume for light shafts, mist and water."""
    mat = bpy.data.materials.new("haze")
    tree, new, link = _nodes(mat)
    out = new("ShaderNodeOutputMaterial")
    volume = new("ShaderNodeVolumePrincipled")
    volume.inputs["Color"].default_value = (*color, 1)
    volume.inputs["Density"].default_value = density
    volume.inputs["Anisotropy"].default_value = anisotropy
    link(volume.outputs[0], out.inputs["Volume"])
    obj = box(size, location, mat, name="haze")
    obj["volume"] = True
    return obj


def text(body, location, size, mat, rotation=(math.pi / 2, 0, 0), extrude=0.008, vertical=False, align="CENTER", mask=(0, 0)):
    """Lettering as geometry, set upright facing -y. Blender's built-in font also has Japanese."""
    curve = bpy.data.curves.new("text", "FONT")
    curve.body = "\n".join(body) if vertical else body
    curve.size, curve.extrude = size, extrude
    curve.align_x, curve.align_y = align, "CENTER"
    if vertical:
        curve.space_line = 1.02
    curve.materials.append(mat)
    obj = link_object("text", curve)
    obj.location, obj.rotation_euler = location, rotation
    obj["mask_g"], obj["mask_b"] = float(mask[0]), float(mask[1])
    return obj


_drop_meshes = []


def droplets(count, place, sizes=(0.002, 0.009), squash=0.45):
    """Water on glass as real geometry, so that it bends the light of what is behind it.
    place() returns a position; the drops lie flat against a pane facing -y."""
    water = material("water drop", (1, 1, 1), rough=0.0, transmission=1.0, ior=1.33)
    shapes = []
    for variant in range(6):
        rings, sides, verts = 8, 16, []
        phase = variant * 1.7
        for j in range(rings + 1):
            b = j / rings * math.pi
            for i in range(sides):
                a = i / sides * math.tau
                wobble = 1 + 0.18 * math.sin(a * 2 + phase) + 0.1 * math.sin(a * 3 - phase * 2)
                sag = 1.0 + 0.25 * max(0.0, -math.sin(a)) * (variant % 3) / 2
                verts.append((math.cos(a) * math.sin(b) * wobble, math.cos(b) * squash,
                              math.sin(a) * math.sin(b) * wobble * sag))
        faces = [(j * sides + i, j * sides + (i + 1) % sides, (j + 1) * sides + (i + 1) % sides, (j + 1) * sides + i)
                 for j in range(rings) for i in range(sides)]
        data = bpy.data.meshes.new(f"drop{variant}")
        data.from_pydata(verts, [], faces)
        for polygon in data.polygons:
            polygon.use_smooth = True
        data.materials.append(water)
        shapes.append(data)
    for _ in range(count):
        obj = link_object("drop", random.choice(shapes))
        r = sizes[0] + (sizes[1] - sizes[0]) * random.random() ** 2.6
        obj.location, obj.scale = place(), (r, r, r)
        obj.visible_shadow = False
        obj["mask_g"], obj["mask_b"] = 0.0, 1.0
        obj["no_aux"] = True


def bloom(name, amount=0.75, threshold=0.72, radius=18):
    """Soft light spilling round everything bright, as a camera lens would show it."""
    target = out_dir(name)
    if DRAFT:
        target = pathlib.Path(os.environ.get("TMPDIR", "/tmp")) / "scene-drafts" / name
    ffmpeg = "/opt/homebrew/bin/ffmpeg" if os.path.exists("/opt/homebrew/bin/ffmpeg") else "ffmpeg"
    scale = 0.375 if DRAFT else 1.0
    graph = (f"[0]format=gbrp,split=3[a][b][c];"
             f"[b]colorlevels=rimin={threshold}:gimin={threshold}:bimin={threshold},gblur=sigma={radius * scale}[near];"
             f"[c]colorlevels=rimin={threshold}:gimin={threshold}:bimin={threshold},gblur=sigma={radius * 4 * scale}:steps=3[wide];"
             f"[a][near]blend=all_mode=screen:all_opacity={amount}[d];[d][wide]blend=all_mode=screen:all_opacity={amount},format=yuvj444p")
    temp = target / "bloom.jpg"
    subprocess.run([ffmpeg, "-v", "error", "-y", "-i", str(target / "scene.jpg"), "-filter_complex", graph, "-q:v", "3",
                    "-frames:v", "1", "-update", "1", str(temp)], check=True, stdin=subprocess.DEVNULL)
    temp.replace(target / "scene.jpg")


# ---------------------------------------------------------------- rendering

def _use_gpu(scene):
    preferences = bpy.context.preferences.addons["cycles"].preferences
    preferences.compute_device_type = "METAL" if sys.platform == "darwin" else "HIP"
    preferences.get_devices()
    for device in preferences.devices:
        device.use = device.type != "CPU"
    scene.cycles.device = "GPU"


def render(name, samples=256, exposure=0.0, look="AgX - Medium High Contrast",
           depth_range=(1.0, 20.0), size=(2560, 1440), aux_exact=False):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    _use_gpu(scene)
    scene.render.resolution_x, scene.render.resolution_y = (960, 540) if DRAFT else size
    scene.cycles.samples = 48 if DRAFT else samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.012
    scene.cycles.use_denoising = True
    scene.cycles.sample_clamp_indirect = 6.0
    scene.cycles.max_bounces = 8
    scene.cycles.volume_step_rate = 2.0
    scene.render.use_persistent_data = False
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = look
    except TypeError:
        print("unknown look", look)
    scene.view_settings.exposure = exposure
    target = out_dir(name)
    if DRAFT:
        target = pathlib.Path(os.environ.get("TMPDIR", "/tmp")) / "scene-drafts" / name
        target.mkdir(parents=True, exist_ok=True)
    settings = scene.render.image_settings
    settings.file_format, settings.color_mode, settings.quality = "JPEG", "RGB", 91
    scene.render.filepath = str(target / "scene.jpg")
    bpy.ops.render.render(write_still=True)
    _render_aux(scene, target, depth_range, aux_exact)
    print("RENDERED", target)


def _render_aux(scene, target, depth_range, exact=False):
    mat = bpy.data.materials.new("aux")
    tree, new, link = _nodes(mat)
    out = new("ShaderNodeOutputMaterial")
    data = new("ShaderNodeCameraData")
    near = new("ShaderNodeMapRange")
    near.inputs["From Min"].default_value, near.inputs["From Max"].default_value = depth_range
    near.inputs["To Min"].default_value, near.inputs["To Max"].default_value = 1.0, 0.0
    link(data.outputs["View Z Depth"], near.inputs["Value"])
    combine = new("ShaderNodeCombineColor")
    link(near.outputs[0], combine.inputs[0])
    for index, key in ((1, "mask_g"), (2, "mask_b")):
        attribute = new("ShaderNodeAttribute")
        attribute.attribute_type = "OBJECT"
        attribute.attribute_name = key
        link(attribute.outputs["Fac"], combine.inputs[index])
    emission = new("ShaderNodeEmission")
    link(combine.outputs[0], emission.inputs[0])
    link(emission.outputs[0], out.inputs[0])
    for obj in scene.objects:
        if obj.get("volume") or obj.get("no_aux"):
            obj.hide_render = True
        if obj.get("aux_only"):
            obj.hide_render = False
    bpy.context.view_layer.material_override = mat
    sky(None)
    scene.camera.data.dof.use_dof = False
    scene.render.resolution_x, scene.render.resolution_y = 960, 540
    scene.cycles.samples = 16
    scene.cycles.use_denoising = False
    scene.cycles.use_adaptive_sampling = False
    scene.view_settings.view_transform = "Raw"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0
    scene.render.dither_intensity = 0.0
    if exact:
        # Masks which store numbers must not be blended at edges: full size, one sharp sample per pixel.
        scene.render.resolution_x, scene.render.resolution_y = (960, 540) if DRAFT else (2560, 1440)
        scene.cycles.samples = 1
        scene.render.filter_size = 0.01
    settings = scene.render.image_settings
    settings.file_format, settings.color_mode = "PNG", "RGB"
    scene.render.filepath = str(target / "aux.png")
    bpy.ops.render.render(write_still=True)
