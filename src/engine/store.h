#pragma once

#include <QFileSystemWatcher>
#include <QJsonObject>
#include <QObject>
#include <QTimer>
#include <QUrl>
#include <QVariant>
#include <qqmlintegration.h>

class QJSEngine;
class QQmlEngine;

/// Shared state: configuration, wallpaper library and system status.
/// The config file is the only channel between the settings app and the renderers.
class Store : public QObject
{
    Q_OBJECT
    QML_ELEMENT
    QML_SINGLETON
    Q_PROPERTY(QVariantMap config READ config NOTIFY configChanged)
    Q_PROPERTY(QVariantList wallpapers READ wallpapers NOTIFY wallpapersChanged)
    Q_PROPERTY(bool onBattery READ onBattery NOTIFY onBatteryChanged)
    Q_PROPERTY(bool locked READ locked NOTIFY lockedChanged)
    Q_PROPERTY(QString desktop READ desktop CONSTANT)

public:
    static Store *instance();
    static Store *create(QQmlEngine *, QJSEngine *);

    QVariantMap config() const { return m_config.toVariantMap(); }
    const QJsonObject &json() const { return m_config; }
    QVariantList wallpapers();
    bool onBattery() const { return m_onBattery; }
    bool locked() const { return m_locked; }
    QString desktop() const;

    Q_INVOKABLE void setValue(const QStringList &path, const QVariant &value);
    Q_INVOKABLE void resetValue(const QStringList &path);
    Q_INVOKABLE void apply(const QString &id, const QString &screen);
    Q_INVOKABLE QVariantMap wallpaper(const QString &id) const;
    /// Returns {id, error}.
    Q_INVOKABLE QVariantMap importFile(const QUrl &url);
    Q_INVOKABLE QString remove(const QString &id);
    Q_INVOKABLE void refresh();
    /// Selects the WallpaperOSS plugin on all Plasma desktops. Returns an error message or "".
    Q_INVOKABLE QString activateOnPlasma();
    Q_INVOKABLE bool autostartEnabled() const;
    Q_INVOKABLE QString setAutostart(bool enabled);
    Q_INVOKABLE void openApp();

signals:
    void configChanged();
    void wallpapersChanged();
    void onBatteryChanged();
    void lockedChanged();

private slots:
    void setLocked(bool locked);

private:
    explicit Store(QObject *parent = nullptr);
    void reload();
    void watch();
    void write(const QJsonObject &config);
    void pollPower();

    QJsonObject m_config;
    QVariantList m_wallpapers;
    bool m_scanned = false;
    bool m_onBattery = false;
    bool m_locked = false;
    QFileSystemWatcher m_watcher;
    QTimer m_reloadTimer;
    QTimer m_powerTimer;
};
