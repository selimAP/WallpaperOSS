#pragma once

#include <QByteArray>
#include <QList>
#include <QString>

namespace woss::scene {

/// Limits applied to every package, so that a hostile file cannot exhaust memory or disk.
struct PkgLimits {
    qint64 maxPackageBytes = 6LL << 30;
    int maxFiles = 60000;
    qint64 maxFileBytes = 768LL << 20;
};

struct PkgEntry {
    QString name; // normalised, relative, forward slashes
    qint64 offset = 0;
    qint64 size = 0;
};

/// Reads the table of contents of a Wallpaper Engine package. Nothing is extracted.
/// A package is "PKGV....", a file count, then name/offset/size per file; the data follows the table.
class PkgArchive
{
public:
    /// Returns false with a readable message when the file is not a usable package.
    bool open(const QString &path, QString *error, const PkgLimits &limits = {});

    const QList<PkgEntry> &entries() const { return m_entries; }
    bool contains(const QString &name) const;
    /// Contents of one file, empty with `error` set when it is missing or damaged.
    QByteArray read(const QString &name, QString *error = nullptr) const;
    QString version() const { return m_version; }

private:
    QString m_path;
    QString m_version;
    qint64 m_dataStart = 0;
    qint64 m_size = 0;
    PkgLimits m_limits;
    QList<PkgEntry> m_entries;
};

/// Turns a name from a package into a safe relative path, or an empty string when it is not one.
QString safeRelativeName(const QString &name);

} // namespace woss::scene
