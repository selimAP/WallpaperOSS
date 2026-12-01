#include "config.h"
#include "fft.h"
#include "library.h"
#include "policy.h"

#include <QFile>
#include <QImage>
#include <QJsonArray>
#include <QJsonDocument>
#include <QSet>
#include <QTemporaryDir>
#include <QTest>

class TestCore : public QObject
{
    Q_OBJECT

    QTemporaryDir m_dir;

    void write(const QString &path, const QByteArray &data)
    {
        QFile file(m_dir.filePath(path));
        QVERIFY(file.open(QIODevice::WriteOnly));
        file.write(data);
    }

private slots:
    void initTestCase()
    {
        qputenv("WALLPAPEROSS_CONFIG_DIR", m_dir.filePath("config").toUtf8());
        qputenv("WALLPAPEROSS_DATA_DIR", m_dir.filePath("data").toUtf8());
    }

    void configKeepsDefaultsAndUserValues()
    {
        QJsonObject config = woss::loadConfig();
        QCOMPARE(config["performance"].toObject()["fps"].toInt(), 30);
        woss::setPath(config, {"performance", "fps"}, 60);
        woss::setPath(config, {"properties", "my.wallpaper", "color1"}, "#112233");
        QVERIFY(woss::saveConfig(config));
        const QJsonObject loaded = woss::loadConfig();
        QCOMPARE(loaded["performance"].toObject()["fps"].toInt(), 60);
        QCOMPARE(loaded["performance"].toObject()["onFullscreen"].toString(), QString("pause"));
        QVERIFY(loaded["properties"].toObject().contains("my.wallpaper"));
        woss::setPath(config, {"properties", "my.wallpaper"}, QJsonValue(QJsonValue::Undefined));
        QVERIFY(config["properties"].toObject().isEmpty());
    }

    void brokenOrWrongTypedConfigFallsBack()
    {
        QDir().mkpath(woss::configDir());
        write("config/config.json", "{ nonsense");
        QCOMPARE(woss::loadConfig(), woss::defaultConfig());
        write("config/config.json", R"({"performance": 5})");
        QCOMPARE(woss::loadConfig(), woss::defaultConfig());
    }

    void policy()
    {
        const QJsonObject performance = woss::defaultConfig()["performance"].toObject();
        woss::PolicyInput input;
        QVERIFY(!woss::evaluatePolicy(performance, input).paused);
        input.fullscreen = true;
        QVERIFY(woss::evaluatePolicy(performance, input).paused);
        input = {};
        input.onBattery = true;
        const auto battery = woss::evaluatePolicy(performance, input);
        QVERIFY(!battery.paused);
        QCOMPARE(battery.fps, 15);
        QCOMPARE(battery.renderScale, 0.5);
        QJsonObject unload = performance;
        unload["onMaximized"] = "unload";
        input = {};
        input.maximized = true;
        QVERIFY(woss::evaluatePolicy(unload, input).unloaded);
    }

    void playlist()
    {
        QJsonObject list{{"enabled", true}, {"intervalMinutes", 1}, {"items", QJsonArray{"a", "b", "c"}}};
        qint64 wait = 0;
        QCOMPARE(woss::playlistPick(list, 0, &wait), QString("a"));
        QCOMPARE(wait, 60000);
        QCOMPARE(woss::playlistPick(list, 61000), QString("b"));
        list["offset"] = 1;
        QCOMPARE(woss::playlistPick(list, 61000), QString("c"));
        list["offset"] = 0;
        list["shuffle"] = true;
        QSet<QString> round;
        for (int i = 0; i < 3; ++i)
            round.insert(woss::playlistPick(list, i * 60000));
        QCOMPARE(round.size(), 3); // every item once per round
        list["enabled"] = false;
        QVERIFY(woss::playlistPick(list, 0).isEmpty());
    }

    void colors()
    {
        QCOMPARE(woss::normalizeColor("1 0 0.5"), QString("#ff0080"));
        QCOMPARE(woss::normalizeColor("#ABCDEF"), QString("#abcdef"));
        QCOMPARE(woss::normalizeColor("garbage"), QString("#ffffff"));
    }

