#include "pkg.h"

#include "reader.h"

#include <QCoreApplication>
#include <QDir>
#include <QFile>
#include <QHash>

namespace woss::scene {

static QString tr(const char *text) { return QCoreApplication::translate("woss::scene", text); }

QString safeRelativeName(const QString &input)
{
    QString name = input;
    name.replace('\\', '/');
    if (name.isEmpty() || name.size() > 400 || name.startsWith('/') || name.contains(QChar(0)) || name.contains(':'))
        return {};
    const QStringList parts = name.split('/', Qt::SkipEmptyParts);
    for (const QString &part : parts)
        if (part == ".." || part == ".")
            return {};
    return parts.join('/');
}

bool PkgArchive::open(const QString &path, QString *error, const PkgLimits &limits)
{
    const auto fail = [&](const QString &message) {
        if (error)
            *error = message;
        m_entries.clear();
        return false;
    };
    m_path = path;
    m_limits = limits;
    m_entries.clear();
    QFile file(path);
    if (!file.open(QIODevice::ReadOnly))
        return fail(tr("The package cannot be opened: %1").arg(file.errorString()));
    m_size = file.size();
    if (m_size < 16)
        return fail(tr("The package is empty or truncated."));
    if (m_size > limits.maxPackageBytes)
        return fail(tr("The package is larger than the supported maximum."));

    // The table is small; read generously and parse it with checks.
    const QByteArray head = file.read(qMin<qint64>(m_size, 16 << 20));
    Reader reader(head);
    m_version = reader.lengthString(32);
    if (!reader.ok() || !m_version.startsWith("PKGV"))
        return fail(tr("This is not a Wallpaper Engine package (missing PKGV header)."));
    const int count = reader.i32();
    if (!reader.ok() || count < 0 || count > limits.maxFiles)
        return fail(tr("The package announces an invalid number of files."));

    QList<PkgEntry> entries;
    entries.reserve(count);
    for (int i = 0; i < count; ++i) {
        PkgEntry entry;
        const QString raw = reader.lengthString(1024);
        const int offset = reader.i32();
        const int size = reader.i32();
        if (!reader.ok())
            return fail(tr("The table of contents of the package is damaged."));
        entry.name = safeRelativeName(raw);
        entry.offset = offset;
        entry.size = size;
        if (entry.name.isEmpty())
            return fail(tr("The package contains an unsafe file name and was rejected: %1").arg(raw.left(80)));
        if (offset < 0 || size < 0 || size > limits.maxFileBytes)
            return fail(tr("The package contains an entry with an invalid size: %1").arg(entry.name));
        entries.append(entry);
    }
    m_dataStart = reader.position();
    for (const PkgEntry &entry : entries)
        if (m_dataStart + entry.offset + entry.size > m_size)
            return fail(tr("The package is truncated: %1 reaches beyond the end of the file.").arg(entry.name));
    m_entries = entries;
    return true;
}

bool PkgArchive::contains(const QString &name) const
{
    for (const PkgEntry &entry : m_entries)
        if (entry.name.compare(name, Qt::CaseInsensitive) == 0)
            return true;
    return false;
}

QByteArray PkgArchive::read(const QString &name, QString *error) const
{
    for (const PkgEntry &entry : m_entries) {
        if (entry.name.compare(name, Qt::CaseInsensitive) != 0)
            continue;
        QFile file(m_path);
        if (!file.open(QIODevice::ReadOnly) || !file.seek(m_dataStart + entry.offset)) {
            if (error)
                *error = tr("The package cannot be read.");
            return {};
        }
        const QByteArray data = file.read(entry.size);
        if (data.size() != entry.size) {
            if (error)
                *error = tr("The package is truncated: %1").arg(name);
            return {};
        }
        return data;
    }
    if (error)
        *error = tr("The file %1 is missing in the package.").arg(name);
    return {};
}

} // namespace woss::scene
