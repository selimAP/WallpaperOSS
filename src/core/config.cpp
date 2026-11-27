#include "config.h"

#include <QCoreApplication>
#include <QDir>
#include <QFile>
#include <QJsonArray>
#include <QJsonDocument>
#include <QSaveFile>
#include <QStandardPaths>

namespace woss {

static QString envOr(const char *name, const QString &fallback)
{
    const QString value = qEnvironmentVariable(name);
    return value.isEmpty() ? fallback : value;
}

QString configDir()
{
    return envOr("WALLPAPEROSS_CONFIG_DIR",
                 QStandardPaths::writableLocation(QStandardPaths::GenericConfigLocation)
                     + QStringLiteral("/wallpapeross"));
}

QString configFile()
{
    return configDir() + QStringLiteral("/config.json");
}

QString userDataDir()
{
    return envOr("WALLPAPEROSS_DATA_DIR",
                 QStandardPaths::writableLocation(QStandardPaths::GenericDataLocation)
                     + QStringLiteral("/wallpapeross"));
}

QString userWallpaperDir()
{
    return userDataDir() + QStringLiteral("/wallpapers");
}

QStringList wallpaperDirs()
{
    QStringList dirs{userWallpaperDir()};

    const QString extra = qEnvironmentVariable("WALLPAPEROSS_WALLPAPERS");
    if (!extra.isEmpty())
        dirs << extra.split(QDir::listSeparator(), Qt::SkipEmptyParts);

    // Works for the build tree (build/bin -> build/share) and for installs (/usr/bin -> /usr/share).
    if (QCoreApplication::instance())
        dirs << QDir::cleanPath(QCoreApplication::applicationDirPath()
                                + QStringLiteral("/../share/wallpapeross/wallpapers"));
    dirs << QStringLiteral(WOSS_DATADIR "/wallpapers");

    // Wallpaper Engine workshop content (Steam app id 431960): native, ~/.steam and Flatpak.
    const QString workshop = QStringLiteral("/steamapps/workshop/content/431960");
    const QString home = QDir::homePath();
    dirs << home + QStringLiteral("/.local/share/Steam") + workshop
         << home + QStringLiteral("/.steam/steam") + workshop
         << home + QStringLiteral("/.var/app/com.valvesoftware.Steam/.local/share/Steam") + workshop;

    dirs.removeDuplicates();
    return dirs;
}

QJsonObject defaultConfig()
{
    return QJsonObject{
        {"version", 1},
        {"paused", false},
        {"performance", QJsonObject{
             {"fps", 30},
             {"renderScale", 0.75},
             {"onFocused", "keep"},
             {"onMaximized", "pause"},
             {"onFullscreen", "pause"},
             {"onBattery", "reduce"},
             {"batteryFps", 15},
             {"batteryScale", 0.5},
         }},
        {"audio", QJsonObject{{"muted", true}, {"volume", 0.5}, {"reactive", true}}},
        {"general", QJsonObject{{"mouse", true}, {"transition", true}}},
        {"screens", QJsonObject{{"*", "aurora"}}},
        {"properties", QJsonObject{}},
        {"playlist", QJsonObject{
             {"enabled", false},
             {"intervalMinutes", 15},
             {"shuffle", false},
             {"offset", 0},
             {"items", QJsonArray{}},
         }},
    };
}

static QJsonObject merged(QJsonObject base, const QJsonObject &over)
{
    for (auto it = over.begin(); it != over.end(); ++it) {
        const QJsonValue current = base.value(it.key());
        if (current.isObject() && it.value().isObject())
            base.insert(it.key(), merged(current.toObject(), it.value().toObject()));
        else if (current.isUndefined() || current.type() == it.value().type())
            base.insert(it.key(), it.value());
        // A value of the wrong type is ignored and the default stays.
    }
    return base;
}

QJsonObject loadConfig()
{
    QFile file(configFile());
    if (!file.open(QIODevice::ReadOnly))
        return defaultConfig();

    QJsonParseError error;
    const QJsonDocument document = QJsonDocument::fromJson(file.readAll(), &error);
    if (error.error != QJsonParseError::NoError || !document.isObject()) {
        qWarning("WallpaperOSS: %s is invalid (%s), using defaults",
                 qPrintable(file.fileName()), qPrintable(error.errorString()));
        return defaultConfig();
    }
    return merged(defaultConfig(), document.object());
}

bool saveConfig(const QJsonObject &config)
{
    if (!QDir().mkpath(configDir()))
        return false;
    QSaveFile file(configFile());
    if (!file.open(QIODevice::WriteOnly))
        return false;
    file.write(QJsonDocument(config).toJson(QJsonDocument::Indented));
    return file.commit();
}

static void setPathAt(QJsonObject &object, const QStringList &path, int index, const QJsonValue &value)
{
    const QString &key = path.at(index);
    if (index == path.size() - 1) {
        if (value.isUndefined())
            object.remove(key);
        else
            object.insert(key, value);
        return;
    }
    QJsonObject child = object.value(key).toObject();
    setPathAt(child, path, index + 1, value);
    object.insert(key, child);
}

void setPath(QJsonObject &object, const QStringList &path, const QJsonValue &value)
{
    if (!path.isEmpty())
        setPathAt(object, path, 0, value);
}

} // namespace woss
