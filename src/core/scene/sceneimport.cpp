#include "sceneimport.h"

#include "pkg.h"
#include "tex.h"

#include <QCoreApplication>
#include <QDir>
#include <QFile>
#include <QFileInfo>
#include <QHash>
#include <QImageWriter>
#include <QJsonArray>
#include <QJsonDocument>
#include <QSet>
#include <QTransform>

#include <cmath>

namespace woss::scene {

static QString tr(const char *text) { return QCoreApplication::translate("woss::scene", text); }

// ------------------------------------------------------------------ sources

QString DirectorySource::resolve(const QString &name) const
{
    const QString safe = safeRelativeName(name);
    if (safe.isEmpty())
        return {};
    const QString path = QDir(m_root).filePath(safe);
    // symbolic links must not lead out of the folder
    const QString canonical = QFileInfo(path).canonicalFilePath();
    const QString root = QFileInfo(m_root).canonicalFilePath();
    if (canonical.isEmpty() || !canonical.startsWith(root + '/'))
        return {};
    return canonical;
}

bool DirectorySource::exists(const QString &name) const { return !resolve(name).isEmpty(); }

QByteArray DirectorySource::read(const QString &name, QString *error) const
{
    const QString path = resolve(name);
    QFile file(path);
    if (path.isEmpty() || !file.open(QIODevice::ReadOnly) || file.size() > (768LL << 20)) {
        if (error)
            *error = tr("The file %1 is missing or unreadable.").arg(name);
        return {};
    }
    return file.readAll();
}

bool PackageSource::exists(const QString &name) const { return m_archive.contains(name); }
QByteArray PackageSource::read(const QString &name, QString *error) const { return m_archive.read(name, error); }

// ------------------------------------------------------------------ helpers

namespace {

QJsonObject parseObject(const QByteArray &data)
{
    if (data.size() > (64 << 20))
        return {};
    QByteArray text = data;
    if (text.startsWith("\xEF\xBB\xBF"))
        text.remove(0, 3);
    return QJsonDocument::fromJson(text).object();
}

QList<double> numbers(const QJsonValue &v)
{
    QList<double> out;
    if (v.isDouble()) {
        out << v.toDouble();
    } else if (v.isString()) {
        for (const QString &part : v.toString().split(' ', Qt::SkipEmptyParts)) {
            bool ok = false;
            const double d = part.toDouble(&ok);
            out << (ok ? d : 0.0);
        }
    } else if (v.isObject()) {
        return numbers(v.toObject().value("value"));
    }
    return out;
}

double number(const QJsonValue &v, double fallback = 0.0)
{
    const auto list = numbers(v);
    return list.isEmpty() ? fallback : list.first();
}

/// The name of the user property a value is bound to, if it is bound to one.
QString boundProperty(const QJsonValue &v)
{
    if (!v.isObject())
        return {};
    const QJsonValue user = v.toObject().value("user");
    if (user.isString())
        return user.toString();
    if (user.isObject())
        return user.toObject().value("name").toString();
    return {};
}

QJsonArray toArray(const QList<double> &list, int count, double fill = 0.0)
{
    QJsonArray array;
    for (int i = 0; i < count; ++i)
        array.append(i < list.size() ? list.at(i) : fill);
    return array;
}

struct Converter {
    const FileSource &source;
    QString target;
    SceneReport *report;
    QHash<QString, QString> textures; // texture reference -> file name in target ("" when failed)
    qint64 pixelBudget = 600LL << 20;
    int counter = 0;
    QString lastError;

    void unsupported(const QString &what)
    {
        if (!report->unsupported.contains(what))
            report->unsupported << what;
    }
    void note(const QString &what)
    {
        if (!report->notes.contains(what))
            report->notes << what;
    }

