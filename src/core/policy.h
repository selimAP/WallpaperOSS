#pragma once

#include <QJsonObject>
#include <QString>

namespace woss {

struct PolicyInput {
    bool userPaused = false;
    bool locked = false;
    bool onBattery = false;
    bool focused = false;     // any window on this screen has focus
    bool maximized = false;   // a maximized window covers this screen
    bool fullscreen = false;  // a fullscreen window covers this screen
};

struct PolicyResult {
    bool paused = false;   // keep the last frame, render nothing
    bool unloaded = false; // free all wallpaper resources
    int fps = 30;
    double renderScale = 1.0;
};

/// Decides how much work the renderer may do. `performance` is config["performance"].
PolicyResult evaluatePolicy(const QJsonObject &performance, const PolicyInput &input);

/// Wallpaper id the playlist shows at `nowMs`, or an empty string if the playlist is off.
/// Stateless: every renderer computes the same answer without talking to the others.
QString playlistPick(const QJsonObject &playlist, qint64 nowMs, qint64 *msUntilNext = nullptr);

} // namespace woss
