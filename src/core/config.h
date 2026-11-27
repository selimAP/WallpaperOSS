#pragma once

#include <QJsonObject>
#include <QString>
#include <QStringList>

namespace woss {

QString configDir();
QString configFile();
QString userDataDir();
QString userWallpaperDir();
/// All directories that are searched for wallpapers, highest priority first.
QStringList wallpaperDirs();

QJsonObject defaultConfig();
/// Config from disk merged over the defaults, so every known key exists.
QJsonObject loadConfig();
bool saveConfig(const QJsonObject &config);

/// Sets a nested value. An undefined value removes the key.
void setPath(QJsonObject &object, const QStringList &path, const QJsonValue &value);

} // namespace woss
