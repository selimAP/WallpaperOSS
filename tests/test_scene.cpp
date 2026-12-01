// Tests for the Wallpaper Engine scene import. The packages and textures are built here from
// scratch: no file of the original application is needed or included.
#include "library.h"
#include "scene/pkg.h"
#include "scene/sceneimport.h"
#include "scene/tex.h"

#include <QBuffer>
#include <QDir>
#include <QFile>
#include <QImage>
#include <QJsonArray>
#include <QJsonDocument>
#include <QJsonObject>
#include <QTemporaryDir>
#include <QTest>

using namespace woss::scene;

namespace {

void put32(QByteArray &out, qint32 v) { out.append(reinterpret_cast<const char *>(&v), 4); }
void putString(QByteArray &out, const QByteArray &s) { put32(out, s.size()); out.append(s); }
void putZero(QByteArray &out, const char *s) { out.append(s); out.append('\0'); }

/// A texture container of the given format, `mips` holds the data of the largest level.
QByteArray makeTex(int format, int width, int height, const QByteArray &data, bool lz4 = false, int expected = 0, int flags = 0)
{
    QByteArray t;
    putZero(t, "TEXV0005");
    putZero(t, "TEXI0001");
    put32(t, format);
    put32(t, flags);
    put32(t, width);
    put32(t, height);
    put32(t, width);
    put32(t, height);
    put32(t, 0);
    putZero(t, "TEXB0003");
    put32(t, 1);  // images
    put32(t, -1); // no embedded picture format
    put32(t, 1);  // mip levels
    put32(t, width);
    put32(t, height);
    put32(t, lz4 ? 1 : 0);
    put32(t, expected ? expected : data.size());
    put32(t, data.size());
    t.append(data);
    return t;
}

QByteArray literalBlock(const QByteArray &raw)
{
    QByteArray out;
    const int n = raw.size();
    if (n < 15) {
        out.append(char(n << 4));
    } else {
        out.append(char(0xF0));
        int rest = n - 15;
        while (rest >= 255) {
            out.append(char(255));
            rest -= 255;
        }
        out.append(char(rest));
    }
    out.append(raw);
    return out;
}

QByteArray makePkg(const QList<QPair<QString, QByteArray>> &files)
{
    QByteArray table;
    putString(table, "PKGV0001");
    put32(table, files.size());
    qint32 offset = 0;
    for (const auto &f : files) {
        putString(table, f.first.toUtf8());
        put32(table, offset);
        put32(table, f.second.size());
        offset += f.second.size();
    }
    for (const auto &f : files)
        table.append(f.second);
    return table;
}

QByteArray json(const QJsonObject &o) { return QJsonDocument(o).toJson(QJsonDocument::Compact); }

QByteArray solid(int w, int h, QRgb colour)
{
    QByteArray data;
    for (int i = 0; i < w * h; ++i) {
        data.append(char(qRed(colour)));
        data.append(char(qGreen(colour)));
        data.append(char(qBlue(colour)));
        data.append(char(qAlpha(colour)));
    }
    return data;
}

QList<QPair<QString, QByteArray>> sampleScene()
{
    QList<QPair<QString, QByteArray>> files;
    files << qMakePair(QString("scene.json"), json({
        {"general", QJsonObject{{"clearcolor", "0.1 0.2 0.3"}, {"orthogonalprojection", QJsonObject{{"width", 1920}, {"height", 1080}}},
                                {"cameraparallax", true}, {"cameraparallaxamount", 0.5}}},
        {"objects", QJsonArray{
            QJsonObject{{"id", 1}, {"name", "sky"}, {"image", "models/sky.json"}, {"origin", "960 540 0"}, {"size", "1920 1080"},
                        {"effects", QJsonArray{QJsonObject{{"file", "effects/waterwaves/effect.json"},
                            {"passes", QJsonArray{QJsonObject{{"constantshadervalues", QJsonObject{{"speed", 3}, {"strength", 0.5}}}}}}},
                            QJsonObject{{"file", "effects/madeupshader/effect.json"}}}}},
            QJsonObject{{"id", 2}, {"name", "glow"}, {"image", "models/glow.json"}, {"origin", "400 300 0"}, {"size", "64 64"},
                        {"alpha", QJsonObject{{"user", "glowAlpha"}, {"value", 0.8}}}, {"parent", 1}},
            QJsonObject{{"id", 3}, {"name", "sparks"}, {"particle", "particles/sparks.json"}, {"origin", "960 100 0"}},
            QJsonObject{{"id", 4}, {"name", "statue"}, {"model", "models/statue.mdl"}, {"origin", "0 0 0"}},
            QJsonObject{{"id", 5}, {"name", "hidden"}, {"image", "models/sky.json"}, {"visible", false}},
        }}}));
    files << qMakePair(QString("models/sky.json"), json({{"material", "materials/sky.json"}}));
    files << qMakePair(QString("models/glow.json"), json({{"material", "materials/glow.json"}}));
    files << qMakePair(QString("materials/sky.json"), json({{"passes", QJsonArray{QJsonObject{{"textures", QJsonArray{"sky"}}}}}}));
    files << qMakePair(QString("materials/glow.json"), json({{"passes", QJsonArray{QJsonObject{{"blending", "additive"}, {"textures", QJsonArray{"glow"}}}}}}));
    files << qMakePair(QString("materials/sky.tex"), makeTex(0, 4, 4, solid(4, 4, qRgba(10, 20, 200, 255))));
    files << qMakePair(QString("materials/glow.tex"), makeTex(0, 2, 2, solid(2, 2, qRgba(255, 255, 255, 128))));
    files << qMakePair(QString("particles/sparks.json"), json({
        {"material", "materials/particle/spark.json"}, {"maxcount", 200},
        {"emitter", QJsonArray{QJsonObject{{"name", "boxrandom"}, {"rate", 30}, {"distancemax", "100 10 0"}, {"origin", "0 0 0"}}}},
        {"initializer", QJsonArray{QJsonObject{{"name", "lifetimerandom"}, {"min", 1}, {"max", 3}},
                                    QJsonObject{{"name", "sizerandom"}, {"min", 5}, {"max", 12}},
                                    QJsonObject{{"name", "velocityrandom"}, {"min", "-10 20 0"}, {"max", "10 60 0"}}}},
        {"operator", QJsonArray{QJsonObject{{"name", "movement"}, {"gravity", "0 -5 0"}}, QJsonObject{{"name", "alphafade"}},
                                 QJsonObject{{"name", "turbulence"}}}}}));
    files << qMakePair(QString("materials/particle/spark.json"), json({{"passes", QJsonArray{QJsonObject{{"blending", "additive"}, {"textures", QJsonArray{"particle/spark"}}}}}}));
    files << qMakePair(QString("materials/particle/spark.tex"), makeTex(0, 2, 2, solid(2, 2, qRgba(255, 200, 100, 255))));
    return files;
}

} // namespace

