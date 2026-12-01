#include "tex.h"

#include "reader.h"

#include <QCoreApplication>
#include <QImageReader>
#include <QBuffer>

#include <algorithm>

namespace woss::scene {

static QString tr(const char *text) { return QCoreApplication::translate("woss::scene", text); }

bool lz4Block(const uchar *src, qsizetype srcSize, uchar *dst, qsizetype dstSize)
{
    qsizetype in = 0, out = 0;
    while (in < srcSize) {
        const int token = src[in++];
        qsizetype literals = token >> 4;
        if (literals == 15) {
            int add;
            do {
                if (in >= srcSize)
                    return false;
                add = src[in++];
                literals += add;
                if (literals > dstSize)
                    return false;
            } while (add == 255);
        }
        if (literals > srcSize - in || literals > dstSize - out)
            return false;
        std::memcpy(dst + out, src + in, literals);
        in += literals;
        out += literals;
        if (in >= srcSize)
            break; // the last sequence has literals only
        if (srcSize - in < 2)
            return false;
        const qsizetype offset = src[in] | (src[in + 1] << 8);
        in += 2;
        if (offset == 0 || offset > out)
            return false;
        qsizetype match = token & 15;
        if (match == 15) {
            int add;
            do {
                if (in >= srcSize)
                    return false;
                add = src[in++];
                match += add;
                if (match > dstSize)
                    return false;
            } while (add == 255);
        }
        match += 4;
        if (match > dstSize - out)
            return false;
        for (qsizetype i = 0; i < match; ++i, ++out) // may overlap, so byte by byte
            dst[out] = dst[out - offset];
    }
    return out == dstSize;
}

namespace {

QRgb expand565(uint v, int alpha = 255)
{
    const int r = (v >> 11) & 31, g = (v >> 5) & 63, b = v & 31;
    return qRgba((r << 3) | (r >> 2), (g << 2) | (g >> 4), (b << 3) | (b >> 2), alpha);
}

// one 4x4 block of colours: the shared part of DXT1, DXT3 and DXT5
void colourBlock(const uchar *p, QRgb out[16], bool oneBitAlpha)
{
    const uint c0 = p[0] | (p[1] << 8), c1 = p[2] | (p[3] << 8);
    QRgb palette[4] = {expand565(c0), expand565(c1), 0, 0};
    if (c0 > c1 || !oneBitAlpha) {
        palette[2] = qRgb((2 * qRed(palette[0]) + qRed(palette[1])) / 3, (2 * qGreen(palette[0]) + qGreen(palette[1])) / 3,
                          (2 * qBlue(palette[0]) + qBlue(palette[1])) / 3);
        palette[3] = qRgb((qRed(palette[0]) + 2 * qRed(palette[1])) / 3, (qGreen(palette[0]) + 2 * qGreen(palette[1])) / 3,
                          (qBlue(palette[0]) + 2 * qBlue(palette[1])) / 3);
    } else {
        palette[2] = qRgb((qRed(palette[0]) + qRed(palette[1])) / 2, (qGreen(palette[0]) + qGreen(palette[1])) / 2,
                          (qBlue(palette[0]) + qBlue(palette[1])) / 2);
        palette[3] = qRgba(0, 0, 0, 0);
    }
    uint bits = p[4] | (p[5] << 8) | (p[6] << 16) | (uint(p[7]) << 24);
    for (int i = 0; i < 16; ++i, bits >>= 2)
        out[i] = palette[bits & 3];
}

void alphaBlockDxt5(const uchar *p, uchar out[16])
{
    int a[8] = {p[0], p[1]};
    if (a[0] > a[1]) {
        for (int i = 1; i < 7; ++i)
            a[i + 1] = ((7 - i) * a[0] + i * a[1]) / 7;
    } else {
        for (int i = 1; i < 5; ++i)
            a[i + 1] = ((5 - i) * a[0] + i * a[1]) / 5;
        a[6] = 0;
        a[7] = 255;
    }
    quint64 bits = 0;
    for (int i = 0; i < 6; ++i)
        bits |= quint64(p[2 + i]) << (8 * i);
    for (int i = 0; i < 16; ++i, bits >>= 3)
        out[i] = uchar(a[bits & 7]);
}

QImage decodeDxt(const uchar *data, qsizetype size, int width, int height, int format)
{
    const int blockBytes = format == 7 ? 8 : 16;
    const qint64 blocksX = (width + 3) / 4, blocksY = (height + 3) / 4;
    if (blocksX * blocksY * blockBytes > size)
        return {};
    QImage image(width, height, QImage::Format_ARGB32);
    if (image.isNull())
        return {};
    for (int by = 0; by < blocksY; ++by) {
        for (int bx = 0; bx < blocksX; ++bx) {
            const uchar *p = data + (by * blocksX + bx) * blockBytes;
            QRgb pixels[16];
            uchar alpha[16];
            if (format == 7) {
                colourBlock(p, pixels, true);
            } else if (format == 6) { // DXT3: explicit 4 bit alpha
                colourBlock(p + 8, pixels, false);
                for (int i = 0; i < 16; ++i) {
                    const int v = (p[i / 2] >> ((i & 1) * 4)) & 15;
                    alpha[i] = uchar(v * 17);
                }
            } else { // DXT5
                colourBlock(p + 8, pixels, false);
                alphaBlockDxt5(p, alpha);
            }
            for (int i = 0; i < 16; ++i) {
                const int x = bx * 4 + (i & 3), y = by * 4 + (i >> 2);
                if (x >= width || y >= height)
                    continue;
                QRgb c = pixels[i];
                if (format != 7)
                    c = qRgba(qRed(c), qGreen(c), qBlue(c), alpha[i]);
                reinterpret_cast<QRgb *>(image.scanLine(y))[x] = c;
            }
        }
    }
    return image;
}

} // namespace

QImage decodeTex(const QByteArray &data, QString *error, TexInfo *info, int maxSide)
{
    TexInfo local;
    TexInfo &out = info ? *info : local;
    const auto fail = [&](const QString &message) {
        if (error)
            *error = message;
        return QImage();
    };
    Reader r(data);
    const QString magic1 = r.zeroString(), magic2 = r.zeroString();
    if (!r.ok() || !magic1.startsWith("TEXV") || !magic2.startsWith("TEXI"))
        return fail(tr("This is not a Wallpaper Engine texture."));
    out.format = r.i32();
    out.flags = r.i32();
    const int textureWidth = r.i32(), textureHeight = r.i32();
    const int imageWidth = r.i32(), imageHeight = r.i32();
    r.i32(); // unknown
    out.animated = (out.flags & 4) != 0;
    const QString container = r.zeroString();
    if (!r.ok() || !container.startsWith("TEXB"))
        return fail(tr("The texture is damaged (no image container)."));
    const int version = container.mid(4).toInt();
    if (version < 1 || version > 4)
        return fail(tr("The texture uses an unknown container version (%1).").arg(container));
    const int imageCount = r.i32();
    int embeddedFormat = -1;
    if (version >= 3)
        embeddedFormat = r.i32();
    if (version >= 4)
        out.video = r.i32() == 1;
    if (!r.ok() || imageCount < 1 || imageCount > 4096)
        return fail(tr("The texture is damaged (invalid image count)."));
    if (out.video)
        return fail(tr("Video textures are not supported."));
    if (textureWidth <= 0 || textureHeight <= 0 || textureWidth > 16384 || textureHeight > 16384
        || qint64(textureWidth) * textureHeight > (96LL << 20))
        return fail(tr("The texture has an unreasonable size (%1 x %2).").arg(textureWidth).arg(textureHeight));
    out.width = imageWidth > 0 ? imageWidth : textureWidth;
    out.height = imageHeight > 0 ? imageHeight : textureHeight;

    // only the first image and its largest mip level are needed
    const int mipCount = r.i32();
    if (!r.ok() || mipCount < 1 || mipCount > 64)
        return fail(tr("The texture is damaged (invalid mip level count)."));
    const int width = r.i32(), height = r.i32();
    QByteArray pixels;
    if (version == 1) {
        pixels = r.bytes(r.i32());
    } else {
        const bool compressed = r.i32() != 0;
        const int expected = r.i32();
        const int stored = r.i32();
        pixels = r.bytes(stored);
        if (r.ok() && compressed) {
            if (expected <= 0 || expected > (1 << 30))
                return fail(tr("The texture is damaged (invalid decompressed size)."));
            QByteArray raw(expected, Qt::Uninitialized);
            if (!lz4Block(reinterpret_cast<const uchar *>(pixels.constData()), pixels.size(),
                          reinterpret_cast<uchar *>(raw.data()), expected))
                return fail(tr("The texture data could not be decompressed."));
            pixels = raw;
        }
    }
    if (!r.ok())
        return fail(tr("The texture is truncated."));
    if (width <= 0 || height <= 0 || width > 16384 || height > 16384)
        return fail(tr("The texture has an invalid size."));

    QImage image;
    if (embeddedFormat >= 0) { // a whole picture file (png, jpeg ...) is stored
        out.format = -2;
        QBuffer buffer(&pixels);
        buffer.open(QIODevice::ReadOnly);
        QImageReader reader(&buffer);
        reader.setAllocationLimit(512);
        image = reader.read();
        if (image.isNull())
            return fail(tr("The embedded picture cannot be decoded: %1").arg(reader.errorString()));
    } else {
        const uchar *p = reinterpret_cast<const uchar *>(pixels.constData());
        switch (out.format) {
        case 0:
            if (qint64(width) * height * 4 > pixels.size())
                return fail(tr("The texture is truncated."));
            image = QImage(p, width, height, width * 4, QImage::Format_RGBA8888).copy();
            break;
        case 4:
        case 6:
        case 7:
            image = decodeDxt(p, pixels.size(), width, height, out.format);
            break;
        case 8: // two channels: grey and alpha
            if (qint64(width) * height * 2 > pixels.size())
                return fail(tr("The texture is truncated."));
            image = QImage(width, height, QImage::Format_ARGB32);
            for (int y = 0; y < height; ++y)
                for (int x = 0; x < width; ++x) {
                    const uchar g = p[(y * width + x) * 2], a = p[(y * width + x) * 2 + 1];
                    reinterpret_cast<QRgb *>(image.scanLine(y))[x] = qRgba(g, g, g, a);
                }
            break;
        case 9: // one channel
            if (qint64(width) * height > pixels.size())
                return fail(tr("The texture is truncated."));
            image = QImage(width, height, QImage::Format_ARGB32);
            for (int y = 0; y < height; ++y)
                for (int x = 0; x < width; ++x) {
                    const uchar g = p[y * width + x];
                    reinterpret_cast<QRgb *>(image.scanLine(y))[x] = qRgba(g, g, g, 255);
                }
            break;
        default:
            return fail(tr("The texture format %1 is not supported.").arg(out.format));
        }
        if (image.isNull())
            return fail(tr("The texture data is damaged."));
    }
    // textures are stored padded to a power of two; the real picture is the upper left part
    if (out.width > 0 && out.height > 0 && (out.width < image.width() || out.height < image.height()))
        image = image.copy(0, 0, qMin(out.width, image.width()), qMin(out.height, image.height()));
    if (qMax(image.width(), image.height()) > maxSide)
        image = image.scaled(maxSide, maxSide, Qt::KeepAspectRatio, Qt::SmoothTransformation);
    return image.convertToFormat(QImage::Format_ARGB32_Premultiplied);
}

} // namespace woss::scene
