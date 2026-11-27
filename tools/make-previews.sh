#!/bin/sh
# Regenerates wallpapers/*/preview.jpg from the real shaders.
# Needs a build configured with -DWOSS_BUILD_TOOLS=ON.
set -eu
root=$(cd "$(dirname "$0")/.." && pwd)
build=${1:-$root/build}
for dir in "$root"/wallpapers/*/; do
    id=$(basename "$dir")
    "$build/bin/woss-render" "$id" "$dir/preview.jpg" 640 360 23
    echo "$id"
done
