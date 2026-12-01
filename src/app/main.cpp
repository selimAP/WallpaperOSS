#include "config.h"
#include "library.h"
#include "plasma.h"
#include "policy.h"
#include "qmlpath.h"

#include <QDateTime>
#include <QGuiApplication>
#include <QIcon>
#include <QJsonArray>
#include <QJsonObject>
#include <QQmlApplicationEngine>
#include <QQuickStyle>
#include <QTextStream>

namespace {

const char *usage = R"(WallpaperOSS - animated wallpapers

  wallpapeross                            Open the settings window
  wallpapeross list                       List installed wallpapers
  wallpapeross set <id> [--screen NAME]   Set a wallpaper
  wallpapeross current                    Show the current selection
  wallpapeross pause | resume | toggle    Control playback
  wallpapeross next                       Next playlist wallpaper
  wallpapeross import <path>              Import a video, image, shader or folder
  wallpapeross inspect <scene.pkg|folder> Show what of a Wallpaper Engine scene is supported
  wallpapeross remove <id>                Delete an imported wallpaper
  wallpapeross activate                   Enable the plugin on all Plasma desktops
)";

QTextStream &out()
{
    static QTextStream stream(stdout);
    return stream;
}

int fail(const QString &message)
{
    QTextStream(stderr) << message << '\n';
    return 1;
}

int save(const QJsonObject &config)
{
    return woss::saveConfig(config) ? 0 : fail("Could not save the configuration.");
}

/// Tells running renderers and the app to rescan the library.
int bumpLibrary()
{
    QJsonObject config = woss::loadConfig();
    config.insert("libraryRevision", config.value("libraryRevision").toInt() + 1);
    return save(config);
}

int runCommand(const QStringList &arguments)
{
    const QString command = arguments.value(1);
    const QString argument = arguments.value(2);

    if (command == "help" || command == "--help" || command == "-h") {
        out() << QString::fromUtf8(usage);
        return 0;
    }
    if (command == "--version") {
        out() << "WallpaperOSS " WOSS_VERSION "\n";
        return 0;
    }
    if (command == "list") {
        for (const woss::Wallpaper &w : woss::scanLibrary())
            out() << w.id.leftJustified(24) << ' ' << w.type.leftJustified(7) << ' ' << w.title
                  << (w.supported ? "" : "  (unsupported)") << '\n';
        return 0;
    }
    if (command == "set") {
        const auto wallpaper = woss::findWallpaper(argument);
        if (!wallpaper)
            return fail("Unknown wallpaper: " + argument);
        if (!wallpaper->supported)
            return fail("This wallpaper type is not supported yet.");
        const int index = arguments.indexOf("--screen");
        const QString screen = index > 0 ? arguments.value(index + 1) : QString();
        QJsonObject config = woss::loadConfig();
        if (screen.isEmpty())
            config.insert("screens", QJsonObject{{"*", argument}});
        else
            woss::setPath(config, {"screens", screen}, argument);
        woss::setPath(config, {"playlist", "enabled"}, false);
        return save(config);
    }
    if (command == "current") {
        const QJsonObject config = woss::loadConfig();
        const QString playing = woss::playlistPick(config.value("playlist").toObject(),
                                                   QDateTime::currentMSecsSinceEpoch());
        if (!playing.isEmpty()) {
            out() << "Playlist: " << playing << '\n';
        } else {
            const QJsonObject screens = config.value("screens").toObject();
            for (auto it = screens.begin(); it != screens.end(); ++it)
                out() << it.key() << ": " << it.value().toString() << '\n';
        }
        if (config.value("paused").toBool())
            out() << "(paused)\n";
        return 0;
    }
    if (command == "pause" || command == "resume" || command == "toggle") {
        QJsonObject config = woss::loadConfig();
        config.insert("paused", command == "toggle" ? !config.value("paused").toBool() : command == "pause");
        return save(config);
    }
    if (command == "next") {
        QJsonObject config = woss::loadConfig();
        const QJsonObject playlist = config.value("playlist").toObject();
        if (!playlist.value("enabled").toBool())
            return fail("The playlist is not enabled.");
        woss::setPath(config, {"playlist", "offset"}, playlist.value("offset").toInteger() + 1);
        return save(config);
    }
    if (command == "import") {
        if (argument.isEmpty())
            return fail("Missing path.");
        QString error;
        const QString id = woss::importWallpaper(argument, &error);
        if (id.isEmpty())
            return fail(error);
        out() << id << '\n';
        return bumpLibrary();
    }
    if (command == "inspect") {
        if (argument.isEmpty())
            return fail("Missing path.");
        QString error;
        const QStringList lines = woss::inspectScene(argument, &error);
        if (lines.isEmpty())
            return fail(error);
        for (const QString &line : lines)
            out() << line << '\n';
        return 0;
    }
    if (command == "remove") {
        QString error;
        if (!woss::removeWallpaper(argument, &error))
            return fail(error.isEmpty() ? QStringLiteral("Deleting failed.") : error);
        return bumpLibrary();
    }
    if (command == "activate") {
        const QString error = woss::activateOnPlasma();
        return error.isEmpty() ? 0 : fail(error);
    }
    return fail("Unknown command: " + command + "\n\n" + QString::fromUtf8(usage));
}

} // namespace

int main(int argc, char *argv[])
{
    QCoreApplication::setApplicationName("wallpapeross");
    QCoreApplication::setApplicationVersion(WOSS_VERSION);

    if (argc > 1) {
        QCoreApplication app(argc, argv);
        return runCommand(app.arguments());
    }

    QQuickStyle::setStyle("Fusion");
    QGuiApplication app(argc, argv);
    QGuiApplication::setApplicationDisplayName("WallpaperOSS");
    QGuiApplication::setDesktopFileName("wallpapeross");
    QGuiApplication::setWindowIcon(QIcon::fromTheme("wallpapeross"));

    QQmlApplicationEngine engine;
    woss::addEngineImportPath(&engine);
    QObject::connect(&engine, &QQmlApplicationEngine::objectCreationFailed, &app,
                     [] { QCoreApplication::exit(1); }, Qt::QueuedConnection);
    engine.load(QUrl("qrc:/app/Main.qml"));
    return app.exec();
}