    // Converts the texture named in a material (without folder and ending) and returns its file in `target`.
    QString texture(const QString &reference, QSize *size = nullptr, bool *animated = nullptr)
    {
        if (reference.isEmpty())
            return {};
        QString key = reference;
        if (!textures.contains(key)) {
            QString file;
            const QStringList candidates{"materials/" + reference + ".tex", reference + ".tex", "materials/" + reference};
            QString error;
            QByteArray data;
            for (const QString &candidate : candidates)
                if (source.exists(candidate)) {
                    data = source.read(candidate, &error);
                    break;
                }
            if (data.isEmpty()) {
                unsupported(tr("Texture not found: %1").arg(reference.left(60)));
            } else {
                TexInfo info;
                QImage image = decodeTex(data, &error, &info);
                if (image.isNull()) {
                    unsupported(tr("Texture %1: %2").arg(reference.left(60), error));
                } else if ((pixelBudget -= qint64(image.width()) * image.height()) < 0) {
                    unsupported(tr("The scene has more texture data than the player accepts."));
                } else {
                    if (info.animated)
                        note(tr("Animated textures show only their first picture."));
                    file = QString("tex/t%1.png").arg(counter++);
                    QDir().mkpath(target + "/tex");
                    QImageWriter writer(target + '/' + file, "png");
                    writer.setCompression(30);
                    if (!writer.write(image)) {
                        unsupported(tr("A texture could not be written: %1").arg(writer.errorString()));
                        file.clear();
                    }
                    textures.insert(key + "#size", QString("%1x%2").arg(info.width).arg(info.height));
                }
            }
            textures.insert(key, file);
        }
        if (size) {
            const QStringList parts = textures.value(key + "#size").split('x');
            if (parts.size() == 2)
                *size = QSize(parts[0].toInt(), parts[1].toInt());
        }
        if (animated)
            *animated = false;
        return textures.value(key);
    }

    struct Material {
        QString texture;
        QString blending = "normal";
    };

    Material material(const QString &materialFile)
    {
        Material m;
        const QJsonObject json = parseObject(source.read(materialFile, nullptr));
        const QJsonArray passes = json.value("passes").toArray();
        if (passes.isEmpty())
            return m;
        const QJsonObject pass = passes.first().toObject();
        m.blending = pass.value("blending").toString("normal").toLower();
        const QJsonArray names = pass.value("textures").toArray();
        if (!names.isEmpty() && names.first().isString())
            m.texture = names.first().toString();
        return m;
    }

    // ---------------------------------------------------------------- effects
    static QString effectName(const QString &file)
    {
        const QStringList parts = file.split('/', Qt::SkipEmptyParts);
        for (qsizetype i = 0; i + 1 < parts.size(); ++i)
            if (parts[i] == "effects")
                return parts[i + 1].toLower();
        return {};
    }

    QJsonObject constants(const QJsonObject &effect, QJsonObject *bindings)
    {
        QJsonObject out;
        const QJsonArray passes = effect.value("passes").toArray();
        for (const QJsonValue &passValue : passes) {
            const QJsonObject values = passValue.toObject().value("constantshadervalues").toObject();
            for (auto it = values.begin(); it != values.end(); ++it) {
                out.insert(it.key().toLower(), number(it.value()));
                const QString property = boundProperty(it.value());
                if (!property.isEmpty() && bindings)
                    bindings->insert(it.key().toLower(), property);
            }
        }
        return out;
    }

    QJsonArray effects(const QJsonObject &object)
    {
        QJsonArray out;
        for (const QJsonValue &value : object.value("effects").toArray()) {
            const QJsonObject effect = value.toObject();
            if (effect.contains("visible") && effect.value("visible").isBool() && !effect.value("visible").toBool())
                continue;
            const QString name = effectName(effect.value("file").toString());
            const QJsonArray passes = effect.value("passes").toArray();
            QString mask;
            if (!passes.isEmpty()) {
                const QJsonArray names = passes.first().toObject().value("textures").toArray();
                if (names.size() > 1 && names.at(1).isString())
                    mask = texture(names.at(1).toString());
            }
            QJsonObject bindings;
            const QJsonObject values = constants(effect, &bindings);
            auto pick = [&](std::initializer_list<const char *> keys, double fallback) {
                for (const char *key : keys)
                    if (values.contains(key))
                        return values.value(key).toDouble();
                return fallback;
            };
            QJsonObject fx;
            fx.insert("mask", mask);
            fx.insert("bindings", bindings);
            if (name == "scroll" || name == "cloudmotion" || name == "waterflow") {
                fx.insert("type", "scroll");
                fx.insert("x", pick({"speedx", "scrollx", "speed"}, 0.0) * (name == "cloudmotion" ? 0.01 : 0.1));
                fx.insert("y", pick({"speedy", "scrolly"}, 0.0) * 0.1);
                if (name == "waterflow")
                    note(tr("Water flow is approximated by a slow scroll."));
            } else if (name == "shake") {
                fx.insert("type", "shake");
                fx.insert("amount", pick({"strength", "amount", "scale"}, 0.05) * 0.1);
                fx.insert("speed", pick({"speed"}, 5.0));
            } else if (name == "waterwaves" || name == "waterripple") {
                fx.insert("type", "waves");
                fx.insert("amount", pick({"strength", "amount", "ratio"}, 0.1) * 0.05);
                fx.insert("speed", pick({"speed"}, 3.0));
                fx.insert("scale", pick({"scale", "frequency"}, 20.0));
                fx.insert("direction", pick({"direction", "angle"}, 0.0));
            } else if (name == "foliagesway" || name == "sway") {
                fx.insert("type", "sway");
                fx.insert("amount", pick({"strength", "amount"}, 0.1) * 0.05);
                fx.insert("speed", pick({"speed"}, 2.0));
                fx.insert("phase", pick({"phase", "scale"}, 1.0));
            } else if (name == "pulse") {
                fx.insert("type", "pulse");
                fx.insert("amount", qBound(0.0, pick({"amount", "strength"}, 0.5), 1.0));
                fx.insert("speed", pick({"speed"}, 2.0));
            } else {
                unsupported(tr("Effect: %1").arg(name.isEmpty() ? tr("custom shader") : name));
                continue;
            }
            ++report->effects;
            out.append(fx);
        }
        return out;
    }

