#!/bin/sh
# Renders photographic scenes with Blender.
#   tools/scenes/render.sh [--draft] <scene>...
set -eu
dir=$(cd "$(dirname "$0")" && pwd)
blender=${BLENDER:-blender}
command -v "$blender" >/dev/null || blender=/Applications/Blender.app/Contents/MacOS/Blender
draft=
if [ "${1:-}" = --draft ]; then draft=--draft; shift; fi
python3 -I "$dir/fetch.py"
for scene in "$@"; do
    echo "== $scene"
    "$blender" -b --factory-startup --python-exit-code 1 --python "$dir/$scene.py" -- $draft |
        grep -E 'RENDERED|Error|Traceback|File "|rror:|unknown' || true
done
