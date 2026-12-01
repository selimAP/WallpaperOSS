#pragma once

#include <QByteArray>
#include <QImage>
#include <QString>

namespace woss::scene {

struct TexInfo {
    int format = -1;       // 0 RGBA8888, 4 DXT5, 6 DXT3, 7 DXT1, 8 RG88, 9 R8, or -2 for an embedded picture
    int flags = 0;
    bool animated = false; // sprite sheet or gif: only the first picture is used
    bool video = false;    // mp4 texture: not supported
    int width = 0, height = 0;
};

/// Decodes a Wallpaper Engine ".tex" texture into an image. Pictures larger than `maxSide` are scaled down.
/// Returns a null image with `error` set when the data is damaged or in a format that is not supported.
QImage decodeTex(const QByteArray &data, QString *error, TexInfo *info = nullptr, int maxSide = 4096);

/// LZ4 block decompression with full bounds checking (exposed for tests).
bool lz4Block(const uchar *source, qsizetype sourceSize, uchar *target, qsizetype targetSize);

} // namespace woss::scene
