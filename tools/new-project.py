#!/usr/bin/env python3
"""Creates wallpapers/<id>/project.json from the `//!` line at the top of shader.frag.

//! Title | Description | Label=#hex; ... | Label:min:max:default; ... [| audio]
"""
import json
import pathlib
import sys

root = pathlib.Path(__file__).resolve().parent.parent / "wallpapers"
for shader in sorted(root.glob("*/shader.frag")):
    first = shader.read_text().split("\n", 1)[0]
    if not first.startswith("//!"):
        continue
    parts = [part.strip() for part in first[3:].split("|")]
    title, description, colors, sliders = parts[:4]
    properties = {}
    for number, entry in enumerate(filter(None, (c.strip() for c in colors.split(";"))), 1):
        label, value = entry.split("=")
        properties[f"color{number}"] = {"type": "color", "text": label.strip(), "value": value.strip()}
    for number, entry in enumerate(filter(None, (s.strip() for s in sliders.split(";"))), 1):
        label, low, high, value = entry.split(":")
        properties[f"param{number}"] = {"type": "slider", "text": label.strip(), "min": float(low),
                                        "max": float(high), "value": float(value)}
    if len(properties) == 0:
        sys.exit(f"{shader}: no properties")
    for order, entry in enumerate(properties.values()):
        entry["order"] = order
    project = {"title": title, "description": description, "type": "shader", "file": "shader.frag",
               "preview": "preview.jpg", "audio": "audio" in parts[4:], "general": {"properties": properties}}
    shader.with_name("project.json").write_text(json.dumps(project, indent=2, ensure_ascii=False) + "\n")
