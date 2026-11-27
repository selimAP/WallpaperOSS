#include "store.h"

#include "config.h"
#include "library.h"
#include "plasma.h"

#include <QCoreApplication>
#include <QDir>
#include <QFile>
#include <QFileInfo>
#include <QJSEngine>
#include <QJsonArray>
#include <QJsonValue>
#include <QProcess>
#include <QStandardPaths>

#ifdef WOSS_HAVE_DBUS
#include <QDBusConnection>
#include <QDBusMessage>
#endif

Store *Store::instance()
{
    static Store *store = new Store(QCoreApplication::instance());
    return store;
}

Store *Store::create(QQmlEngine *, QJSEngine *)
{
    Store *store = instance();
    QJSEngine::setObjectOwnership(store, QJSEngine::CppOwnership);
    return store;
}

Store::Store(QObject *parent) : QObject(parent)
{
    QDir().mkpath(woss::configDir());
    m_config = woss::loadConfig();

    m_reloadTimer.setSingleShot(true);
    m_reloadTimer.setInterval(80);
    connect(&m_reloadTimer, &QTimer::timeout, this, &Store::reload);
    const auto schedule = [this] { m_reloadTimer.start(); };
    connect(&m_watcher, &QFileSystemWatcher::fileChanged, this, schedule);
    connect(&m_watcher, &QFileSystemWatcher::directoryChanged, this, schedule);
    watch();

    // sysfs does not report changes through inotify, a slow poll is the cheapest option.
    m_powerTimer.setInterval(15000);
    m_powerTimer.setTimerType(Qt::VeryCoarseTimer);
    connect(&m_powerTimer, &QTimer::timeout, this, &Store::pollPower);
    pollPower();
#ifdef Q_OS_LINUX
    m_powerTimer.start();
#endif

#ifdef WOSS_HAVE_DBUS
    QDBusConnection::sessionBus().connect(
        QStringLiteral("org.freedesktop.ScreenSaver"), QStringLiteral("/org/freedesktop/ScreenSaver"),
        QStringLiteral("org.freedesktop.ScreenSaver"), QStringLiteral("ActiveChanged"), this,
        SLOT(setLocked(bool)));
#endif
}

void Store::watch()
{
    // Atomic saves replace the file, which drops the file watch. The directory watch catches that.
    if (!m_watcher.directories().contains(woss::configDir()))
        m_watcher.addPath(woss::configDir());
    if (QFileInfo::exists(woss::configFile()) && !m_watcher.files().contains(woss::configFile()))
        m_watcher.addPath(woss::configFile());
}

void Store::reload()
{
    watch();
    const QJsonObject config = woss::loadConfig();
    if (config == m_config)
        return;
    // A changed revision means wallpapers were imported or removed by another process.
    const bool libraryChanged = config.value("libraryRevision") != m_config.value("libraryRevision");
    m_config = config;
    if (libraryChanged)
        refresh();
    emit configChanged();
}

void Store::write(const QJsonObject &config)
{
    if (config == m_config)
        return;
    if (!woss::saveConfig(config)) {
        qWarning("WallpaperOSS: could not write %s", qPrintable(woss::configFile()));
        return;
    }
    m_config = config;
    watch();
    emit configChanged();
}

void Store::setValue(const QStringList &path, const QVariant &value)
{
    // Merge into the newest state on disk so concurrent CLI changes are not lost.
    QJsonObject config = woss::loadConfig();
    woss::setPath(config, path, QJsonValue::fromVariant(value));
    write(config);
}

void Store::resetValue(const QStringList &path)
{
    QJsonObject config = woss::loadConfig();
    woss::setPath(config, path, QJsonValue(QJsonValue::Undefined));
    write(config);
}

void Store::apply(const QString &id, const QString &screen)
{
    QJsonObject config = woss::loadConfig();
    QJsonObject screens = config.value("screens").toObject();
    if (screen.isEmpty() || screen == QLatin1String("*"))
        screens = QJsonObject{{"*", id}};
    else
        screens.insert(screen, id);
    config.insert("screens", screens);
    // Choosing a wallpaper by hand ends the playlist.
    woss::setPath(config, {"playlist", "enabled"}, false);
    write(config);
}

QVariantList Store::wallpapers()
{
    if (!m_scanned) {
        m_scanned = true;
        for (const woss::Wallpaper &wallpaper : woss::scanLibrary())
            m_wallpapers.append(wallpaper.toVariant());
    }
    return m_wallpapers;
}

