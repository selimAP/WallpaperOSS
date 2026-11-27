#pragma once

#include <QCoreApplication>
#include <QDir>
#include <QQmlEngine>

namespace woss {
/// Prefers the engine module from the build tree; installed builds use Qt's system path.
inline void addEngineImportPath(QQmlEngine *engine)
{
    const QString local = QDir::cleanPath(QCoreApplication::applicationDirPath() + QStringLiteral("/../qml"));
    if (QDir(local + QStringLiteral("/WallpaperOSS/Engine")).exists())
        engine->addImportPath(local);
    const QString extra = qEnvironmentVariable("WALLPAPEROSS_QML_PATH");
    if (!extra.isEmpty())
        engine->addImportPath(extra);
}
} // namespace woss
