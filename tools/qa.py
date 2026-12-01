#!/usr/bin/env python3
"""Checks wallpapers one by one with the offscreen renderer (build with -DWOSS_BUILD_TOOLS=ON).

  tools/qa.py [--sheet out.jpg] [id ...]

For every wallpaper it reports whether the picture is blank, how much changes over time,
how much changes when the pointer is used, and the frame cost at 1920x1080. The cost is only
comparable between wallpapers on the same machine. --sheet also writes a contact sheet
(left: pointer resting, right: pointer used).
"""
import os
import pathlib
import re
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
RENDER = ROOT / "build" / "bin" / "woss-render"


def render(name, out, time, pointer, env, bench=0):
    result = subprocess.run([str(RENDER), name, str(out), "1920", "1080", str(time), *map(str, pointer)],
                            env={**env, "WOSS_BENCH": str(bench)}, capture_output=True, text=True, timeout=120)
    if result.returncode != 0 or "WallpaperOSS shader" in result.stderr or "compilation failed" in result.stderr:
        raise RuntimeError(result.stderr[-800:])
    for line in result.stdout.splitlines():
        if line.startswith("BENCH"):
            return float(line.split()[1])
    return 0.0


def pixels(path):
    return subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-vf", "scale=320:180:flags=area", "-f",
                           "rawvideo", "-pix_fmt", "rgb24", "-"], check=True, capture_output=True).stdout


def changed(a, b):
    """Share of pixels that differ visibly, in percent."""
    count = sum(1 for i in range(0, len(a), 3) if max(abs(a[i + c] - b[i + c]) for c in range(3)) > 6)
    return 100.0 * count / (len(a) / 3)


def risky(name):
    """Lines with smoothstep(x, x * k, ..): both edges meet when x is zero, which is undefined and
    looks different from one graphics driver to the next."""
    code = (ROOT / "wallpapers" / name / "shader.frag").read_text()
    pattern = re.compile(r"smoothstep\(\s*([A-Za-z_]\w*)\s*,\s*\1\s*\*")
    return [code[:m.start()].count("\n") + 1 for m in pattern.finditer(code)]


def main():
    arguments = sys.argv[1:]
    sheet = None
    if arguments[:1] == ["--sheet"]:
        sheet, arguments = arguments[1], arguments[2:]
    names = arguments or sorted(p.parent.name for p in (ROOT / "wallpapers").glob("*/project.json"))
    work = pathlib.Path(tempfile.mkdtemp(prefix="woss-qa-"))
    env = {**os.environ, "WALLPAPEROSS_CONFIG_DIR": str(work / "config"),
           "WALLPAPEROSS_DATA_DIR": str(work / "data")}
    pictures = []
    print(f"{'wallpaper':24} {'mean':>5} {'moves%':>7} {'pointer%':>8} {'ms':>6}")
    for name in names:
        try:
            rest, later, used = (work / f"{name}-{k}.png" for k in ("a", "b", "c"))
            cost = render(name, rest, 23.0, (0.5, 0.5), env, bench=60)
            render(name, rest, 23.0, (0.5, 0.5), env)
            render(name, later, 24.2, (0.5, 0.5), env)
            render(name, used, 23.0, (0.28, 0.36), env)
            a, b, c = pixels(rest), pixels(later), pixels(used)
            mean = sum(a) / len(a)
            moving, pointer = changed(a, b), changed(a, c)
            notes = [text for text, bad in (("BLANK", mean < 3), ("STILL", moving < 0.3),
                                            ("NO POINTER", pointer < 0.3)) if bad]
            print(f"{name:24} {mean:5.0f} {moving:7.1f} {pointer:8.1f} {cost:6.2f} {' '.join(notes)}", flush=True)
            pictures += [rest, used]
            for line in risky(name):
                print(f"{'':24} check line {line}: the two edges of smoothstep() can coincide")
        except Exception as error:
            print(f"{name:24} FAILED {error}", flush=True)
    if sheet and pictures:
        inputs, filters = [], []
        for i, picture in enumerate(pictures):
            inputs += ["-i", str(picture)]
            filters.append(f"[{i}:v]scale=640:360,format=rgb24[v{i}]")
        layout = "|".join(f"{(i % 2) * 644}_{(i // 2) * 364}" for i in range(len(pictures)))
        graph = ";".join(filters) + ";" + "".join(f"[v{i}]" for i in range(len(pictures)))
        graph += f"xstack=inputs={len(pictures)}:layout={layout}:fill=black"
        subprocess.run(["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", graph, "-frames:v", "1",
                        "-update", "1", sheet], check=True)


if __name__ == "__main__":
    main()