    void fftFindsASine()
    {
        std::array<std::complex<float>, 256> data;
        for (int i = 0; i < 256; ++i)
            data[i] = std::sin(2.0f * std::numbers::pi_v<float> * 12 * i / 256);
        woss::fft(data);
        int peak = 0;
        for (int i = 1; i < 128; ++i)
            if (std::abs(data[i]) > std::abs(data[peak]))
                peak = i;
        QCOMPARE(peak, 12);
    }

    void importAndRemoveImage()
    {
        QImage image(16, 16, QImage::Format_RGB32);
        image.fill(Qt::red);
        QVERIFY(image.save(m_dir.filePath("My Picture.png")));
        QString error;
        const QString id = woss::importWallpaper(m_dir.filePath("My Picture.png"), &error);
        QVERIFY2(!id.isEmpty(), qPrintable(error));
        QCOMPARE(id, QString("my-picture"));
        const auto wallpaper = woss::findWallpaper(id);
        QVERIFY(wallpaper && wallpaper->supported && wallpaper->removable);
        QCOMPARE(wallpaper->values({{"_fit", "contain"}})["_fit"].toString(), QString("contain"));
        QCOMPARE(woss::importWallpaper(m_dir.filePath("My Picture.png"), &error), QString("my-picture-2"));
        QVERIFY(woss::removeWallpaper(id, &error));
        QVERIFY(!woss::findWallpaper(id));
    }

    void projectCannotEscapeItsFolder()
    {
        write("secret.mp4", "x");
        QDir().mkpath(m_dir.filePath("evil"));
        write("evil/project.json", R"({"type":"video","file":"../secret.mp4"})");
        const auto wallpaper = woss::loadWallpaper(m_dir.filePath("evil"));
        QVERIFY(wallpaper);
        QVERIFY(wallpaper->file.isEmpty());
        QVERIFY(!wallpaper->supported);
        QVERIFY(!woss::findWallpaper("../evil"));
    }

    void wallpaperEngineProject()
    {
        QDir().mkpath(m_dir.filePath("12345"));
        write("12345/a.mp4", "x");
        write("12345/project.json", R"({"type":"Video","file":"a.mp4","title":"WE","general":{"properties":{
              "schemecolor":{"type":"color","value":"0 1 0","text":"ui_color","order":1}}}})");
        const auto wallpaper = woss::loadWallpaper(m_dir.filePath("12345"));
        QVERIFY(wallpaper && wallpaper->supported);
        QCOMPARE(wallpaper->values({})["schemecolor"].toString(), QString("#00ff00"));
    }

    void mouseInteractionSwitch()
    {
        for (const char *name : {"reacts", "ignores"}) {
            QDir().mkpath(m_dir.filePath(name));
            write(QString(name) + "/shader.frag.qsb", "x");
        }
        write("reacts/project.json", R"({"type":"shader","file":"shader.frag"})");
        write("ignores/project.json", R"({"type":"shader","file":"shader.frag","interactive":false})");
        const auto reacts = woss::loadWallpaper(m_dir.filePath("reacts"));
        const auto ignores = woss::loadWallpaper(m_dir.filePath("ignores"));
        QVERIFY(reacts && ignores);
        QCOMPARE(reacts->values({})["_pointer"].toBool(), true);
        QCOMPARE(reacts->values({{"_pointer", false}})["_pointer"].toBool(), false);
        QVERIFY(!ignores->values({}).contains("_pointer"));
    }

    void importShader()
    {
        write("good.frag", "void mainImage(out vec4 c, in vec2 p) { c = vec4(p / iResolution.xy, sin(iTime), 1.0); }");
        write("bad.frag", "void mainImage(out vec4 c, in vec2 p) { c = nope; }");
        QString error;
        const QString id = woss::importWallpaper(m_dir.filePath("good.frag"), &error);
        QVERIFY2(!id.isEmpty(), qPrintable(error));
        QVERIFY(woss::findWallpaper(id)->supported);
        QVERIFY(woss::importWallpaper(m_dir.filePath("bad.frag"), &error).isEmpty());
        QVERIFY(!error.isEmpty());
        QVERIFY(!woss::findWallpaper("bad"));
    }
};

QTEST_GUILESS_MAIN(TestCore)
#include "test_core.moc"
