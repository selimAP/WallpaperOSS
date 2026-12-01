# Building the pictures of the wallpapers

The finished pictures are part of the repository; nothing here is needed to build or run the program.
Third party material is CC0 from Poly Haven and listed in [docs/ASSETS.md](../../docs/ASSETS.md).
Downloads are cached in `.asset-cache/` (ignored by git). Blender and ffmpeg are required.

| Command | Makes |
|---|---|
| `tools/scenes/render.sh [--draft] <scene>...` | Blender scenes: `scene.jpg`, `aux.png`, sprite sheets. Render one job at a time. |
| `Blender -b --factory-startup --python tools/scenes/props.py -- lanterns\|lighthouse` | Sprite sheets: paper lanterns, ship and gulls. |
| `Blender -b --factory-startup --python tools/scenes/space.py -- planet\|terrain` | Generated maps for the ringed planet and hologram wallpapers. |
| `Blender -b --factory-startup --python tools/scenes/blackhole.py` | Light paths around the black hole. |
| `tools/scenes/credits.py` | Regenerates `docs/ASSETS.md`. |
| `tools/qa.py [--sheet out.jpg] [id...]` | Blank, animation, pointer reaction and frame cost. |
| `tools/motion.py [--seconds s] id...` | Movement over consecutive frames: motion map, sudden jumps, optional video. |

The last two need a build with `-DWOSS_BUILD_TOOLS=ON`.

Special cases: `deep-nebula` renders the nebula layers, `orbit` makes the Earth maps and the space
station, `interstellar` makes the maps of the distant world and the flight deck, `bookshop` renders
`evening-bookshop`. The street, shop and greenhouse scenes share `streetkit.py` and `cafekit.py`.
