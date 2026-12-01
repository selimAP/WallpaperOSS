#pragma once

#include <QJsonArray>
#include <QList>
#include <QString>
#include <QStringList>
#include <QVariantMap>

#include <optional>

namespace woss {

struct Wallpaper {
    QString id;
    QString title;
    QString type; // shader, video, image, web, or an unsupported type such as "scene"
    QString dir;
    QString file;    // absolute path of the main file
    QString preview; // absolute path, may be empty
    QString description;
    QStringList textures; // images a shader samples as tex0..tex2
    bool audio = false;     // wants the audio spectrum
    bool removable = false; // lives in the user's wallpaper directory
    bool supported = false;
    bool needsImport = false; // a Wallpaper Engine scene which has not been converted yet
    QStringList compat;       // what of an imported scene is not (fully) supported, human readable
    QJsonArray properties; // sorted, normalised property definitions

    QVariantMap toVariant() const;
    /// Defaults overlaid with the user's overrides. Colors are "#rrggbb".
    QVariantMap values(const QJsonObject &overrides) const;
};

std::optional<Wallpaper> loadWallpaper(const QString &directory);
QList<Wallpaper> scanLibrary();
std::optional<Wallpaper> findWallpaper(const QString &id);

/// Imports a video, image, GLSL shader, Wallpaper Engine scene package (.pkg) or Wallpaper Engine style folder.
/// Returns the new id, or an empty string with `error` set.
QString importWallpaper(const QString &path, QString *error);
/// Dry run of a scene import: what would be converted and what is not supported. Empty list with `error` on failure.
QStringList inspectScene(const QString &path, QString *error);
bool removeWallpaper(const QString &id, QString *error);

/// Converts Wallpaper Engine's "r g b" (0..1) or any "#hex" notation to "#rrggbb".
QString normalizeColor(const QString &color);

} // namespace woss