    // ---------------------------------------------------------------- particles
    QJsonObject particle(const QString &file, const QJsonObject &object, const QJsonObject &override_, bool *ok)
    {
        *ok = false;
        const QJsonObject json = parseObject(source.read(file, nullptr));
        if (json.isEmpty())
            return {};
        const Material mat = material(json.value("material").toString());
        QSize size;
        const QString tex = texture(mat.texture, &size);
        if (tex.isEmpty())
            return {};
        QJsonObject out{{"texture", tex}, {"blend", mat.blending}};
        double scale = number(object.value("scale"), 1.0);
        const auto scales = numbers(object.value("scale"));
        scale = scales.isEmpty() ? 1.0 : scales.first();
        out.insert("maxCount", qBound(1.0, json.value("maxcount").toDouble(300.0) * qMax(0.05, number(override_.value("count"), 1.0)), 3000.0));
        double rate = 20.0;
        QList<double> origin{0, 0, 0}, distance{0, 0, 0};
        QString emitterName = "boxrandom";
        const QJsonArray emitters = json.value("emitter").toArray();
        if (!emitters.isEmpty()) {
            const QJsonObject emitter = emitters.first().toObject();
            emitterName = emitter.value("name").toString("boxrandom").toLower();
            rate = number(emitter.value("rate"), 20.0);
            origin = numbers(emitter.value("origin"));
            distance = numbers(emitter.value("distancemax"));
            if (emitters.size() > 1)
                note(tr("Only the first emitter of a particle system is used."));
        }
        if (emitterName != "boxrandom" && emitterName != "sphererandom")
            note(tr("Particle emitter %1 is approximated by a box emitter.").arg(emitterName));
        out.insert("rate", rate * qMax(0.0, number(override_.value("rate"), 1.0)));
        out.insert("origin", toArray(origin, 2));
        out.insert("extent", toArray(distance, 2));
        double life0 = 2, life1 = 2, size0 = 20, size1 = 20, alpha0 = 1, alpha1 = 1, drag = 0;
        QList<double> v0{0, 0}, v1{0, 0}, c0{1, 1, 1}, c1{1, 1, 1}, gravity{0, 0};
        double fadeIn = 0.1, fadeOut = 0.3, sizeStart = 1, sizeEnd = 1;
        auto fraction = [](QList<double> c) {
            for (double &x : c)
                if (x > 1.0)
                    x /= 255.0;
            return c;
        };
        for (const QJsonValue &v : json.value("initializer").toArray()) {
            const QJsonObject i = v.toObject();
            const QString name = i.value("name").toString().toLower();
            if (name == "lifetimerandom") {
                life0 = number(i.value("min"), 2);
                life1 = number(i.value("max"), life0);
            } else if (name == "sizerandom") {
                size0 = number(i.value("min"), 20);
                size1 = number(i.value("max"), size0);
            } else if (name == "velocityrandom") {
                v0 = numbers(i.value("min"));
                v1 = numbers(i.value("max"));
            } else if (name == "colorrandom") {
                c0 = fraction(numbers(i.value("min")));
                c1 = fraction(numbers(i.value("max")));
            } else if (name == "alpharandom") {
                alpha0 = number(i.value("min"), 1);
                alpha1 = number(i.value("max"), alpha0);
            } else {
                note(tr("Particle initializer %1 is ignored.").arg(name));
            }
        }
        for (const QJsonValue &v : json.value("operator").toArray()) {
            const QJsonObject o = v.toObject();
            const QString name = o.value("name").toString().toLower();
            if (name == "movement") {
                gravity = numbers(o.value("gravity"));
                drag = number(o.value("drag"));
            } else if (name == "alphafade") {
                fadeIn = number(o.value("fadeintime"), 0.1);
                fadeOut = number(o.value("fadeouttime"), 0.3);
            } else if (name == "sizechange") {
                sizeStart = number(o.value("startvalue"), 1);
                sizeEnd = number(o.value("endvalue"), 1);
            } else {
                note(tr("Particle operator %1 is ignored.").arg(name));
            }
        }
        const double sizeFactor = qMax(0.05, number(override_.value("size"), 1.0)) * scale;
        out.insert("lifetime", toArray({life0, life1}, 2));
        out.insert("size", toArray({size0 * sizeFactor, size1 * sizeFactor}, 2));
        const double speed = qMax(0.0, number(override_.value("speed"), 1.0));
        out.insert("velocityMin", toArray({v0.value(0) * speed, v0.value(1) * speed}, 2));
        out.insert("velocityMax", toArray({v1.value(0) * speed, v1.value(1) * speed}, 2));
        out.insert("colorMin", toArray(c0, 3, 1.0));
        out.insert("colorMax", toArray(c1, 3, 1.0));
        out.insert("alpha", toArray({alpha0, alpha1}, 2));
        out.insert("gravity", toArray(gravity, 2));
        out.insert("drag", drag);
        out.insert("fadeIn", fadeIn);
        out.insert("fadeOut", fadeOut);
        out.insert("sizeStart", sizeStart);
        out.insert("sizeEnd", sizeEnd);
        *ok = true;
        return out;
    }
};

} // namespace

bool convertScene(const FileSource &source, const QString &sceneFile, const QString &targetDir, SceneReport *reportOut,
                  QString *error)
{
    SceneReport localReport;
    SceneReport *report = reportOut ? reportOut : &localReport;
    *report = {};
    const auto fail = [&](const QString &message) {
        if (error)
            *error = message;
        return false;
    };
    QString readError;
    const QByteArray raw = source.read(sceneFile, &readError);
    if (raw.isEmpty())
        return fail(tr("The scene description %1 is missing or unreadable.").arg(sceneFile));
    const QJsonObject scene = parseObject(raw);
    if (scene.isEmpty())
        return fail(tr("The scene description is damaged (it is not valid JSON)."));

    QDir().mkpath(targetDir);
    Converter c{source, targetDir, report, {}, 600LL << 20, 0, {}};
    const QJsonObject general = scene.value("general").toObject();
    const QJsonObject projection = general.value("orthogonalprojection").toObject();
    const int width = qBound(64, int(projection.value("width").toDouble(1920)), 16384);
    const int height = qBound(64, int(projection.value("height").toDouble(1080)), 16384);
    QList<double> clear = numbers(general.value("clearcolor"));
    while (clear.size() < 3)
        clear << 0.0;

    QJsonObject out{{"version", 1}, {"width", width}, {"height", height}, {"clearColor", toArray(clear, 3)}};
    out.insert("parallax", QJsonObject{{"enabled", general.value("cameraparallax").toBool(false)},
                                       {"amount", number(general.value("cameraparallaxamount"), 0.5)},
                                       {"mouse", number(general.value("cameraparallaxmouseinfluence"), 1.0)}});
    if (general.value("bloom").toBool(false))
        c.unsupported(tr("Bloom"));
    if (general.value("hdr").toBool(false))
        c.note(tr("HDR is shown with normal brightness."));

    QHash<qint64, QTransform> worlds;
    QJsonArray layers;
    const QJsonArray objects = scene.value("objects").toArray();
    if (objects.size() > 5000)
        return fail(tr("The scene has too many objects."));
    int skippedModels = 0;
    bool scripted = false;
    for (const QJsonValue &value : objects) {
        const QJsonObject object = value.toObject();
        scripted |= QJsonDocument(object).toJson(QJsonDocument::Compact).contains("\"script\"");
        const qint64 id = qint64(object.value("id").toDouble(-1));
        const QList<double> origin = numbers(object.value("origin"));
        QList<double> scale = numbers(object.value("scale"));
        const QList<double> angles = numbers(object.value("angles"));
        const double ox = origin.value(0), oy = origin.value(1);
        const double angle = angles.value(2);
        QTransform local;
        local.translate(ox, oy);
        local.rotate(angle);
        local.scale(scale.value(0, 1.0), scale.size() > 1 ? scale.value(1) : scale.value(0, 1.0));
        QTransform world = local;
        const qint64 parent = qint64(object.value("parent").toDouble(-1));
        if (parent >= 0 && worlds.contains(parent))
            world = local * worlds.value(parent);
        if (id >= 0)
            worlds.insert(id, world);

        const bool constantlyHidden = object.value("visible").isBool() && !object.value("visible").toBool();
        const QString visibleProperty = boundProperty(object.value("visible"));
        if (constantlyHidden && visibleProperty.isEmpty())
            continue;

        QJsonObject layer;
        layer.insert("name", object.value("name").toString().left(60));
        if (object.contains("image")) {
            const QString modelFile = object.value("image").toString();
            const QJsonObject model = parseObject(source.read(modelFile, nullptr));
            if (model.isEmpty()) {
                c.unsupported(tr("Image layer %1 could not be read").arg(object.value("name").toString().left(40)));
                continue;
            }
            const Converter::Material mat = c.material(model.value("material").toString());
            QSize size;
            const QString file = c.texture(mat.texture, &size);
            if (file.isEmpty())
                continue;
            QList<double> objectSize = numbers(object.value("size"));
            double w = objectSize.value(0), h = objectSize.value(1);
            if (w <= 0 || h <= 0) {
                w = model.value("width").toDouble(size.width());
                h = model.value("height").toDouble(size.height());
            }
            layer.insert("kind", "image");
            layer.insert("texture", file);
            layer.insert("size", QJsonArray{w, h});
            layer.insert("blend", mat.blending);
            layer.insert("effects", c.effects(object));
            if (model.contains("puppet"))
                c.unsupported(tr("Puppet warp animation"));
            ++report->layers;
        } else if (object.contains("particle")) {
            bool ok = false;
            const QJsonObject system = c.particle(object.value("particle").toString(), object, object.value("instanceoverride").toObject(), &ok);
            if (!ok) {
                c.unsupported(tr("A particle system could not be converted"));
                continue;
            }
            layer.insert("kind", "particle");
            layer.insert("particle", system);
            ++report->particles;
        } else if (object.contains("model")) {
            ++skippedModels;
            continue;
        } else if (object.contains("sound")) {
            c.unsupported(tr("Sound objects"));
            continue;
        } else if (object.contains("light")) {
            c.unsupported(tr("Lights"));
            continue;
        } else {
            continue;
        }
        layer.insert("matrix", QJsonArray{world.m11(), world.m12(), world.m21(), world.m22(), world.dx(), world.dy()});
        layer.insert("alpha", number(object.value("alpha"), 1.0));
        QList<double> color = numbers(object.value("color"));
        layer.insert("color", toArray(color.isEmpty() ? QList<double>{1, 1, 1} : color, 3, 1.0));
        layer.insert("visible", !constantlyHidden);
        const QList<double> depth = numbers(object.value("parallaxDepth"));
        layer.insert("depth", toArray(depth.isEmpty() ? QList<double>{1, 1} : depth, 2, 1.0));
        QJsonObject bindings;
        if (!visibleProperty.isEmpty())
            bindings.insert("visible", visibleProperty);
        if (const QString p = boundProperty(object.value("alpha")); !p.isEmpty())
            bindings.insert("alpha", p);
        if (const QString p = boundProperty(object.value("color")); !p.isEmpty())
            bindings.insert("color", p);
        layer.insert("bindings", bindings);
        if (object.contains("origin") && !numbers(object.value("origin")).isEmpty() && qAbs(angles.value(0)) + qAbs(angles.value(1)) > 0.01)
            c.note(tr("Tilted layers are drawn flat."));
        layers.append(layer);
    }
    if (skippedModels > 0)
        c.unsupported(tr("3D models (%1 objects)").arg(skippedModels));
    if (scripted)
        c.unsupported(tr("SceneScript (scripts are never run; their values stay at the defaults)"));
    if (layers.isEmpty()) {
        if (skippedModels > 0)
            return fail(tr("This is a 3D scene. Only 2D scenes with image and particle layers are supported so far."));
        return fail(tr("The scene has nothing which can be shown (no usable image or particle layers).") + ' '
                    + report->unsupported.join(QStringLiteral("; ")));
    }
    out.insert("layers", layers);
    QFile file(targetDir + "/scene.woss.json");
    if (!file.open(QIODevice::WriteOnly) || file.write(QJsonDocument(out).toJson(QJsonDocument::Compact)) < 0)
        return fail(tr("The converted scene could not be written."));
    return true;
}

} // namespace woss::scene