class TestScene : public QObject
{
    Q_OBJECT

    QTemporaryDir m_dir;

private slots:
    void initTestCase()
    {
        qputenv("WALLPAPEROSS_CONFIG_DIR", m_dir.filePath("config").toUtf8());
        qputenv("WALLPAPEROSS_DATA_DIR", m_dir.filePath("data").toUtf8());
    }

    void lz4Blocks()
    {
        const QByteArray raw = "abcdabcdabcdabcd";
        QByteArray packed;
        packed.append(char(0x40 | 8)); // 4 literals, match length 8 + 4 = 12
        packed.append("abcd");
        packed.append(char(4));
        packed.append(char(0));
        QByteArray out(16, 0);
        QVERIFY(lz4Block(reinterpret_cast<const uchar *>(packed.constData()), packed.size(), reinterpret_cast<uchar *>(out.data()), 16));
        QCOMPARE(out, raw);
        // damaged: an offset reaching before the start, a match beyond the output, truncated input
        QByteArray bad = packed;
        bad[5] = char(9);
        QVERIFY(!lz4Block(reinterpret_cast<const uchar *>(bad.constData()), bad.size(), reinterpret_cast<uchar *>(out.data()), 16));
        QVERIFY(!lz4Block(reinterpret_cast<const uchar *>(packed.constData()), packed.size(), reinterpret_cast<uchar *>(out.data()), 10));
        QVERIFY(!lz4Block(reinterpret_cast<const uchar *>(packed.constData()), 3, reinterpret_cast<uchar *>(out.data()), 16));
        QByteArray big = literalBlock(QByteArray(300, 'x'));
        QByteArray big_out(300, 0);
        QVERIFY(lz4Block(reinterpret_cast<const uchar *>(big.constData()), big.size(), reinterpret_cast<uchar *>(big_out.data()), 300));
        QCOMPARE(big_out, QByteArray(300, 'x'));
    }

