#include "policy.h"

#include <QJsonArray>
#include <QRandomGenerator>
#include <QStringList>

#include <algorithm>

namespace woss {

PolicyResult evaluatePolicy(const QJsonObject &performance, const PolicyInput &input)
{
    PolicyResult result;
    result.fps = std::clamp(performance.value("fps").toInt(30), 1, 144);
    result.renderScale = std::clamp(performance.value("renderScale").toDouble(1.0), 0.2, 1.0);

    const auto apply = [&](bool active, const char *key) {
        if (!active)
            return;
        const QString action = performance.value(QLatin1String(key)).toString();
        if (action == QLatin1String("pause"))
            result.paused = true;
        else if (action == QLatin1String("unload"))
            result.paused = result.unloaded = true;
    };
    apply(input.focused, "onFocused");
    apply(input.maximized, "onMaximized");
    apply(input.fullscreen, "onFullscreen");

    if (input.onBattery) {
        const QString action = performance.value("onBattery").toString();
        if (action == QLatin1String("pause")) {
            result.paused = true;
        } else if (action == QLatin1String("reduce")) {
            result.fps = std::min(result.fps, std::clamp(performance.value("batteryFps").toInt(15), 1, 144));
            result.renderScale = std::min(
                result.renderScale, std::clamp(performance.value("batteryScale").toDouble(0.5), 0.2, 1.0));
        }
    }

    if (input.userPaused || input.locked)
        result.paused = true;
    return result;
}

QString playlistPick(const QJsonObject &playlist, qint64 nowMs, qint64 *msUntilNext)
{
    if (msUntilNext)
        *msUntilNext = 0;
    if (!playlist.value("enabled").toBool())
        return {};

    QStringList items;
    for (const QJsonValue &value : playlist.value("items").toArray())
        if (!value.toString().isEmpty())
            items << value.toString();
    if (items.isEmpty())
        return {};

    const qint64 interval = std::max(1, playlist.value("intervalMinutes").toInt(15)) * 60'000LL;
    if (msUntilNext)
        *msUntilNext = interval - (nowMs % interval);

    const qint64 count = items.size();
    qint64 slot = nowMs / interval + playlist.value("offset").toInteger();
    slot = std::max<qint64>(slot, 0);

    if (playlist.value("shuffle").toBool()) {
        // One reproducible permutation per full round through the list.
        QRandomGenerator random(static_cast<quint32>(slot / count) * 2654435761u + 1u);
        for (qsizetype i = count - 1; i > 0; --i)
            items.swapItemsAt(i, random.bounded(static_cast<int>(i + 1)));
    }
    return items.at(slot % count);
}

} // namespace woss
