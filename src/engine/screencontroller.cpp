#include "screencontroller.h"

#include "library.h"
#include "policy.h"
#include "store.h"

#include <QDateTime>
#include <QJsonObject>

#include <algorithm>

ScreenController::ScreenController(QObject *parent) : QObject(parent)
{
    m_playlistTimer.setSingleShot(true);
    m_playlistTimer.setTimerType(Qt::VeryCoarseTimer);
    connect(&m_playlistTimer, &QTimer::timeout, this, &ScreenController::update);
}

void ScreenController::componentComplete()
{
    Store *store = Store::instance();
    connect(store, &Store::configChanged, this, &ScreenController::update);
    connect(store, &Store::onBatteryChanged, this, &ScreenController::update);
    connect(store, &Store::lockedChanged, this, &ScreenController::update);
    connect(store, &Store::wallpapersChanged, this, [this] {
        m_id.clear(); // files may have changed, look the wallpaper up again
        update();
    });
    connect(this, &ScreenController::inputChanged, this, &ScreenController::update);
    m_complete = true;
    update();
}

void ScreenController::update()
{
    if (!m_complete)
        return;
    const Store *store = Store::instance();
    const QJsonObject &config = store->json();
    const bool preview = !m_previewId.isEmpty();

    QString id = m_previewId;
    m_playlistTimer.stop();
    if (!preview) {
        qint64 untilNext = 0;
        id = woss::playlistPick(config.value("playlist").toObject(),
                                QDateTime::currentMSecsSinceEpoch(), &untilNext);
        if (untilNext > 0) // wake up at least every minute in case the machine was suspended
            m_playlistTimer.start(static_cast<int>(std::min<qint64>(untilNext + 100, 60000)));
        if (id.isEmpty()) {
            const QJsonObject screens = config.value("screens").toObject();
            id = screens.value(m_screenName).toString(screens.value("*").toString());
        }
    }

    // Values depend on the library entry, so look it up whenever anything relevant changes.
    const auto found = woss::findWallpaper(id);
    const QVariantMap values = found
        ? found->values(config.value("properties").toObject().value(id).toObject())
        : QVariantMap();
    const bool idChanged = id != m_id;
    if (values != m_values && !idChanged) {
        m_values = values;
        emit valuesChanged();
    }
    if (idChanged) {
        m_id = id;
        m_values = values;
        m_wallpaper = found ? found->toVariant() : QVariantMap();
        emit wallpaperChanged();
        emit valuesChanged();
    }

    const QJsonObject performance = config.value("performance").toObject();
    const QJsonObject audio = config.value("audio").toObject();
    const QJsonObject general = config.value("general").toObject();

    woss::PolicyInput input;
    if (!preview) {
        input.userPaused = config.value("paused").toBool();
        input.locked = store->locked();
        input.onBattery = store->onBattery();
        input.focused = m_focused;
        input.maximized = m_maximized;
        input.fullscreen = m_fullscreen;
    }
    const woss::PolicyResult result = woss::evaluatePolicy(performance, input);

    State state;
    state.paused = result.paused;
    state.unloaded = result.unloaded;
    state.fps = result.fps;
    state.renderScale = preview ? 1.0 : result.renderScale;
    state.muted = preview || audio.value("muted").toBool(true);
    state.volume = audio.value("volume").toDouble(0.5);
    state.audioReactive = audio.value("reactive").toBool(true);
    state.mouse = general.value("mouse").toBool(true);
    state.transition = !preview && general.value("transition").toBool(true);
    if (state != m_state) {
        m_state = state;
        emit stateChanged();
    }
}