    void texFormats()
    {
        QString error;
        TexInfo info;
        QImage rgba = decodeTex(makeTex(0, 4, 2, solid(4, 2, qRgba(255, 0, 0, 255))), &error, &info);
        QVERIFY2(!rgba.isNull(), qPrintable(error));
        QCOMPARE(rgba.size(), QSize(4, 2));
        QCOMPARE(rgba.pixelColor(1, 1), QColor(255, 0, 0));

        // DXT1: red and blue end points, all indices zero -> red
        QByteArray block;
        block.append(char(0x00)); block.append(char(0xF8)); block.append(char(0x1F)); block.append(char(0x00));
        block.append(QByteArray(4, 0));
        QImage dxt1 = decodeTex(makeTex(7, 4, 4, block), &error);
        QVERIFY2(!dxt1.isNull(), qPrintable(error));
        QCOMPARE(dxt1.pixelColor(2, 2), QColor(255, 0, 0));
        // DXT5 with opaque alpha
        QByteArray dxt5(8, 0);
        dxt5[0] = char(255); dxt5[1] = char(255);
        dxt5.append(block);
        QImage five = decodeTex(makeTex(4, 4, 4, dxt5), &error);
        QVERIFY2(!five.isNull(), qPrintable(error));
        QCOMPARE(five.pixelColor(0, 0), QColor(255, 0, 0));
        // padded to a power of two: only the real picture remains
        QByteArray padded = solid(8, 8, qRgba(0, 255, 0, 255));
        QByteArray t = makeTex(0, 8, 8, padded);
        // image size 5x3 is stored in the header after the texture size
        qint32 w = 5, h = 3;
        const int imageSizeOffset = 9 + 9 + 4 * 4;
        t.replace(imageSizeOffset, 4, reinterpret_cast<const char *>(&w), 4);
        t.replace(imageSizeOffset + 4, 4, reinterpret_cast<const char *>(&h), 4);
        QCOMPARE(decodeTex(t, &error).size(), QSize(5, 3));
        // LZ4 compressed
        const QByteArray raw = solid(4, 4, qRgba(1, 2, 3, 255));
        QImage z = decodeTex(makeTex(0, 4, 4, literalBlock(raw), true, raw.size()), &error);
        QVERIFY2(!z.isNull(), qPrintable(error));
        QCOMPARE(z.pixelColor(3, 3), QColor(1, 2, 3));
    }

    void damagedTexturesAreRefused()
    {
        QString error;
        QVERIFY(decodeTex("garbage", &error).isNull());
        QVERIFY(!error.isEmpty());
        const QByteArray good = makeTex(0, 4, 4, solid(4, 4, qRgba(1, 2, 3, 255)));
        for (int cut : {5, 20, 40, 60, int(good.size()) - 1}) {
            error.clear();
            QVERIFY2(decodeTex(good.left(cut), &error).isNull(), qPrintable(QString::number(cut)));
            QVERIFY(!error.isEmpty());
        }
        // an unreasonable size must not be allocated
        QByteArray huge = makeTex(0, 4, 4, solid(4, 4, 0));
        qint32 big = 1 << 30;
        huge.replace(9 + 9 + 8, 4, reinterpret_cast<const char *>(&big), 4);
        QVERIFY(decodeTex(huge, &error).isNull());
        QByteArray lie = makeTex(0, 4, 4, literalBlock(QByteArray(64, 'a')), true, 1 << 29);
        QVERIFY(decodeTex(lie, &error).isNull());
        // videos are refused with a clear message
        QByteArray video = makeTex(0, 4, 4, QByteArray(10, 0));
        video.replace(video.indexOf("TEXB0003"), 8, "TEXB0004");
        QVERIFY(decodeTex(video, &error).isNull());
    }

