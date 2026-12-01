#!/usr/bin/env python3
"""Looks at the movement of a wallpaper, not only at single frames (build with -DWOSS_BUILD_TOOLS=ON).

  tools/motion.py [--start s] [--seconds s] [--pointer x y] [--out dir] [--video] id [...]

For every wallpaper it renders consecutive frames at 30 fps and writes <out>/<id>.jpg: four moments
and a map of where and how strongly the picture changes from one frame to the next. It reports the
usual change between frames and the largest jump compared with it, which reveals popping and
sudden transitions. --video also writes <out>/<id>.mp4 to watch.
"""
import argparse
import os
import pathlib
import subprocess
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
RENDER = ROOT / "build" / "bin" / "woss-render"
SMALL = (240, 135)


def ffmpeg(*arguments, **options):
    return subprocess.run(["ffmpeg", "-v", "error", "-y", *map(str, arguments)], check=True, **options)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--start", type=float, default=23.0)
    parser.add_argument("--seconds", type=float, default=6.0)
    parser.add_argument("--pointer", type=float, nargs=2, default=(0.5, 0.5))
    parser.add_argument("--out", default=".")
    parser.add_argument("--video", action="store_true")
    parser.add_argument("ids", nargs="+")
    options = parser.parse_args()
    out = pathlib.Path(options.out)
    out.mkdir(parents=True, exist_ok=True)
    count = max(8, int(options.seconds * 30))
    for name in options.ids:
        with tempfile.TemporaryDirectory(prefix="woss-motion-") as work:
            work = pathlib.Path(work)
            env = {**os.environ, "WALLPAPEROSS_CONFIG_DIR": str(work / "config"),
                   "WALLPAPEROSS_DATA_DIR": str(work / "data"), "WOSS_SEQUENCE": str(count)}
            result = subprocess.run([str(RENDER), name, str(work / "f%1.png"), "960", "540", str(options.start),
                                     *map(str, options.pointer)], env=env, capture_output=True, text=True, timeout=600)
            if result.returncode or "compilation failed" in result.stderr or "WallpaperOSS shader" in result.stderr:
                print(name, "FAILED", result.stderr[-1500:])
                continue
            frames = ["-framerate", "30", "-i", work / "f%04d.png"]
            raw = ffmpeg(*frames, "-vf", "scale=%d:%d:flags=area" % SMALL, "-f", "rawvideo", "-pix_fmt", "gray", "-",
                         capture_output=True).stdout
            size = SMALL[0] * SMALL[1]
            pictures = [raw[i * size:(i + 1) * size] for i in range(len(raw) // size)]
            total = [0] * size
            steps = []
            for a, b in zip(pictures, pictures[1:]):
                difference = [abs(x - y) for x, y in zip(a, b)]
                total = [t + d for t, d in zip(total, difference)]
                steps.append(sum(difference) / size)
            usual = sorted(steps)[len(steps) // 2]
            worst = max(range(len(steps)), key=steps.__getitem__)
            print(f"{name:22} change/frame {usual:5.2f}  largest {steps[worst]:5.2f} at "
                  f"{options.start + (worst + 1) / 30:.2f}s", flush=True)
            # 1 grey level of average change per frame is already clearly visible movement
            heat = bytes(min(255, int(t / len(steps) * 60)) for t in total)
            (work / "heat.raw").write_bytes(heat)
            inputs = []
            for k in range(4):
                inputs += ["-i", work / f"f{k * (count - 1) // 3:04d}.png"]
            inputs += ["-f", "rawvideo", "-pix_fmt", "gray", "-s", "%dx%d" % SMALL, "-i", work / "heat.raw"]
            graph = "".join(f"[{i}:v]scale=640:360,format=rgb24[v{i}];" for i in range(5))
            graph += "[v0][v1][v2][v3][v4]xstack=inputs=5:layout=0_0|640_0|0_360|640_360|1280_0:fill=black"
            ffmpeg(*inputs, "-filter_complex", graph, "-frames:v", "1", "-update", "1", out / f"{name}.jpg")
            if options.video:
                ffmpeg(*frames, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", out / f"{name}.mp4")


if __name__ == "__main__":
    main()
