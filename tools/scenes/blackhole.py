"""Light paths around a non rotating black hole, computed once and animated live by the shader.

Every pixel sends one ray into curved space (units: Schwarzschild radius = 1). Stored are
  disk1.png  where the ray crosses the accretion disk first:  r = radius, g/b = cos/sin of the angle
  disk2.png  the second crossing, the far side bent over and under the hole
  sky.png    r/g = how far the background is shifted, b = 0 for rays that fall in
Runs on the CPU with the numpy that ships with Blender.
"""
import math
import pathlib
import struct
import zlib

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]
WIDTH, HEIGHT = 1920, 1080
# wider than the visible disk: the shader fades it out inside this range, so that no hard
# border of the stored data ever shows
INNER, OUTER = 2.1, 12.9
DISTANCE, ABOVE = 26.0, math.radians(6.5)
VIEW = 0.56  # tangent of half the horizontal view angle
SHIFT = 0.35  # largest stored background shift, in picture widths


def write_png(path, pixels):
    height, width, _ = pixels.shape
    rows = b"".join(b"\x00" + pixels[y].tobytes() for y in range(height))

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
                     + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))


def spread(data, found):
    """Carries values past the border of the hits, so that blending between neighbouring pixels
    never invents a radius: first a rim of four pixels with real directions, then only the radius
    runs on while the direction becomes zero, which tells the shader that nothing is there."""
    data, known = data.copy(), found.copy()
    for round_ in range(600):
        if known.all():
            break
        for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
            shifted, valid = np.roll(data, step, axis=axis), np.roll(known, step, axis=axis)
            edge = [slice(None)] * 2
            edge[axis] = 0 if step == 1 else -1
            valid[tuple(edge)] = False
            take = valid & ~known
            data[take] = shifted[take]
            if round_ >= 4:
                data[take, 1] = data[take, 2] = 128
            known |= take
    data[~known] = (255, 128, 128)
    return data


def main():
    x = ((np.arange(WIDTH) + 0.5) / WIDTH * 2 - 1) * VIEW
    y = (1 - (np.arange(HEIGHT) + 0.5) / HEIGHT * 2) * VIEW * HEIGHT / WIDTH
    gx, gy = np.meshgrid(x, y)
    n = WIDTH * HEIGHT
    camera = np.array([0.0, math.sin(ABOVE) * DISTANCE, -math.cos(ABOVE) * DISTANCE])
    forward = -camera / np.linalg.norm(camera)
    right = np.array([1.0, 0.0, 0.0])
    up = np.cross(forward, right)
    if up[1] < 0:
        up = -up
    velocity = forward[None, :] + gx.reshape(-1, 1) * right + gy.reshape(-1, 1) * up
    velocity /= np.linalg.norm(velocity, axis=1, keepdims=True)
    position = np.repeat(camera[None, :], n, axis=0)
    momentum = (np.cross(position, velocity) ** 2).sum(axis=1)

    hits = np.zeros((2, n, 3), np.float64)  # radius, cos, sin
    count = np.zeros(n, np.int8)
    final = velocity.copy()
    captured = np.zeros(n, bool)
    active = np.arange(n)
    for step in range(2400):
        p, v = position[active], velocity[active]
        r2 = (p * p).sum(axis=1)
        r = np.sqrt(r2)
        dt = np.clip(0.035 * (r - 0.8), 0.012, 1.4)[:, None]
        v = v + (-1.5 * momentum[active] / (r2 * r2 * r))[:, None] * p * dt
        q = p + v * dt
        crossed = (p[:, 1] * q[:, 1] < 0)
        if crossed.any():
            index = np.nonzero(crossed)[0]
            t = p[index, 1] / (p[index, 1] - q[index, 1])
            at = p[index] + (q[index] - p[index]) * t[:, None]
            radius = np.hypot(at[:, 0], at[:, 2])
            inside = (radius > INNER) & (radius < OUTER)
            index, at, radius = index[inside], at[inside], radius[inside]
            rays = active[index]
            for k in (0, 1):
                chosen = count[rays] == k
                hits[k, rays[chosen]] = np.stack((radius[chosen], at[chosen, 0] / radius[chosen],
                                                  at[chosen, 2] / radius[chosen]), axis=1)
            count[rays] += 1
        position[active], velocity[active] = q, v
        r_new = np.sqrt((q * q).sum(axis=1))
        fell = r_new < 1.02
        gone = (r_new > 45) & ((q * v).sum(axis=1) > 0)
        captured[active[fell]] = True
        done = fell | gone
        final[active[done]] = v[done]
        active = active[~done]
        if not len(active):
            break
    captured[active] = True
    print("RENDERED rays after", step, "steps")

    out = ROOT / "wallpapers" / "blackhole"
    for k, name in enumerate(("disk1.png", "disk2.png")):
        radius, cos, sin = hits[k, :, 0], hits[k, :, 1], hits[k, :, 2]
        found = radius > 0
        data = np.zeros((n, 3), np.uint8)
        data[found, 0] = np.clip((radius[found] - INNER) / (OUTER - INNER) * 255 + 0.5, 0, 255)
        data[found, 1] = np.clip((cos[found] * 0.5 + 0.5) * 255 + 0.5, 0, 255)
        data[found, 2] = np.clip((sin[found] * 0.5 + 0.5) * 255 + 0.5, 0, 255)
        data[found & (radius > 12.25), 1:] = 128  # invisible anyway: "nothing there"
        # rays which circle the hole land almost anywhere, and where two parts of the disk meet the
        # radius jumps; such pixels and their neighbours are marked "nothing there" to avoid speckles
        grid, known = radius.reshape(HEIGHT, WIDTH), found.reshape(HEIGHT, WIDTH)
        rough = np.zeros(grid.shape, np.int8)
        for axis in (0, 1):
            for step in (-2, -1, 1, 2):
                other = np.roll(grid, step, axis=axis)
                rough += known & np.roll(known, step, axis=axis) & (np.abs(grid - other) > 0.3 * abs(step))
        bad = rough >= 3
        for axis in (0, 1):
            bad = bad | np.roll(bad, 1, axis=axis) | np.roll(bad, -1, axis=axis)
        flat = bad.reshape(-1) & found
        data[flat, 1:] = 128
        write_png(out / name, spread(data.reshape(HEIGHT, WIDTH, 3), known))
    final /= np.linalg.norm(final, axis=1, keepdims=True)
    ahead = np.maximum(final @ forward, 0.2)
    bent_x = (final @ right) / ahead / VIEW * 0.5  # in picture widths
    bent_y = -(final @ up) / ahead / VIEW * 0.5
    shift_x = bent_x - gx.reshape(-1) / VIEW * 0.5
    shift_y = bent_y + gy.reshape(-1) / VIEW * 0.5

    def encode(s):
        s = np.clip(s / SHIFT, -1, 1)
        return np.clip((np.sign(s) * np.sqrt(np.abs(s)) * 0.5 + 0.5) * 255 + 0.5, 0, 255).astype(np.uint8)

    data = np.stack((encode(shift_x), encode(shift_y), np.where(captured, 0, 255).astype(np.uint8)), axis=1)
    write_png(out / "sky.png", data.reshape(HEIGHT, WIDTH, 3))
    print("RENDERED", out)


main()