    void packageRoundTrip()
    {
        const QString path = m_dir.filePath("scene.pkg");
        QFile f(path);
        QVERIFY(f.open(QIODevice::WriteOnly));
        f.write(makePkg(sampleScene()));
        f.close();
        PkgArchive archive;
        QString error;
        QVERIFY2(archive.open(path, &error), qPrintable(error));
        QVERIFY(archive.contains("scene.json"));
        QVERIFY(archive.contains("MATERIALS/SKY.JSON"));
        QVERIFY(archive.read("scene.json").startsWith('{'));
        QVERIFY(archive.read("nothing.json", &error).isEmpty());
        QVERIFY(!error.isEmpty());
    }

    void hostilePackagesAreRefused()
    {
        const auto tryPackage = [&](const QByteArray &data, const QString &expected) {
            QFile f(m_dir.filePath("bad.pkg"));
            QVERIFY(f.open(QIODevice::WriteOnly));
            f.write(data);
            f.close();
            PkgArchive archive;
            QString error;
            QVERIFY2(!archive.open(m_dir.filePath("bad.pkg"), &error), qPrintable(expected));
            QVERIFY2(error.contains(expected, Qt::CaseInsensitive), qPrintable(error));
        };
        tryPackage("PKGV", "package");
        tryPackage(QByteArray(64, 'x'), "PKGV");
        tryPackage(makePkg({qMakePair(QString("../../evil"), QByteArray("x"))}), "unsafe");
        tryPackage(makePkg({qMakePair(QString("/etc/passwd"), QByteArray("x"))}), "unsafe");
        tryPackage(makePkg({qMakePair(QString("a\\..\\..\\b"), QByteArray("x"))}), "unsafe");
        QByteArray truncated = makePkg(sampleScene());
        tryPackage(truncated.left(truncated.size() - 40), "truncated");
        QByteArray count;
        putString(count, "PKGV0001");
        put32(count, 0x7fffffff);
        tryPackage(count, "number of files");
        QCOMPARE(safeRelativeName("materials\\sky.tex"), QString("materials/sky.tex"));
        QVERIFY(safeRelativeName("c:/x").isEmpty());
    }

    void importsAPackageAndFolder()
    {
        QDir(m_dir.filePath("steam/12345")).mkpath(".");
        QFile pkg(m_dir.filePath("steam/12345/scene.pkg"));
        QVERIFY(pkg.open(QIODevice::WriteOnly));
        pkg.write(makePkg(sampleScene()));
        pkg.close();
        QFile project(m_dir.filePath("steam/12345/project.json"));
        QVERIFY(project.open(QIODevice::WriteOnly));
        project.write(json({{"title", "Night Lights"}, {"type", "Scene"}, {"file", "scene.json"}, {"description", "test"},
                            {"general", QJsonObject{{"properties", QJsonObject{{"glowAlpha", QJsonObject{{"type", "slider"}, {"text", "Glow"},
                                {"min", 0}, {"max", 1}, {"value", 0.5}, {"order", 1}}}}}}}}));
        project.close();

        QString error;
        const QString id = woss::importWallpaper(m_dir.filePath("steam/12345"), &error);
        QVERIFY2(!id.isEmpty(), qPrintable(error));
        const auto wallpaper = woss::findWallpaper(id);
        QVERIFY(wallpaper);
        QVERIFY(wallpaper->supported);
        QCOMPARE(wallpaper->type, QString("scene"));
        QCOMPARE(wallpaper->title, QString("Night Lights"));
        QVERIFY(!wallpaper->preview.isEmpty()); // drawn from the layers
        QVERIFY(QImage(wallpaper->preview).width() == 480);
        // the property of the original project is kept and offered
        bool found = false;
        for (const QJsonValue &p : wallpaper->properties)
            found |= p.toObject().value("key").toString() == "glowAlpha";
        QVERIFY(found);
        // honest report: the unknown effect, the 3D model and the ignored operator are listed
        const QString all = wallpaper->compat.join('|');
        QVERIFY2(all.contains("madeupshader"), qPrintable(all));
        QVERIFY2(all.contains("3D"), qPrintable(all));
        QVERIFY2(all.contains("turbulence"), qPrintable(all));
        QVERIFY2(!wallpaper->audio, "scenes are not audio reactive");

        const QString scenePath = wallpaper->dir + "/scene.woss.json";
        QFile converted(scenePath);
        QVERIFY(converted.open(QIODevice::ReadOnly));
        const QJsonObject scene = QJsonDocument::fromJson(converted.readAll()).object();
        const QJsonArray layers = scene.value("layers").toArray();
        QCOMPARE(layers.size(), 3); // sky, glow, sparks; hidden and the model are left out
        QCOMPARE(layers[0].toObject().value("effects").toArray().size(), 1);
        QCOMPARE(layers[1].toObject().value("blend").toString(), QString("additive"));
        QCOMPARE(layers[1].toObject().value("bindings").toObject().value("alpha").toString(), QString("glowAlpha"));
        // the glow is a child of the sky layer, which sits at 960 540: its world position follows
        const QJsonArray m = layers[1].toObject().value("matrix").toArray();
        QCOMPARE(m[4].toDouble(), 1360.0);
        QCOMPARE(m[5].toDouble(), 840.0);
        // nothing of the original names is used for files
        for (const QString &name : QDir(wallpaper->dir + "/tex").entryList(QDir::Files))
            QVERIFY(name.startsWith('t'));

        // importing the package alone works too, with the metadata of its folder
        const QString second = woss::importWallpaper(m_dir.filePath("steam/12345/scene.pkg"), &error);
        QVERIFY2(!second.isEmpty(), qPrintable(error));
        QVERIFY(second != id);
    }

