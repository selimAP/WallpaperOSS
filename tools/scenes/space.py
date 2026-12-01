"""Pictures for the space wallpapers, generated from noise (numpy that ships with Blender).

  Blender -b --factory-startup --python tools/scenes/space.py -- planet|terrain
"""
import pathlib
import struct
import sys
import zlib

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]
rng = np.random.default_rng(12)
LATTICE = rng.random((64, 64, 64)).astype(np.float32)


def write_png(path, pixels):
    pixels = np.clip(pixels * 255 + 0.5, 0, 255).astype(np.uint8)
    height, width, _ = pixels.shape
    rows = b"".join(b"\x00" + pixels[y].tobytes() for y in range(height))

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
                     + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))


def noise(x, y, z):
    """Smooth value noise in three dimensions, vectorised."""
    out = None
    xi, yi, zi = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32), np.floor(z).astype(np.int32)
    xf, yf, zf = (x - xi).astype(np.float32), (y - yi).astype(np.float32), (z - zi).astype(np.float32)
    u, v, w = (t * t * t * (t * (t * 6 - 15) + 10) for t in (xf, yf, zf))
    for dz in (0, 1):
        wz = w if dz else 1 - w
        for dy in (0, 1):
            wy = v if dy else 1 - v
            for dx in (0, 1):
                wx = u if dx else 1 - u
                term = LATTICE[(xi + dx) & 63, (yi + dy) & 63, (zi + dz) & 63] * wx * wy * wz
                out = term if out is None else out + term
    return out


