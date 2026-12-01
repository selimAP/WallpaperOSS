# Wallpaper Engine scenes

WallpaperOSS can import and play **part** of the scene wallpapers (`scene.pkg`) made for Wallpaper
Engine, natively on Linux and without Wine. This page says what works, what does not, how the files
are handled, and why the renderer is our own.

## How to use it

- Library window: *Import …* and pick a `scene.pkg` (or a `project.json`), or *Folder …* for a whole project folder.
- Command line: `wallpapeross import <scene.pkg|folder>`; `wallpapeross inspect <scene.pkg|folder>` shows
  what would be converted and what is not supported, without importing.
- Workshop folders found in the Steam library appear in the library as scenes that "need import"; the
  details pane has an *Import scene* button. The original files are never changed.
- Properties of the original wallpaper (colors, sliders, checkboxes) appear in the properties pane like those
  of every other wallpaper. The preview picture of the project is used; without one a picture is drawn from the layers.

## What is supported

| Area | Status |
|---|---|
| `scene.pkg` packages and unpacked project folders | Yes |
| Textures (`.tex`): RGBA8888, DXT1, DXT3, DXT5, RG88, R8, embedded PNG/JPEG, LZ4 | Yes |
| Image layers: position, size, scale, rotation around the view axis, parent/child, alpha, color, visibility | Yes |
| Blend modes | normal (translucent) and additive; other modes are drawn as normal |
| User properties bound to visibility, alpha and color | Yes |
| Effects (approximated by built-in ones, mask pictures are used) | scroll, cloud motion, water waves, water ripple, shake, foliage sway, pulse; water flow as a slow scroll |
| Particles | box and sphere emitters (drawn as a box), lifetime/size/velocity/color/alpha, gravity and drag, fade, size change; sprites are not rotated |
| Mouse | camera parallax with the depth of each layer (can be switched off in the properties) |
| Several screens, playlists, KDE Plasma, daemon, pause rules, frame rate and render scale | Same as all other wallpapers |

## What is not supported (yet)

- 3D models and model animation (`.mdl`), puppet warp, perspective cameras. A scene made only of these is refused with a clear message.
- Lights, bloom/HDR, sound objects, text objects, video textures, animated sprite sheets (only the first picture is shown).
- Custom effects with their own shaders and all effects not listed above (blur, god rays, cursor ripples, iris, color keying and so on). They are listed in the details pane.
- SceneScript and every kind of script: scripts are **never** run; values driven by them keep their defaults.
- Audio reactivity of scenes. Scenes are not shown as audio reactive.
- Mouse interaction beyond parallax.
- Exact look: effects are approximations written for this project, so scenes can look different from the original.

Every import records what was left out (`compat` in `project.json`), and the details pane shows it.

## Tests and honest limits of the testing

- Unit tests (`tests/test_scene.cpp`) build packages and textures from scratch: every texture format, LZ4 with
  damaged data, truncated and hostile packages (path traversal, absolute and drive paths, absurd counts and sizes),
  3000 randomly damaged textures and packages, missing textures, and the full import into the library.
- `tests/make_scene_pkg.py` builds a complete demo scene (DXT5 sky, masked water, additive glow, particles, user
  property, a 3D object which is refused); it was imported and rendered end to end with the player. A deliberately
  broken `scene.woss.json` (huge sizes, wrong types, paths leaving the folder, thousands of layers, billions of particles) renders without crashing.
- **Not done:** no real workshop scene was available. The file formats were implemented from public descriptions of the
  reverse engineered formats, so details of real files (rare texture container versions, unusual materials)
  may still be wrong. Please report scenes which fail to import; the error message names the cause.

## Security model

Foreign files are only touched by the **importer**, in the process of the window or the command line, never in Plasma:

1. The package table is checked: file count, sizes, offsets inside the file, names (no `..`, no absolute or drive paths, no NUL).
2. All binary reading is bounds checked (`Reader`), textures have size limits, LZ4 data is decompressed with full checks and exact output size, embedded pictures go through Qt's image reader with an allocation limit, the total texture budget of a scene is limited.
3. JSON is parsed with Qt's parser; scripts, shaders and any code of the wallpaper are neither run nor compiled.
4. No output file name comes from the package. Pictures are written as `tex/t<number>.png`.
5. The player (in Plasma and the daemon) reads only the converted `scene.woss.json` and PNG pictures. It clamps every number, limits layers (2000), effects per layer (3), particles (3000 per system, 12000 per scene), and refuses paths leaving the wallpaper folder.

Errors are reported as readable messages; a failed import removes its partial folder.

## Licensing and why the renderer is our own

We looked at the existing open source projects before writing code:

| Project | License | Result |
|---|---|---|
| [catsout/wallpaper-engine-kde-plugin](https://github.com/catsout/wallpaper-engine-kde-plugin) (its scene renderer is a separate submodule) | GPL-2.0 | Not used. |
| [Almamu/linux-wallpaperengine](https://github.com/Almamu/linux-wallpaperengine) | GPL-3.0 | Not used. |
| Open Wallpaper Engine (macOS) | GPL-2.0 for the engine (as listed by third parties; not verified) | Not used. |
| [notscuffed/RePKG](https://github.com/notscuffed/repkg) (package and texture format notes) | not checked | Only as documentation of the formats; no code taken. |

Using any GPL renderer inside WallpaperOSS would make the combined program GPL, and WallpaperOSS has not
chosen a license yet. That decision belongs to the author. A second argument is safety: those renderers run
the foreign shaders and scripts in the desktop session, which this project wanted to avoid. If a GPL
renderer is wanted later, it could be started as a separate optional process without touching our code.

The code in `src/core/scene`, `src/engine/sceneview.*` and `shaders/scenelayer.*` was written for this project.
It uses no third-party library beyond Qt; the LZ4 block decoder is our own implementation of the public
block format. No Wallpaper Engine file, code or asset is included. Wallpapers made by others remain
the property of their authors; users are responsible for what they import.

*"Wallpaper Engine" is a trademark of its owner. WallpaperOSS is not affiliated with it.*