    void mutatedInputsNeverCrash()
    {
        // Flips bytes of valid packages and textures many times: whatever happens, it must end quickly
        // with either an image/result or an error message, never with a crash or an endless loop.
        const QByteArray tex = makeTex(4, 8, 8, QByteArray(64, 'x'));
        const QByteArray pkg = makePkg(sampleScene());
        quint32 state = 12345;
        const auto next = [&] { state = state * 1664525u + 1013904223u; return state >> 8; };
        int refused = 0;
        for (int round = 0; round < 3000; ++round) {
            QByteArray t = tex;
            for (int k = 0; k < 1 + int(next() % 4); ++k)
                t[int(next() % t.size())] = char(next());
            QString error;
            const QImage image = decodeTex(t, &error);
            if (image.isNull()) {
                QVERIFY(!error.isEmpty());
                ++refused;
            }
            QByteArray p = pkg;
            for (int k = 0; k < 1 + int(next() % 6); ++k)
                p[int(next() % p.size())] = char(next());
            if (round % 10 == 0) {
                QFile f(m_dir.filePath("fuzz.pkg"));
                QVERIFY(f.open(QIODevice::WriteOnly));
                f.write(p);
                f.close();
                PkgArchive archive;
                if (archive.open(m_dir.filePath("fuzz.pkg"), &error)) {
                    PackageSource source(archive);
                    QTemporaryDir out;
                    convertScene(source, "scene.json", out.path(), nullptr, &error);
                }
            }
        }
        QVERIFY(refused > 0);
    }

    void unusableScenesGiveReadableErrors()
    {
        const auto attempt = [&](const QByteArray &package, const QString &expected) {
            QFile f(m_dir.filePath("only3d.pkg"));
            QVERIFY(f.open(QIODevice::WriteOnly));
            f.write(package);
            f.close();
            QString error;
            QVERIFY(woss::importWallpaper(m_dir.filePath("only3d.pkg"), &error).isEmpty());
            QVERIFY2(error.contains(expected, Qt::CaseInsensitive), qPrintable(error));
        };
        attempt(makePkg({qMakePair(QString("scene.json"), json({{"objects", QJsonArray{QJsonObject{{"id", 1}, {"model", "m.mdl"}}}}}))}), "3D");
        attempt(makePkg({qMakePair(QString("scene.json"), QByteArray("not json"))}), "damaged");
        attempt(makePkg({qMakePair(QString("other.json"), QByteArray("{}"))}), "scene description");
        attempt(makePkg({qMakePair(QString("scene.json"), json({{"objects", QJsonArray{}}}))}), "nothing");
        // a texture which is missing leaves a note instead of a crash
        QJsonObject object{{"id", 1}, {"image", "models/a.json"}};
        attempt(makePkg({qMakePair(QString("scene.json"), json({{"objects", QJsonArray{object}}})),
                         qMakePair(QString("models/a.json"), json({{"material", "materials/a.json"}})),
                         qMakePair(QString("materials/a.json"), json({{"passes", QJsonArray{QJsonObject{{"textures", QJsonArray{"gone"}}}}}}))}),
                "Texture not found");
    }
};

QTEST_MAIN(TestScene)
#include "test_scene.moc"