def fbm(x, y, z, octaves=6, gain=0.55):
    total, amplitude, norm = 0.0, 1.0, 0.0
    for i in range(octaves):
        total = total + noise(x + i * 17.3, y + i * 5.1, z + i * 9.7) * amplitude
        norm += amplitude
        amplitude *= gain
        x, y, z = x * 2.03, y * 2.03, z * 2.03
    return total / norm


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def planet():
    width, height = 2048, 1024
    lon = (np.arange(width) + 0.5) / width * 2 * np.pi
    lat = (0.5 - (np.arange(height) + 0.5) / height) * np.pi
    lon, lat = np.meshgrid(lon, lat)
    x, y, z = np.cos(lat) * np.sin(lon), np.sin(lat), np.cos(lat) * np.cos(lon)
    # vortices twist the surface before the bands are drawn
    for k, (at_lat, at_lon, size, turn) in enumerate(((-0.36, 0.5, 0.17, 5.5), (0.22, 2.4, 0.08, -4.0),
                                                      (-0.62, 4.1, 0.06, 4.5), (0.48, 5.3, 0.05, -5.0),
                                                      (-0.12, 3.3, 0.045, 3.5))):
        c = np.array([np.cos(at_lat) * np.sin(at_lon), np.sin(at_lat), np.cos(at_lat) * np.cos(at_lon)])
        d = np.sqrt((x - c[0]) ** 2 + ((y - c[1]) * 1.7) ** 2 + (z - c[2]) ** 2)
        angle = turn * np.exp(-(d / size) ** 2)
        cos, sin = np.cos(angle), np.sin(angle)
        east = np.array([np.cos(at_lon), 0, -np.sin(at_lon)])
        north = np.cross(c, east)
        px, py, pz = x - c[0], y - c[1], z - c[2]
        a = px * east[0] + py * east[1] + pz * east[2]
        b = px * north[0] + py * north[1] + pz * north[2]
        na, nb = a * cos - b * sin, a * sin + b * cos
        x = x + (na - a) * east[0] + (nb - b) * north[0]
        y = y + (na - a) * east[1] + (nb - b) * north[1]
        z = z + (na - a) * east[2] + (nb - b) * north[2]
    wx = fbm(x * 4.0, y * 11.0, z * 4.0, 6) - 0.5
    wy = fbm(x * 5.0 + 31, y * 13.0, z * 5.0, 6) - 0.5
    fine = fbm(x * 14.0 + wx * 6, y * 52.0 + wy * 7, z * 14.0, 6)
    band = y + wy * 0.085 + wx * 0.03
    # colour as a function of latitude: zones and belts of different width
    stops = np.linspace(-1, 1, 40)
    tones = rng.random(40)
    tone = np.interp(band, stops, tones)
    tone = np.clip(tone + (fine - 0.5) * 0.85 + (noise(band * 61, band * 7, band * 13) - 0.5) * 0.28, 0, 1)
    palette = np.array([[0.20, 0.10, 0.065], [0.43, 0.22, 0.11], [0.68, 0.45, 0.25], [0.83, 0.68, 0.47],
                        [0.93, 0.86, 0.72], [0.74, 0.66, 0.58]])
    keys = np.array([0.0, 0.22, 0.45, 0.63, 0.82, 1.0])
    rgb = np.stack([np.interp(tone, keys, palette[:, c]) for c in range(3)], axis=-1)
    # the great storm
    c = (np.cos(-0.36) * np.sin(0.5), np.sin(-0.36), np.cos(-0.36) * np.cos(0.5))
    d = np.sqrt((np.cos(lat) * np.sin(lon) - c[0]) ** 2 + ((np.sin(lat) - c[1]) * 1.8) ** 2
                + (np.cos(lat) * np.cos(lon) - c[2]) ** 2)
    storm = smooth(0.16, 0.05, d + (fine - 0.5) * 0.09)[..., None]
    rgb = rgb * (1 - storm) + np.array([0.66, 0.24, 0.12]) * (0.65 + fine[..., None] * 0.75) * storm
    ring = smooth(0.012, 0.0, np.abs(d - 0.17))[..., None]
    rgb = rgb + ring * 0.12
    # grey blue towards the poles
    pole = smooth(0.68, 0.96, np.abs(y))[..., None]
    rgb = rgb * (1 - pole) + np.array([0.27, 0.3, 0.37]) * (0.6 + fine[..., None] * 0.8) * pole
    out = ROOT / "wallpapers" / "ringed-planet"
    write_png(out / "aux.png", rgb.astype(np.float32))
    # ring profile from the inner to the outer edge: brightness, opacity, warmth
    r = np.linspace(0, 1, 2048)
    zero = np.zeros_like(r)
    density = 0.35 + 0.4 * noise(r * 23, zero, zero) + 0.5 * (noise(r * 90, zero + 3, zero) - 0.5) \
        + 0.35 * (noise(r * 340, zero + 7, zero) - 0.5)
    density *= smooth(0.0, 0.06, r) * smooth(1.0, 0.93, r)
    density *= np.interp(r, [0, 0.2, 0.28, 0.55, 0.62, 0.64, 0.67, 0.86, 0.88, 0.9, 1],
                         [0.3, 0.45, 1.05, 1.15, 0.9, 0.04, 0.8, 0.75, 0.12, 0.65, 0.4])
    warmth = noise(r * 9, zero + 11, zero)
    light = 0.55 + 0.45 * noise(r * 47, zero + 19, zero)
    profile = np.stack((light, np.clip(density, 0, 1), warmth), axis=-1)[None, :, :]
    write_png(out / "sprites.png", np.repeat(profile, 4, axis=0).astype(np.float32))
    print("RENDERED", out)


def terrain():
    """Mountains for the hologram: one height value per point."""
    size = 768
    x, y = np.meshgrid((np.arange(size) + 0.5) / size * 2 - 1, (np.arange(size) + 0.5) / size * 2 - 1)
    z = np.zeros_like(x)
    wx = fbm(x * 2 + 3, y * 2, z + 1, 5) - 0.5
    wy = fbm(x * 2, y * 2 + 7, z + 2, 5) - 0.5
    broad = fbm(x * 2.2 + wx * 1.6, y * 2.2 + wy * 1.6, z + 5, 6)
    ridge = 1 - np.abs(fbm(x * 3.4 + wy, y * 3.4 + wx, z + 9, 7, 0.56) * 2 - 1)
    height = smooth(0.38, 0.8, broad) ** 1.5 * 0.7 + ridge ** 5 * smooth(0.35, 0.72, broad) * 0.55
    height = np.clip(height / height.max(), 0, 1).astype(np.float32)
    write_png(ROOT / "wallpapers" / "hologram-terrain" / "aux.png", np.stack((height,) * 3, axis=-1))
    print("RENDERED terrain")


{"planet": planet, "terrain": terrain}[sys.argv[sys.argv.index("--") + 1]]()
