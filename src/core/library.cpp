#include "library.h"
#include "config.h"
#include "scene/pkg.h"
#include "scene/sceneimport.h"

#include <QCoreApplication>
#include <QDir>
#include <QDirIterator>
#include <QFile>
#include <QFileInfo>
#include <QImage>
#include <QJsonArray>
#include <QJsonDocument>
#include <QJsonObject>
#include <QPainter>
#include <QTransform>
#include <QLibraryInfo>
#include <QProcess>
#include <QSet>
#include <QStandardPaths>
#include <QTemporaryDir>
#include <QUrl>

#include <algorithm>
#include <memory>

namespace woss {
namespace {

const QStringList videoSuffixes{"mp4", "webm", "mkv", "mov", "avi", "m4v", "ogv"};
const QStringList imageSuffixes{"png", "jpg", "jpeg", "webp", "gif", "bmp", "avif", "svg"};
const QStringList shaderSuffixes{"frag", "glsl", "fs"};

QString tr(const char *text)
{
    return QCoreApplication::translate("Library", text);
}

/// Resolves a path from project.json and refuses anything that leaves the wallpaper folder.
QString containedFile(const QString &directory, const QString &relative)
{
    if (relative.isEmpty())
        return {};
    const QString root = QFileInfo(directory).canonicalFilePath();
    const QString file = QFileInfo(QDir(directory), relative).canonicalFilePath();
    if (root.isEmpty() || file.isEmpty() || !file.startsWith(root + QLatin1Char('/')))
        return {};
    return file;
}

QJsonObject slider(const char *key, const QString &text, double min, double max, double value, int order)
{
    return {{"key", key}, {"type", "slider"}, {"text", text}, {"min", min}, {"max", max},
            {"value", value}, {"order", order}};
}

QJsonObject combo(const char *key, const QString &text, const QString &value, int order,
                  std::initializer_list<std::pair<const char *, QString>> options)
{
    QJsonArray list;
    for (const auto &[optionValue, label] : options)
        list.append(QJsonObject{{"value", optionValue}, {"label", label}});
    return {{"key", key}, {"type", "combo"}, {"text", text}, {"value", value},
            {"options", list}, {"order", order}};
}

/// Settings every wallpaper of a type has, independent of its project.json.
QJsonArray engineProperties(const QString &type, const QString &file, bool interactive)
{
    QJsonArray list;
    if (interactive)
        list.append(QJsonObject{{"key", "_pointer"}, {"type", "bool"}, {"text", tr("Mouse interaction")},
                                {"value", true}, {"order", 999}});
    if (type == "shader")
        list.append(slider("_speed", tr("Speed"), 0.0, 3.0, 1.0, 1000));
    if (type == "video")
        list.append(slider("_speed", tr("Playback speed"), 0.25, 2.0, 1.0, 1000));
    if (type == "video" || type == "image") {
        list.append(combo("_fit", tr("Scaling"), "cover", 1001,
                          {{"cover", tr("Fill")}, {"contain", tr("Fit")}, {"stretch", tr("Stretch")}}));
    }
    const bool animated = file.endsWith(".gif", Qt::CaseInsensitive);
    if (type == "image" && !animated) {
        list.append(combo("_effect", tr("Effect"), "none", 1002,
                          {{"none", tr("None")}, {"parallax", tr("Parallax")}, {"water", tr("Water")},
                           {"snow", tr("Snow")}, {"rain", tr("Rain")}, {"breathe", tr("Gentle zoom")}}));
        list.append(slider("_strength", tr("Effect strength"), 0.0, 2.0, 1.0, 1003));
    }
    return list;
}

QJsonArray parseProperties(const QJsonObject &definitions)
{
    QList<QJsonObject> list;
    for (auto it = definitions.begin(); it != definitions.end(); ++it) {
        QJsonObject property = it.value().toObject();
        const QString type = property.value("type").toString().toLower();
        if (type != "color" && type != "slider" && type != "bool" && type != "combo" && type != "textinput")
            continue;
        property.insert("key", it.key());
        property.insert("type", type);
        if (type == "color")
            property.insert("value", normalizeColor(property.value("value").toString()));
        if (property.value("text").toString().isEmpty())
            property.insert("text", it.key());
        list.append(property);
    }
    std::stable_sort(list.begin(), list.end(), [](const QJsonObject &a, const QJsonObject &b) {
        return a.value("order").toInt() < b.value("order").toInt();
    });
    QJsonArray result;
    for (const QJsonObject &property : list)
        result.append(property);
    return result;
}

QString slug(const QString &name)
{
    QString result;
    for (const QChar c : name.toLower()) {
        if ((c >= u'a' && c <= u'z') || c.isDigit())
            result += c;
        else if (!result.isEmpty() && !result.endsWith(u'-'))
            result += u'-';
    }
    while (result.endsWith(u'-'))
        result.chop(1);
    return result.isEmpty() ? QStringLiteral("wallpaper") : result.left(48);
}

QString reserveDirectory(const QString &name, QString *id)
{
    QDir().mkpath(userWallpaperDir());
    const QString base = slug(name);
    QString candidate = base;
    for (int i = 2; findWallpaper(candidate) || QFileInfo::exists(userWallpaperDir() + '/' + candidate); ++i)
        candidate = base + '-' + QString::number(i);
    const QString path = userWallpaperDir() + '/' + candidate;
    if (!QDir().mkdir(path))
        return {};
    *id = candidate;
    return path;
}

bool writeFile(const QString &path, const QByteArray &data)
{
    QFile file(path);
    return file.open(QIODevice::WriteOnly) && file.write(data) == data.size();
}

bool writeProject(const QString &directory, const QJsonObject &project)
{
    return writeFile(directory + "/project.json", QJsonDocument(project).toJson());
}

bool copyTree(const QString &from, const QString &to)
{
    QDirIterator it(from, QDir::Files | QDir::Hidden | QDir::NoSymLinks, QDirIterator::Subdirectories);
    const QDir source(from);
    while (it.hasNext()) {
        const QString file = it.next();
        const QString target = to + '/' + source.relativeFilePath(file);
        if (!QDir().mkpath(QFileInfo(target).absolutePath()) || !QFile::copy(file, target))
            return false;
    }
    return true;
}

QString findQsb()
{
    const QStringList candidates{
        qEnvironmentVariable("WALLPAPEROSS_QSB"),
        QStringLiteral(WOSS_QSB),
        QLibraryInfo::path(QLibraryInfo::BinariesPath) + "/qsb",
        QStringLiteral("/usr/lib/qt6/bin/qsb"),
    };
    for (const QString &candidate : candidates)
        if (!candidate.isEmpty() && QFileInfo(candidate).isExecutable())
            return candidate;
    return QStandardPaths::findExecutable("qsb");
}

/// Wraps a Shadertoy style `mainImage` shader and compiles it for Qt.
bool compileShader(const QString &source, const QString &directory, QString *error)
{
    QFile header(":/woss/shaders/header.glsl"), footer(":/woss/shaders/footer.glsl"), user(source);
    if (!header.open(QIODevice::ReadOnly) || !footer.open(QIODevice::ReadOnly)
        || !user.open(QIODevice::ReadOnly)) {
        *error = tr("Could not read the shader.");
        return false;
    }
    const QByteArray code = user.readAll();
    if (!code.contains("mainImage")) {
        *error = tr("The shader needs a function mainImage(out vec4, in vec2) (Shadertoy format).");
        return false;
    }
    const QString qsb = findQsb();
    if (qsb.isEmpty()) {
        *error = tr("qsb was not found (install the qt6-shadertools package).");
        return false;
    }
    const QString wrapped = directory + "/shader.frag";
    if (!writeFile(wrapped, header.readAll() + code + '\n' + footer.readAll())) {
        *error = tr("Could not write the shader.");
        return false;
    }
    QProcess process;
    process.start(qsb, {"--qt6", "-o", wrapped + ".qsb", wrapped});
    if (!process.waitForFinished(30000) || process.exitStatus() != QProcess::NormalExit
        || process.exitCode() != 0) {
        *error = tr("Shader error:") + '\n' + QString::fromUtf8(process.readAllStandardError()).left(1500);
        return false;
    }
    return true;
}

} // namespace

QString normalizeColor(const QString &color)
{
    const QString value = color.trimmed();
    if (value.startsWith(u'#'))
        return value.toLower();
    const QStringList parts = value.split(u' ', Qt::SkipEmptyParts);
    if (parts.size() < 3)
        return QStringLiteral("#ffffff");
    QString result = QStringLiteral("#");
    for (int i = 0; i < 3; ++i) {
        const int channel = qRound(std::clamp(parts[i].toDouble(), 0.0, 1.0) * 255.0);
        result += QStringLiteral("%1").arg(channel, 2, 16, QLatin1Char('0'));
    }
    return result;
}

QVariantMap Wallpaper::toVariant() const
{
    const auto url = [](const QString &path) {
        return path.isEmpty() ? QString() : QUrl::fromLocalFile(path).toString();
    };
    QStringList textureUrls;
    for (const QString &texture : textures)
        textureUrls.append(url(texture));
    return {
        {"id", id},
        {"title", title},
        {"type", type},
        {"source", url(file)},
        {"preview", url(preview)},
        {"needsImport", needsImport},
        {"dir", dir},
        {"compat", compat},
        {"description", description},
        {"textures", textureUrls},
        {"audio", audio},
        {"removable", removable},
        {"supported", supported},
        {"properties", properties.toVariantList()},
    };
}

QVariantMap Wallpaper::values(const QJsonObject &overrides) const
{
    QVariantMap result;
    for (const QJsonValue &entry : properties) {
        const QJsonObject property = entry.toObject();
        const QString key = property.value("key").toString();
        const QJsonValue fallback = property.value("value");
        const QJsonValue chosen = overrides.value(key);
        result.insert(key, (chosen.isUndefined() ? fallback : chosen).toVariant());
    }
    return result;
}

std::optional<Wallpaper> loadWallpaper(const QString &directory)
{
    QFile file(directory + "/project.json");
    if (!file.open(QIODevice::ReadOnly) || file.size() > 1024 * 1024)
        return std::nullopt;
    const QJsonObject project = QJsonDocument::fromJson(file.readAll()).object();
    if (project.isEmpty())
        return std::nullopt;

    Wallpaper w;
    w.dir = directory;
    w.id = QFileInfo(directory).fileName();
    w.title = project.value("title").toString(w.id);
    w.type = project.value("type").toString().toLower();
    w.description = project.value("description").toString();
    w.audio = project.value("audio").toBool()
        || project.value("general").toObject().value("supportsaudioprocessing").toBool();

    QString main = project.value("file").toString();
    // Shaders are stored as source name, the renderer needs the compiled package.
    if (w.type == "shader" && !main.endsWith(".qsb"))
        main += ".qsb";
    w.file = containedFile(directory, main);
    w.preview = containedFile(directory, project.value("preview").toString());
    w.supported = !w.file.isEmpty()
        && (w.type == "shader" || w.type == "video" || w.type == "image" || w.type == "web");
    if (w.type == "scene") {
        // Only converted scenes play. A raw Wallpaper Engine folder is offered for import instead.
        w.supported = !w.file.isEmpty() && w.file.endsWith(".woss.json");
        w.needsImport = !w.supported;
        const QJsonObject compat = project.value("compat").toObject();
        for (const QJsonValue &item : compat.value("unsupported").toArray())
            w.compat.append(item.toString());
        for (const QJsonValue &item : compat.value("notes").toArray())
            w.compat.append(item.toString());
    }
    // Never load precompiled shaders from downloaded workshop folders.
    if (w.type == "shader" && directory.contains("/workshop/content/431960/"))
        w.supported = false;

    const QString userDir = QFileInfo(userWallpaperDir()).canonicalFilePath();
    w.removable = !userDir.isEmpty() && QFileInfo(directory).canonicalFilePath().startsWith(userDir + '/');

    const QJsonArray textures = project.value("textures").toArray();
    for (qsizetype i = 0; i < std::min<qsizetype>(textures.size(), 3); ++i) {
        const QString texture = containedFile(directory, textures.at(i).toString());
        if (texture.isEmpty())
            w.supported = false;
        w.textures.append(texture);
    }

    w.properties = parseProperties(project.value("general").toObject().value("properties").toObject());
    // Only shaders get the pointer; those which ignore it say "interactive": false.
    const bool interactive = w.type == "shader" && project.value("interactive").toBool(true);
    for (const QJsonValue &extra : engineProperties(w.type, w.file, interactive))
        w.properties.append(extra);
    return w;
}

QList<Wallpaper> scanLibrary()
{
    QList<Wallpaper> result;
    QSet<QString> seen;
    for (const QString &root : wallpaperDirs()) {
        const QDir dir(root);
        for (const QString &name : dir.entryList(QDir::Dirs | QDir::NoDotAndDotDot)) {
            if (seen.contains(name))
                continue;
            if (auto wallpaper = loadWallpaper(dir.filePath(name))) {
                seen.insert(name);
                result.append(*wallpaper);
            }
        }
    }
    std::sort(result.begin(), result.end(), [](const Wallpaper &a, const Wallpaper &b) {
        return QString::localeAwareCompare(a.title, b.title) < 0;
    });
    return result;
}

std::optional<Wallpaper> findWallpaper(const QString &id)
{
    // Ids are folder names; anything path-like is rejected.
    if (id.isEmpty() || id.contains(u'/') || id == "." || id == "..")
        return std::nullopt;
    for (const QString &root : wallpaperDirs())
        if (auto wallpaper = loadWallpaper(root + '/' + id))
            return wallpaper;
    return std::nullopt;
}

namespace {

/// A preview picture drawn from the layers of a converted scene, for scenes without a preview file.
bool composePreview(const QString &directory)
{
    QFile file(directory + "/scene.woss.json");
    if (!file.open(QIODevice::ReadOnly))
        return false;
    const QJsonObject scene = QJsonDocument::fromJson(file.readAll()).object();
    const double width = scene.value("width").toDouble(1920), height = scene.value("height").toDouble(1080);
    if (width < 1 || height < 1)
        return false;
    const int outWidth = 480, outHeight = qMax(1, int(480.0 * height / width));
    QImage canvas(outWidth, outHeight, QImage::Format_RGB32);
    const QJsonArray clear = scene.value("clearColor").toArray();
    canvas.fill(QColor::fromRgbF(qBound(0.0, clear.at(0).toDouble(), 1.0), qBound(0.0, clear.at(1).toDouble(), 1.0),
                                 qBound(0.0, clear.at(2).toDouble(), 1.0)));
    QPainter painter(&canvas);
    painter.setRenderHint(QPainter::SmoothPixmapTransform);
    const double k = outWidth / width;
    bool any = false;
    for (const QJsonValue &value : scene.value("layers").toArray()) {
        const QJsonObject layer = value.toObject();
        if (layer.value("kind").toString() != "image" || !layer.value("visible").toBool(true))
            continue;
        const QImage image(containedFile(directory, layer.value("texture").toString()));
        if (image.isNull())
            continue;
        const QJsonArray m = layer.value("matrix").toArray(), size = layer.value("size").toArray();
        const QTransform world(m.at(0).toDouble(1), m.at(1).toDouble(0), m.at(2).toDouble(0), m.at(3).toDouble(1), m.at(4).toDouble(), m.at(5).toDouble());
        const double w = size.at(0).toDouble(image.width()), h = size.at(1).toDouble(image.height());
        QTransform t;
        t.scale(k, -k);
        t.translate(0, -height);
        t = world * QTransform(k, 0, 0, -k, 0, outHeight);
        painter.setTransform(t);
        painter.setOpacity(qBound(0.0, layer.value("alpha").toDouble(1.0), 1.0));
        painter.setCompositionMode(layer.value("blend").toString() == "additive" ? QPainter::CompositionMode_Plus
                                                                                 : QPainter::CompositionMode_SourceOver);
        painter.drawImage(QRectF(-w / 2, -h / 2, w, h), image.transformed(QTransform().scale(1, -1)));
        any = true;
    }
    painter.end();
    return any && canvas.save(directory + "/preview.jpg", "JPG", 86);
}

QString importScene(const QString &projectDirectory, const QString &packagePath, const QString &fallbackTitle, QString *error)
{
    QJsonObject original;
    if (!projectDirectory.isEmpty()) {
        QFile file(projectDirectory + "/project.json");
        if (file.open(QIODevice::ReadOnly) && file.size() < (4 << 20))
            original = QJsonDocument::fromJson(file.readAll()).object();
    }
    QString package = packagePath;
    if (package.isEmpty() && !projectDirectory.isEmpty()) {
        const QStringList packages = QDir(projectDirectory).entryList({"*.pkg"}, QDir::Files);
        if (packages.contains("scene.pkg"))
            package = projectDirectory + "/scene.pkg";
        else if (!packages.isEmpty())
            package = projectDirectory + '/' + packages.first();
    }
    const QString title = original.value("title").toString(fallbackTitle);

    scene::PkgArchive archive;
    std::unique_ptr<scene::FileSource> source;
    QString sceneFile = original.value("file").toString("scene.json");
    if (!package.isEmpty()) {
        if (!archive.open(package, error))
            return {};
        source = std::make_unique<scene::PackageSource>(archive);
        if (!archive.contains(sceneFile))
            sceneFile = "scene.json";
    } else if (!projectDirectory.isEmpty()) {
        source = std::make_unique<scene::DirectorySource>(projectDirectory);
    } else {
        *error = tr("Nothing to import.");
        return {};
    }

    QString id;
    const QString target = reserveDirectory(title, &id);
    if (target.isEmpty()) {
        *error = tr("Could not create the wallpaper folder.");
        return {};
    }
    scene::SceneReport report;
    if (!scene::convertScene(*source, sceneFile, target, &report, error)) {
        QDir(target).removeRecursively();
        return {};
    }
    QJsonObject project{{"title", title}, {"type", "scene"}, {"file", "scene.woss.json"}, {"origin", "wallpaper-engine"}};
    project.insert("description", original.value("description").toString());
    if (original.value("general").isObject())
        project.insert("general", original.value("general"));
    // Audio reactivity is not implemented, so the scene must not be presented as audio reactive.
    if (original.value("general").toObject().value("supportsaudioprocessing").toBool())
        report.unsupported << tr("Audio reactivity (the scene plays without it)");
    QJsonArray unsupported, notes;
    for (const QString &item : report.unsupported)
        unsupported.append(item);
    for (const QString &item : report.notes)
        notes.append(item);
    project.insert("compat", QJsonObject{{"layers", report.layers}, {"particles", report.particles}, {"effects", report.effects},
                                         {"unsupported", unsupported}, {"notes", notes}});
    // the preview picture of the original, or one drawn from the scene itself
    bool hasPreview = false;
    const QString previewName = original.value("preview").toString();
    if (!projectDirectory.isEmpty() && !previewName.isEmpty()) {
        const QString source_ = containedFile(projectDirectory, previewName);
        const QFileInfo info(source_);
        if (info.isFile() && info.size() < (24 << 20) && imageSuffixes.contains(info.suffix().toLower())) {
            const QString name = "preview." + info.suffix().toLower();
            hasPreview = QFile::copy(source_, target + '/' + name);
            if (hasPreview)
                project.insert("preview", name);
        }
    }
    if (!hasPreview && composePreview(target))
        project.insert("preview", "preview.jpg");
    if (!writeProject(target, project)) {
        QDir(target).removeRecursively();
        *error = tr("Could not write project.json.");
        return {};
    }
    return id;
}

} // namespace

QString importWallpaper(const QString &path, QString *error)
{
    QString ignored;
    if (!error)
        error = &ignored;
    error->clear();

    QFileInfo info(path);
    if (info.isFile() && info.fileName() == "project.json")
        info = QFileInfo(info.absolutePath());
    if (!info.exists()) {
        *error = tr("File not found: %1").arg(path);
        return {};
    }

    const QString suffix = info.suffix().toLower();
    QString type;
    if (suffix == "pkg" && info.isFile()) {
        const QString folder = info.absolutePath();
        const bool hasProject = QFileInfo::exists(folder + "/project.json");
        return importScene(hasProject ? folder : QString(), info.absoluteFilePath(), info.completeBaseName(), error);
    }
    if (info.isDir()) {
        // a Wallpaper Engine scene folder is converted, not copied
        QFile projectFile(info.absoluteFilePath() + "/project.json");
        if (projectFile.open(QIODevice::ReadOnly) && projectFile.size() < (4 << 20)) {
            const QJsonObject project = QJsonDocument::fromJson(projectFile.readAll()).object();
            if (project.value("type").toString().toLower() == "scene" && !project.value("file").toString().endsWith(".woss.json"))
                return importScene(info.absoluteFilePath(), {}, info.fileName(), error);
        }
        projectFile.close();
        if (!loadWallpaper(info.absoluteFilePath())) {
            *error = tr("The folder has no valid project.json.");
            return {};
        }
    } else if (videoSuffixes.contains(suffix)) {
        type = "video";
    } else if (imageSuffixes.contains(suffix)) {
        type = "image";
    } else if (shaderSuffixes.contains(suffix)) {
        type = "shader";
    } else if (suffix == "html" || suffix == "htm") {
        *error = tr("Import web wallpapers as a folder with a project.json.");
        return {};
    } else {
        *error = tr("Unsupported file type: %1").arg(suffix);
        return {};
    }

    QString id;
    const QString target = reserveDirectory(info.isDir() ? info.fileName() : info.completeBaseName(), &id);
    if (target.isEmpty()) {
        *error = tr("Could not create the wallpaper folder.");
        return {};
    }
    const auto fail = [&](const QString &message) {
        if (!message.isEmpty())
            *error = message;
        QDir(target).removeRecursively();
        return QString();
    };

    if (info.isDir()) {
        if (!copyTree(info.absoluteFilePath(), target))
            return fail(tr("Copying failed."));
        return id;
    }

    QJsonObject project{{"title", info.completeBaseName()}, {"type", type}};
    if (type == "shader") {
        if (!compileShader(info.absoluteFilePath(), target, error))
            return fail({});
        project.insert("file", "shader.frag");
    } else {
        const QString name = "media." + suffix;
        if (!QFile::copy(info.absoluteFilePath(), target + '/' + name))
            return fail(tr("Copying failed."));
        project.insert("file", name);
        if (type == "image")
            project.insert("preview", name);
        else if (const QString ffmpeg = QStandardPaths::findExecutable("ffmpeg"); !ffmpeg.isEmpty()) {
            QProcess process;
            process.start(ffmpeg, {"-v", "error", "-y", "-i", target + '/' + name, "-vf",
                                   "thumbnail,scale=480:-2", "-frames:v", "1", target + "/preview.jpg"});
            if (process.waitForFinished(20000) && process.exitCode() == 0)
                project.insert("preview", "preview.jpg");
        }
    }
    if (!writeProject(target, project))
        return fail(tr("Could not write project.json."));
    return id;
}

QStringList inspectScene(const QString &path, QString *error)
{
    QString ignored;
    if (!error)
        error = &ignored;
    QFileInfo info(path);
    QString folder = info.isDir() ? info.absoluteFilePath() : info.absolutePath();
    QString package = info.isFile() && info.suffix().toLower() == "pkg" ? info.absoluteFilePath() : QString();
    if (package.isEmpty() && QFileInfo::exists(folder + "/scene.pkg"))
        package = folder + "/scene.pkg";
    QJsonObject original;
    QFile projectFile(folder + "/project.json");
    if (projectFile.open(QIODevice::ReadOnly) && projectFile.size() < (4 << 20))
        original = QJsonDocument::fromJson(projectFile.readAll()).object();
    scene::PkgArchive archive;
    std::unique_ptr<scene::FileSource> source;
    QString sceneFile = original.value("file").toString("scene.json");
    if (!package.isEmpty()) {
        if (!archive.open(package, error))
            return {};
        source = std::make_unique<scene::PackageSource>(archive);
        if (!archive.contains(sceneFile))
            sceneFile = "scene.json";
    } else {
        source = std::make_unique<scene::DirectorySource>(folder);
    }
    QTemporaryDir work;
    scene::SceneReport report;
    if (!scene::convertScene(*source, sceneFile, work.path(), &report, error))
        return {};
    QStringList lines;
    lines << tr("Image layers: %1").arg(report.layers) << tr("Particle systems: %1").arg(report.particles)
          << tr("Effects (approximated): %1").arg(report.effects);
    for (const QString &item : report.unsupported)
        lines << tr("Not supported: %1").arg(item);
    for (const QString &item : report.notes)
        lines << tr("Note: %1").arg(item);
    return lines;
}

bool removeWallpaper(const QString &id, QString *error)
{
    const auto wallpaper = findWallpaper(id);
    if (!wallpaper || !wallpaper->removable) {
        if (error)
            *error = tr("Only imported wallpapers can be deleted.");
        return false;
    }
    // A symlinked entry is only unlinked, its target stays untouched.
    if (QFileInfo(wallpaper->dir).isSymLink())
        return QFile::remove(wallpaper->dir);
    return QDir(wallpaper->dir).removeRecursively();
}

} // namespace woss
