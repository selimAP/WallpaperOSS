#!/usr/bin/env python3
"""Builds a small Wallpaper Engine style scene.pkg from scratch (own pictures, no original files).

  tests/make_scene_pkg.py <output folder>

It writes <folder>/project.json and <folder>/scene.pkg: a gradient sky (stored as DXT5), moving water
with a mask, a glowing moon (additive), drifting fireflies (particles) and a user property which
changes the colour of the moon. Used to try the importer and the player end to end.
"""
import json
import math
import pathlib
import struct
import sys


def tex(width, height, pixels, fmt=0):
    """pixels: list of (r, g, b, a). fmt 0 = RGBA8888, 4 = DXT5."""
    if fmt == 4:
        data = bytearray()
        for by in range(0, height, 4):
            for bx in range(0, width, 4):
                block = [pixels[min(by + y, height - 1) * width + min(bx + x, width - 1)] for y in range(4) for x in range(4)]
                alphas = [p[3] for p in block]
                a0, a1 = max(alphas), min(alphas)
                data += bytes([a0, a1])
                palette = [a0, a1] + [((7 - i) * a0 + i * a1) // 7 for i in range(1, 7)] if a0 > a1 else [a0, a1] * 4
                bits = 0
                for i, a in enumerate(alphas):
                    best = min(range(len(palette)), key=lambda k: abs(palette[k] - a))
                    bits |= best << (3 * i)
                data += bits.to_bytes(6, "little")
                lum = lambda p: p[0] * 3 + p[1] * 6 + p[2]
                hi, lo = max(block, key=lum), min(block, key=lum)
                c = lambda p: ((p[0] >> 3) << 11) | ((p[1] >> 2) << 5) | (p[2] >> 3)
                c0, c1 = c(hi), c(lo)
                if c0 < c1:
                    c0, c1, hi, lo = c1, c0, lo, hi
                if c0 == c1:
                    data += struct.pack("<HHI", c0, c1, 0)
                    continue
                pal = [hi, lo, tuple((2 * hi[i] + lo[i]) // 3 for i in range(3)), tuple((hi[i] + 2 * lo[i]) // 3 for i in range(3))]
                idx = 0
                for i, p in enumerate(block):
                    best = min(range(4), key=lambda k: sum((pal[k][j] - p[j]) ** 2 for j in range(3)))
                    idx |= best << (2 * i)
                data += struct.pack("<HHI", c0, c1, idx)
        data = bytes(data)
    else:
        data = b"".join(bytes(p) for p in pixels)
    out = b"TEXV0005\0TEXI0001\0" + struct.pack("<7i", fmt, 0, width, height, width, height, 0)
    out += b"TEXB0003\0" + struct.pack("<3i", 1, -1, 1) + struct.pack("<5i", width, height, 0, len(data), len(data)) + data
    return out


def pkg(files):
    table = struct.pack("<i", 8) + b"PKGV0001" + struct.pack("<i", len(files))
    offset = 0
    for name, data in files:
        raw = name.encode()
        table += struct.pack("<i", len(raw)) + raw + struct.pack("<ii", offset, len(data))
        offset += len(data)
    return table + b"".join(data for _, data in files)


def main(folder):
    folder = pathlib.Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    W, H = 512, 288
    sky = []
    for y in range(H):
        t = y / H
        for x in range(W):
            stars = 255 if ((x * 7919 + y * 104729) % 977 == 0 and t < 0.6) else 0
            sky.append((int(12 + 40 * t) + stars % 255, int(16 + 60 * t) + stars % 255, int(40 + 110 * t) + stars % 255, 255))
    water = []
    mask = []
    for y in range(128):
        for x in range(W):
            shade = 0.5 + 0.5 * math.sin(x * 0.07 + y * 0.3)
            water.append((int(20 + 30 * shade), int(50 + 60 * shade), int(90 + 80 * shade), 255 if y > 6 else int(255 * y / 6)))
            mask.append((255, 255, 255, 255))
    moon = [(0, 0, 0, 0)] * 0
    for y in range(64):
        for x in range(64):
            d = math.hypot(x - 31.5, y - 31.5) / 32
            a = max(0.0, 1 - d) ** 1.6
            moon.append((255, 255, 255, int(255 * a)))
    spark = []
    for y in range(16):
        for x in range(16):
            d = math.hypot(x - 7.5, y - 7.5) / 8
            a = max(0.0, 1 - d) ** 2
            spark.append((255, 220, 120, int(255 * a)))
    files = [
        ("scene.json", json.dumps({
            "general": {"clearcolor": "0 0 0", "orthogonalprojection": {"width": 1920, "height": 1080},
                        "cameraparallax": True, "cameraparallaxamount": 0.6, "cameraparallaxmouseinfluence": 1.0},
            "objects": [
                {"id": 1, "name": "sky", "image": "models/sky.json", "origin": "960 540 0", "size": "1920 1080", "parallaxDepth": "0.3 0.3"},
                {"id": 2, "name": "moon", "image": "models/moon.json", "origin": "1380 760 0", "size": "260 260",
                 "color": {"user": "moonColor", "value": "1 1 1"}, "parallaxDepth": "0.5 0.5"},
                {"id": 3, "name": "water", "image": "models/water.json", "origin": "960 214 0", "size": "1920 428", "parallaxDepth": "1 1",
                 "effects": [{"file": "effects/waterwaves/effect.json", "passes": [{"constantshadervalues": {"speed": 2.0, "strength": 0.6, "scale": 60.0}, "textures": [None, "waterMask"]}]},
                             {"file": "effects/shake/effect.json", "passes": [{"constantshadervalues": {"strength": 0.01, "speed": 1.0}}]}]},
                {"id": 4, "name": "fireflies", "particle": "particles/fireflies.json", "origin": "960 200 0", "parallaxDepth": "1.4 1.4"},
                {"id": 5, "name": "glow", "image": "models/moon.json", "origin": "1380 760 0", "size": "700 700", "alpha": 0.35, "parallaxDepth": "0.5 0.5",
                 "effects": [{"file": "effects/pulse/effect.json", "passes": [{"constantshadervalues": {"amount": 0.5, "speed": 0.8}}]}]},
                {"id": 6, "name": "ground", "model": "models/ship.mdl", "origin": "0 0 0"},
            ]}).encode()),
        ("models/sky.json", json.dumps({"material": "materials/sky.json"}).encode()),
        ("models/moon.json", json.dumps({"material": "materials/moon.json"}).encode()),
        ("models/water.json", json.dumps({"material": "materials/water.json"}).encode()),
        ("materials/sky.json", json.dumps({"passes": [{"blending": "translucent", "textures": ["sky"]}]}).encode()),
        ("materials/moon.json", json.dumps({"passes": [{"blending": "additive", "textures": ["moon"]}]}).encode()),
        ("materials/water.json", json.dumps({"passes": [{"blending": "translucent", "textures": ["water"]}]}).encode()),
        ("materials/sky.tex", tex(W, H, sky, 4)),
        ("materials/moon.tex", tex(64, 64, moon)),
        ("materials/water.tex", tex(W, 128, water)),
        ("materials/waterMask.tex", tex(W, 128, mask)),
        ("particles/fireflies.json", json.dumps({
            "material": "materials/particle/spark.json", "maxcount": 120,
            "emitter": [{"name": "boxrandom", "rate": 14, "distancemax": "900 120 0", "origin": "0 80 0"}],
            "initializer": [{"name": "lifetimerandom", "min": 3, "max": 7}, {"name": "sizerandom", "min": 10, "max": 26},
                            {"name": "velocityrandom", "min": "-12 6 0", "max": "12 22 0"}, {"name": "alpharandom", "min": 0.5, "max": 1.0}],
            "operator": [{"name": "movement", "gravity": "0 0 0", "drag": 0.1}, {"name": "alphafade", "fadeintime": 0.3, "fadeouttime": 0.4}]}).encode()),
        ("materials/particle/spark.json", json.dumps({"passes": [{"blending": "additive", "textures": ["particle/spark"]}]}).encode()),
        ("materials/particle/spark.tex", tex(16, 16, spark)),
    ]
    (folder / "scene.pkg").write_bytes(pkg(files))
    (folder / "project.json").write_text(json.dumps({
        "title": "Test Night Lake", "type": "scene", "file": "scene.json", "description": "Generated for testing the importer.",
        "general": {"properties": {"moonColor": {"type": "color", "text": "Moon", "value": "1 1 1", "order": 1}}}}, indent=2))


if __name__ == "__main__":
    main(sys.argv[1])
