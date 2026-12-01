# WallpaperOSS

A free live wallpaper engine for Linux and an independent alternative to Wallpaper Engine on Windows, built with C++ and Qt 6.

I started this project because I wanted a native, lightweight and resource-efficient live wallpaper engine for Linux.

The project is still in its early stages. My main goal for now is to get everything working while keeping resource usage as low as possible.

Feedback, ideas and contributions are always welcome!

<p align="center">
  <img src="docs/screenshots/library.png" width="48%" alt="WallpaperOSS library">
  <img src="docs/synthwave.gif" width="48%" alt="Synthwave Sunset">
</p>

## Features

- Animated, video, image and web wallpapers, and 2D Wallpaper Engine scenes (`scene.pkg`, partial support)
- 45 built-in animated and customizable wallpapers, mouse interaction can be switched off per wallpaper
- Wallpaper library and playlists
- Multi-monitor support
- Adjustable FPS, render resolution and quality
- Automatic pausing and battery-saving options
- Native KDE Plasma integration
- Experimental Wayland and X11 support

The included wallpapers were created with AI assistance. They can be customized, improved and extended with new wallpapers.

Photographs, textures and 3D models used in some of them are CC0 material from [Poly Haven](https://polyhaven.com); see [docs/ASSETS.md](docs/ASSETS.md).

## Tested on

- Arch Linux x86_64
- KDE Plasma 6

More Linux distributions and desktop environments still need testing.

## Installation

### Arch Linux

From the project directory:

```bash
sudo pacman -S --needed base-devel
cd packaging/arch
makepkg -si
```

Activate WallpaperOSS on KDE Plasma:

```bash
wallpapeross activate
```

Open the application:

```bash
wallpapeross
```

If the wallpaper plugin does not appear, restart your desktop session.

## Compatibility

Compatible Wallpaper Engine video and web wallpaper folders can be imported.

**Scene wallpapers (`scene.pkg`) are supported in part.** Import a `scene.pkg` or a whole project folder
(library window: *Import …*, or `wallpapeross import <path>`). The scene is converted once into a small,
checked format; nothing from the original is executed. 2D scenes with image layers, blend modes, a set
of common effects, simple particle systems, user properties and mouse parallax play natively, without Wine.
3D models, lights, sound, SceneScript, custom effect shaders and audio reactivity are **not** supported yet.
`wallpapeross inspect <scene.pkg>` tells you beforehand what of a scene will work. The honest feature
table, the security model and the licensing considerations are in
[docs/WALLPAPER_ENGINE.md](docs/WALLPAPER_ENGINE.md). This part has been tested with scenes built from
scratch and with damaged files, but not yet with a large collection of real workshop scenes.

Users are responsible for the third-party content they import and use.

## Contributing

Feel free to open an issue or submit a pull request if you want to contribute.

New wallpapers, performance improvements, bug fixes and support for other Linux desktop environments are especially welcome.

## Credits

This project is being developed with AI assistance.

WallpaperOSS is an independent project and is not affiliated with or endorsed by Wallpaper Engine, Valve, Steam, Shadertoy, KDE or Arch Linux. No Wallpaper Engine code or assets are included.

## Third-party notices

### PipeWire

The audio capture implementation in `src/engine/audiospectrum.cpp` follows the usage pattern of the [PipeWire audio capture example](https://docs.pipewire.org/audio-capture_8c-example.html).

Copyright © 2022 Wim Taymans

Permission is hereby granted, free of charge, to any person obtaining a copy of this software
and associated documentation files (the "Software"), to deal in the Software without
restriction, including without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the
Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice (including the next paragraph) shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING
BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

### Dependencies

WallpaperOSS uses Qt, PipeWire, LayerShellQt, libxcb and optionally FFmpeg. These dependencies retain their respective licenses and are installed separately.

Redistribution of binary packages must comply with the applicable third-party licenses.
