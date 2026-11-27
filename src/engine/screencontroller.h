#pragma once

#include <QObject>
#include <QQmlParserStatus>
#include <QTimer>
#include <QVariantMap>
#include <qqmlintegration.h>

/// Everything one screen needs to know: which wallpaper, with which values,
/// and how much work is currently allowed.
class ScreenController : public QObject, public QQmlParserStatus
{
    Q_OBJECT
    Q_INTERFACES(QQmlParserStatus)
    QML_ELEMENT

    Q_PROPERTY(QString screenName MEMBER m_screenName NOTIFY inputChanged)
    /// Shows this wallpaper instead of the configured one and ignores pause rules.
    Q_PROPERTY(QString previewId MEMBER m_previewId NOTIFY inputChanged)
    Q_PROPERTY(bool windowFocused MEMBER m_focused NOTIFY inputChanged)
    Q_PROPERTY(bool windowMaximized MEMBER m_maximized NOTIFY inputChanged)
    Q_PROPERTY(bool windowFullscreen MEMBER m_fullscreen NOTIFY inputChanged)

    Q_PROPERTY(QVariantMap wallpaper READ wallpaper NOTIFY wallpaperChanged)
    Q_PROPERTY(QVariantMap values READ values NOTIFY valuesChanged)
    Q_PROPERTY(bool paused READ paused NOTIFY stateChanged)
    Q_PROPERTY(bool unloaded READ unloaded NOTIFY stateChanged)
    Q_PROPERTY(int fps READ fps NOTIFY stateChanged)
    Q_PROPERTY(double renderScale READ renderScale NOTIFY stateChanged)
    Q_PROPERTY(bool muted READ muted NOTIFY stateChanged)
    Q_PROPERTY(double volume READ volume NOTIFY stateChanged)
    Q_PROPERTY(bool audioReactive READ audioReactive NOTIFY stateChanged)
    Q_PROPERTY(bool mouseEnabled READ mouseEnabled NOTIFY stateChanged)
    Q_PROPERTY(bool transition READ transition NOTIFY stateChanged)

public:
    explicit ScreenController(QObject *parent = nullptr);

    void classBegin() override {}
    void componentComplete() override;

    QVariantMap wallpaper() const { return m_wallpaper; }
    QVariantMap values() const { return m_values; }
    bool paused() const { return m_state.paused; }
    bool unloaded() const { return m_state.unloaded; }
    int fps() const { return m_state.fps; }
    double renderScale() const { return m_state.renderScale; }
    bool muted() const { return m_state.muted; }
    double volume() const { return m_state.volume; }
    bool audioReactive() const { return m_state.audioReactive; }
    bool mouseEnabled() const { return m_state.mouse; }
    bool transition() const { return m_state.transition; }

signals:
    void inputChanged();
    void wallpaperChanged();
    void valuesChanged();
    void stateChanged();

private:
    struct State {
        bool paused = false;
        bool unloaded = false;
        int fps = 30;
        double renderScale = 1.0;
        bool muted = true;
        double volume = 0.5;
        bool audioReactive = true;
        bool mouse = true;
        bool transition = true;
        bool operator==(const State &) const = default;
    };

    void update();

    QString m_screenName;
    QString m_previewId;
    bool m_focused = false;
    bool m_maximized = false;
    bool m_fullscreen = false;
    bool m_complete = false;

    QString m_id;
    QVariantMap m_wallpaper;
    QVariantMap m_values;
    State m_state;
    QTimer m_playlistTimer;
};