QVariantMap Store::wallpaper(const QString &id) const
{
    const auto found = woss::findWallpaper(id);
    return found ? found->toVariant() : QVariantMap();
}

void Store::refresh()
{
    m_scanned = false;
    m_wallpapers.clear();
    emit wallpapersChanged();
}

QVariantMap Store::importFile(const QUrl &url)
{
    QString error;
    const QString id = woss::importWallpaper(url.isLocalFile() ? url.toLocalFile() : url.toString(), &error);
    if (!id.isEmpty()) {
        refresh();
        setValue({"libraryRevision"}, m_config.value("libraryRevision").toInt() + 1);
    }
    return {{"id", id}, {"error", error}};
}

QString Store::remove(const QString &id)
{
    QString error;
    if (!woss::removeWallpaper(id, &error))
        return error.isEmpty() ? tr("Deleting failed.") : error;
    refresh();

    QJsonObject config = woss::loadConfig();
    QJsonArray items;
    for (const QJsonValue &item : config.value("playlist").toObject().value("items").toArray())
        if (item.toString() != id)
            items.append(item);
    woss::setPath(config, {"playlist", "items"}, items);
    woss::setPath(config, {"properties", id}, QJsonValue(QJsonValue::Undefined));
    QJsonObject screens = config.value("screens").toObject();
    const QString fallback = woss::defaultConfig().value("screens").toObject().value("*").toString();
    for (const QString &screen : screens.keys())
        if (screens.value(screen).toString() == id)
            screens.insert(screen, fallback);
    config.insert("screens", screens);
    config.insert("libraryRevision", config.value("libraryRevision").toInt() + 1);
    write(config);
    return {};
}

void Store::pollPower()
{
    bool hasMains = false;
    bool mainsOnline = false;
    bool discharging = false;
    const QDir supplies(QStringLiteral("/sys/class/power_supply"));
    for (const QString &name : supplies.entryList(QDir::Dirs | QDir::NoDotAndDotDot)) {
        const auto read = [&](const char *attribute) {
            QFile file(supplies.filePath(name) + '/' + QLatin1String(attribute));
            return file.open(QIODevice::ReadOnly) ? file.readAll().trimmed() : QByteArray();
        };
        // Mice and headsets report their own batteries with scope "Device".
        if (read("scope") == "Device")
            continue;
        const QByteArray type = read("type");
        if (type == "Mains" || type.startsWith("USB")) {
            hasMains = true;
            mainsOnline |= read("online") == "1";
        } else if (type == "Battery") {
            discharging |= read("status") == "Discharging";
        }
    }
    const bool onBattery = discharging && !(hasMains && mainsOnline);
    if (onBattery != m_onBattery) {
        m_onBattery = onBattery;
        emit onBatteryChanged();
    }
}

void Store::setLocked(bool locked)
{
    if (locked == m_locked)
        return;
    m_locked = locked;
    emit lockedChanged();
}

QString Store::desktop() const
{
    return qEnvironmentVariable("XDG_CURRENT_DESKTOP");
}

QString Store::activateOnPlasma()
{
    return woss::activateOnPlasma();
}

static QString autostartFile()
{
    return QStandardPaths::writableLocation(QStandardPaths::GenericConfigLocation)
        + QStringLiteral("/autostart/wallpapeross-daemon.desktop");
}

bool Store::autostartEnabled() const
{
    return QFileInfo::exists(autostartFile());
}

QString Store::setAutostart(bool enabled)
{
    const QString path = autostartFile();
    if (!enabled)
        return (!QFileInfo::exists(path) || QFile::remove(path)) ? QString() : tr("Could not remove the autostart entry.");

    QDir().mkpath(QFileInfo(path).absolutePath());
    QFile file(path);
    if (!file.open(QIODevice::WriteOnly))
        return tr("Could not create the autostart entry.");
    file.write("[Desktop Entry]\n"
               "Type=Application\n"
               "Name=WallpaperOSS Daemon\n"
               "Exec=wallpapeross-daemon\n"
               "NotShowIn=KDE;GNOME;\n"
               "X-KDE-autostart-phase=1\n");
    return {};
}

void Store::openApp()
{
    QString program = QStandardPaths::findExecutable(QStringLiteral("wallpapeross"));
    if (program.isEmpty())
        program = QStringLiteral("wallpapeross");
    QProcess::startDetached(program, {});
}
