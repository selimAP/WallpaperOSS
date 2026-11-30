#!/usr/bin/env python3
"""Downloads the CC0 assets listed in assets.json from Poly Haven into .asset-cache/."""
import json
import pathlib
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]
CACHE = ROOT / ".asset-cache"
AGENT = {"User-Agent": "scene-fetcher/1.0"}


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=300).read()


def save(url, path):
    if path.exists():
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_suffix(path.suffix + ".part")
    part.write_bytes(get(url))
    part.rename(path)
    print(path.relative_to(CACHE), path.stat().st_size // 1024, "KB", flush=True)


def inside(base, relative):
    path = (base / relative).resolve()
    if base.resolve() not in path.parents:
        raise ValueError("path leaves the asset folder: " + relative)
    return path


def main():
    wanted = json.loads((pathlib.Path(__file__).parent / "assets.json").read_text())
    for kind in ("models", "textures", "hdris"):
        for name, size in wanted.get(kind, {}).items():
            base = CACHE / kind / name
            if (base / ".done").exists():
                continue
            files = json.loads(get(f"https://api.polyhaven.com/files/{name}"))
            if kind == "models":
                entry = files["gltf"][size]["gltf"]
                save(entry["url"], base / "model.gltf")
                for relative, extra in entry["include"].items():
                    save(extra["url"], inside(base, relative))
            elif kind == "textures":
                for key, local in (("Diffuse", "color"), ("nor_gl", "normal"), ("Rough", "rough")):
                    save(files[key][size]["jpg"]["url"], base / f"{local}.jpg")
            else:
                save(files["hdri"][size]["hdr"]["url"], base / "sky.hdr")
            (base / ".done").touch()


if __name__ == "__main__":
    main()
