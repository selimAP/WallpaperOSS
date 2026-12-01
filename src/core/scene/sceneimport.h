#pragma once

#include <QJsonObject>
#include <QString>
#include <QStringList>

namespace woss::scene {

/// What happened to the features of a scene while it was converted.
struct SceneReport {
    int layers = 0;           // image layers kept
    int particles = 0;        // particle systems kept
    int effects = 0;          // effects kept (approximated by built-in ones)
    QStringList unsupported;  // human readable, de-duplicated
    QStringList notes;        // things which are supported only partly
};

/// Where the files of a scene come from: a package or an unpacked folder.
class FileSource
{
public:
    virtual ~FileSource() = default;
    virtual bool exists(const QString &name) const = 0;
    virtual QByteArray read(const QString &name, QString *error) const = 0;
};

/// Folder on disk. Names are resolved inside the folder; anything which leaves it is refused.
class DirectorySource : public FileSource
{
public:
    explicit DirectorySource(const QString &root) : m_root(root) {}
    bool exists(const QString &name) const override;
    QByteArray read(const QString &name, QString *error) const override;

private:
    QString resolve(const QString &name) const;
    QString m_root;
};

class PkgArchive;
class PackageSource : public FileSource
{
public:
    explicit PackageSource(const PkgArchive &archive) : m_archive(archive) {}
    bool exists(const QString &name) const override;
    QByteArray read(const QString &name, QString *error) const override;

private:
    const PkgArchive &m_archive;
};

/// Converts the scene found in `source` into the compact, already sanitised form the player reads:
/// `scene.woss.json` plus PNG pictures in `targetDir`. Nothing from the source is ever executed and
/// no file name of the source is used for output. Returns false with a readable `error` when the scene
/// has nothing which can be shown.
bool convertScene(const FileSource &source, const QString &sceneFile, const QString &targetDir,
                  SceneReport *report, QString *error);

} // namespace woss::scene
