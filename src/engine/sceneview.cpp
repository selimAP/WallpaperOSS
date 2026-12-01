#include "sceneview.h"

#include <QDebug>
#include <QDir>
#include <QFile>
#include <QColor>
#include <QFileInfo>
#include <QImage>
#include <QImageReader>
#include <QJsonArray>
#include <QJsonDocument>
#include <QJsonObject>
#include <QQuickWindow>
#include <QSGGeometry>
#include <QSGGeometryNode>
#include <QSGMaterial>
#include <QSGMaterialShader>
#include <QSGTexture>
#include <QUrl>

#include <algorithm>
#include <cmath>
#include <utility>

namespace {

constexpr int maxLayers = 2000;
constexpr int maxParticlesPerLayer = 3000;
constexpr int maxParticlesTotal = 12000;
constexpr qint64 maxSceneFile = 16 << 20;

// ------------------------------------------------------------------ material

class SceneMaterialType;

class SceneMaterial : public QSGMaterial
{
public:
    explicit SceneMaterial(bool additive) : m_additive(additive)
    {
        // The vertices stay in item coordinates and the matrix is applied by the shader, which
        // keeps the scene graph from merging them into batches with another vertex layout.
        setFlag(Blending | RequiresFullMatrix);
    }
    QSGMaterialType *type() const override
    {
        static QSGMaterialType normal, additive;
        return m_additive ? &additive : &normal;
    }
    QSGMaterialShader *createShader(QSGRendererInterface::RenderMode) const override;
    int compare(const QSGMaterial *other) const override
    {
        const auto *o = static_cast<const SceneMaterial *>(other);
        return this == o ? 0 : (this < o ? -1 : 1);
    }

    bool m_additive;
    QSGTexture *texture = nullptr, *mask = nullptr;
    float time = 0;
    float fx[24] = {};
};

class SceneShader : public QSGMaterialShader
{
public:
    SceneShader()
    {
        setShaderFileName(VertexStage, QStringLiteral(":/qt/qml/WallpaperOSS/Engine/scenelayer.vert.qsb"));
        setShaderFileName(FragmentStage, QStringLiteral(":/qt/qml/WallpaperOSS/Engine/scenelayer.frag.qsb"));
        setFlag(UpdatesGraphicsPipelineState);
    }

    bool updateUniformData(RenderState &state, QSGMaterial *newMaterial, QSGMaterial *) override
    {
        QByteArray *buffer = state.uniformData();
        const auto *m = static_cast<SceneMaterial *>(newMaterial);
        if (state.isMatrixDirty())
            std::memcpy(buffer->data(), state.combinedMatrix().constData(), 64);
        if (state.isOpacityDirty()) {
            const float opacity = state.opacity();
            std::memcpy(buffer->data() + 64, &opacity, 4);
        }
        std::memcpy(buffer->data() + 68, &m->time, 4);
        std::memcpy(buffer->data() + 80, m->fx, sizeof m->fx);
        return true;
    }

    void updateSampledImage(RenderState &state, int binding, QSGTexture **texture, QSGMaterial *newMaterial, QSGMaterial *) override
    {
        const auto *m = static_cast<SceneMaterial *>(newMaterial);
        QSGTexture *chosen = binding == 1 ? m->texture : m->mask;
        if (chosen) {
            chosen->commitTextureOperations(state.rhi(), state.resourceUpdateBatch());
            *texture = chosen;
        }
    }

    bool updateGraphicsPipelineState(RenderState &, GraphicsPipelineState *ps, QSGMaterial *newMaterial, QSGMaterial *) override
    {
        const auto *m = static_cast<SceneMaterial *>(newMaterial);
        ps->blendEnable = true;
        ps->srcColor = ps->srcAlpha = GraphicsPipelineState::One;
        ps->dstColor = ps->dstAlpha = m->m_additive ? GraphicsPipelineState::One : GraphicsPipelineState::OneMinusSrcAlpha;
        return true;
    }
};

QSGMaterialShader *SceneMaterial::createShader(QSGRendererInterface::RenderMode) const { return new SceneShader; }

// ------------------------------------------------------------------ nodes

struct Vertex {
    float x, y, u, v, r, g, b, a;
};

QSGGeometry::AttributeSet &attributes()
{
    static QSGGeometry::Attribute list[] = {
        QSGGeometry::Attribute::create(0, 2, QSGGeometry::FloatType, true),
        QSGGeometry::Attribute::create(1, 2, QSGGeometry::FloatType),
        QSGGeometry::Attribute::create(2, 4, QSGGeometry::FloatType),
    };
    static QSGGeometry::AttributeSet set = {3, sizeof(Vertex), list};
    return set;
}

class LayerNode : public QSGGeometryNode
{
public:
    LayerNode(bool additive)
    {
        auto *material = new SceneMaterial(additive);
        setMaterial(material);
        setFlag(OwnsMaterial);
        auto *geometry = new QSGGeometry(attributes(), 4, 6, QSGGeometry::UnsignedShortType);
        geometry->setDrawingMode(QSGGeometry::DrawTriangles);
        setGeometry(geometry);
        setFlag(OwnsGeometry);
    }
    SceneMaterial *scene() const { return static_cast<SceneMaterial *>(material()); }

    void setQuadCount(int quads)
    {
        QSGGeometry *g = geometry();
        if (g->vertexCount() == quads * 4 && m_indexed)
            return;
        m_indexed = true;
        g->allocate(quads * 4, quads * 6);
        quint16 *index = g->indexDataAsUShort();
        for (int i = 0; i < quads; ++i) {
            const quint16 base = quint16(i * 4);
            const quint16 pattern[6] = {base, quint16(base + 1), quint16(base + 2), base, quint16(base + 2), quint16(base + 3)};
            std::memcpy(index + i * 6, pattern, sizeof pattern);
        }
        markDirty(DirtyGeometry);
    }
    Vertex *vertices() { return static_cast<Vertex *>(geometry()->vertexData()); }

private:
    bool m_indexed = false;
};

class SceneRoot : public QSGNode
{
public:
    ~SceneRoot() override
    {
        for (QSGTexture *t : std::as_const(textures))
            delete t;
    }
    QHash<QString, QSGTexture *> textures;
    QSGTexture *white = nullptr;
    std::vector<LayerNode *> nodes;
};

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

double num(const QJsonValue &v, double fallback = 0.0) { return v.isDouble() ? v.toDouble() : fallback; }

} // namespace

// ------------------------------------------------------------------ the item

SceneView::SceneView(QQuickItem *parent) : QQuickItem(parent)
{
    setFlag(ItemHasContents);
    setClip(true);
}

SceneView::~SceneView() = default;

void SceneView::setSource(const QString &source)
{
    if (source == m_source)
        return;
    m_source = source;
    load();
    emit sourceChanged();
}

void SceneView::setTime(double time)
{
    if (time == m_time)
        return;
    m_time = time;
    emit timeChanged();
    if (m_animated)
        update();
}

void SceneView::setMouse(const QPointF &mouse)
{
    if (mouse == m_mouse)
        return;
    m_mouse = mouse;
    emit mouseChanged();
    if (m_parallax)
        update();
}

void SceneView::setValues(const QVariantMap &values)
{
    m_values = values;
    emit valuesChanged();
    update();
}

void SceneView::geometryChange(const QRectF &now, const QRectF &before)
{
    QQuickItem::geometryChange(now, before);
    update();
}

void SceneView::releaseResources()
{
    m_structureChanged = true;
}

void SceneView::load()
{
    m_layers.clear();
    m_error.clear();
    m_animated = false;
    m_structureChanged = true;
    const QString path = QUrl(m_source).isLocalFile() ? QUrl(m_source).toLocalFile() : m_source;
    QFile file(path);
    if (path.isEmpty() || !file.open(QIODevice::ReadOnly) || file.size() > maxSceneFile) {
        m_error = tr("The scene file cannot be read.");
        emit loadedChanged();
        return;
    }
    m_directory = QFileInfo(path).absolutePath();
    const QJsonObject scene = QJsonDocument::fromJson(file.readAll()).object();
    if (scene.value("version").toInt() != 1 || !scene.value("layers").isArray()) {
        m_error = tr("The scene file is damaged or from a newer version.");
        emit loadedChanged();
        return;
    }
    m_sceneWidth = qBound(64, scene.value("width").toInt(1920), 16384);
    m_sceneHeight = qBound(64, scene.value("height").toInt(1080), 16384);
    const QJsonArray clear = scene.value("clearColor").toArray();
    for (int i = 0; i < 3; ++i)
        m_clear[i] = float(qBound(0.0, num(clear.at(i)), 1.0));
    const QJsonObject parallax = scene.value("parallax").toObject();
    m_parallax = parallax.value("enabled").toBool();
    m_parallaxAmount = qBound(0.0, num(parallax.value("amount"), 0.5), 4.0);
    m_parallaxMouse = qBound(0.0, num(parallax.value("mouse"), 1.0), 4.0);

    const QJsonArray layers = scene.value("layers").toArray();
    m_layers.reserve(qMin<qsizetype>(layers.size(), maxLayers));
    quint32 seed = 1;
    int particleBudget = 0;
    for (const QJsonValue &value : layers) {
        if (int(m_layers.size()) >= maxLayers)
            break;
        const QJsonObject o = value.toObject();
        m_layers.emplace_back();
        Layer &l = m_layers.back();
        l.rng.seed(seed++ * 2654435761u);
        l.particles = o.value("kind").toString() == "particle";
        const QJsonArray matrix = o.value("matrix").toArray();
        l.world = QTransform(num(matrix.at(0), 1), num(matrix.at(1)), num(matrix.at(2)), num(matrix.at(3), 1), num(matrix.at(4)), num(matrix.at(5)));
        l.alpha = qBound(0.0, num(o.value("alpha"), 1.0), 1.0);
        const QJsonArray color = o.value("color").toArray();
        for (int i = 0; i < 3; ++i)
            l.color[i] = float(qBound(0.0, num(color.at(i), 1.0), 4.0));
        l.visible = o.value("visible").toBool(true);
        const QJsonArray depth = o.value("depth").toArray();
        l.depth = QPointF(num(depth.at(0), 1), num(depth.at(1), 1));
        const QJsonObject bindings = o.value("bindings").toObject();
        for (auto it = bindings.begin(); it != bindings.end(); ++it)
            l.bindings.insert(it.key(), it.value().toString());
        const QJsonObject system = l.particles ? o.value("particle").toObject() : QJsonObject();
        l.texture = containedFile(m_directory, l.particles ? system.value("texture").toString() : o.value("texture").toString());
        l.blend = (l.particles ? system.value("blend").toString() : o.value("blend").toString()) == "additive" ? 1 : 0;
        if (l.texture.isEmpty()) {
            m_layers.pop_back();
            continue;
        }
        if (!l.particles) {
            const QJsonArray size = o.value("size").toArray();
            l.size = QSizeF(qBound(1.0, num(size.at(0), 100), 65536.0), qBound(1.0, num(size.at(1), 100), 65536.0));
            for (const QJsonValue &e : o.value("effects").toArray()) {
                if (l.effects.size() >= 3)
                    break;
                const QJsonObject eo = e.toObject();
                Effect effect;
                const QString type = eo.value("type").toString();
                static const QHash<QString, int> types{{"scroll", 1}, {"shake", 2}, {"waves", 3}, {"sway", 4}, {"pulse", 5}};
                effect.type = types.value(type, 0);
                if (!effect.type)
                    continue;
                effect.mask = containedFile(m_directory, eo.value("mask").toString());
                const double amount = num(eo.value("amount"));
                switch (effect.type) {
                case 1: effect.p[0] = float(num(eo.value("x"))); effect.p[1] = float(num(eo.value("y"))); break;
                case 2: effect.p[0] = float(amount); effect.p[1] = float(num(eo.value("speed"), 5)); break;
                case 3: effect.p[0] = float(amount); effect.p[1] = float(num(eo.value("speed"), 3));
                        effect.p[2] = float(num(eo.value("scale"), 20)); effect.p[3] = float(num(eo.value("direction"))); break;
                case 4: effect.p[0] = float(amount); effect.p[1] = float(num(eo.value("speed"), 2)); effect.p[2] = float(num(eo.value("phase"), 1)); break;
                case 5: effect.p[0] = float(amount); effect.p[1] = float(num(eo.value("speed"), 2)); break;
                }
                const QJsonObject eb = eo.value("bindings").toObject();
                for (auto it = eb.begin(); it != eb.end(); ++it)
                    effect.bindings.insert(it.key(), it.value().toString());
                l.effects.push_back(effect);
                m_animated = true;
            }
        } else {
            ParticleSystem &s = l.system;
            // all particle systems of a scene together are limited, whatever the file asks for
            s.maxCount = qBound(0, qMin(system.value("maxCount").toInt(300), maxParticlesPerLayer), maxParticlesTotal - particleBudget);
            particleBudget += s.maxCount;
            if (s.maxCount == 0) {
                m_layers.pop_back();
                continue;
            }
            s.rate = qBound(0.0, num(system.value("rate"), 20), 2000.0);
            const auto pair = [&](const char *key, double a, double b) {
                const QJsonArray array = system.value(key).toArray();
                return std::pair<double, double>(num(array.at(0), a), num(array.at(1), b));
            };
            const auto origin = pair("origin", 0, 0), extent = pair("extent", 0, 0);
            s.origin = QPointF(origin.first, origin.second);
            s.extent = QPointF(extent.first, extent.second);
            const auto life = pair("lifetime", 2, 2), size = pair("size", 20, 20), alpha = pair("alpha", 1, 1);
            s.life[0] = qBound(0.05, life.first, 120.0); s.life[1] = qBound(s.life[0], life.second, 120.0);
            s.size[0] = qBound(0.5, size.first, 4000.0); s.size[1] = qBound(s.size[0], size.second, 4000.0);
            s.alpha[0] = qBound(0.0, alpha.first, 1.0); s.alpha[1] = qBound(s.alpha[0], alpha.second, 1.0);
            const auto vmin = pair("velocityMin", 0, 0), vmax = pair("velocityMax", 0, 0), gravity = pair("gravity", 0, 0);
            s.velocityMin = QPointF(vmin.first, vmin.second);
            s.velocityMax = QPointF(vmax.first, vmax.second);
            s.gravity = QPointF(gravity.first, gravity.second);
            const QJsonArray cmin = system.value("colorMin").toArray(), cmax = system.value("colorMax").toArray();
            for (int i = 0; i < 3; ++i) {
                s.colorMin[i] = float(qBound(0.0, num(cmin.at(i), 1), 1.0));
                s.colorMax[i] = float(qBound(0.0, num(cmax.at(i), 1), 1.0));
            }
            s.drag = qBound(0.0, num(system.value("drag")), 50.0);
            s.fadeIn = qBound(0.0, num(system.value("fadeIn"), 0.1), 1.0);
            s.fadeOut = qBound(0.0, num(system.value("fadeOut"), 0.3), 1.0);
            s.sizeStart = qBound(0.0, num(system.value("sizeStart"), 1), 20.0);
            s.sizeEnd = qBound(0.0, num(system.value("sizeEnd"), 1), 20.0);
            warmUp(l);
            m_animated = true;
        }
    }
    if (m_parallax)
        m_animated = true;
    if (m_layers.empty())
        m_error = tr("The scene contains nothing which can be shown.");
    emit loadedChanged();
}

void SceneView::warmUp(Layer &layer)
{
    for (int i = 0; i < 40; ++i)
        step(layer, 0.25);
}

void SceneView::step(Layer &l, double dt)
{
    const ParticleSystem &s = l.system;
    auto &live = l.live;
    for (auto &p : live) {
        p.age += float(dt);
        const double keep = std::exp(-s.drag * dt);
        p.velocity = QPointF(p.velocity.x() * keep + s.gravity.x() * dt, p.velocity.y() * keep + s.gravity.y() * dt);
        p.position += p.velocity * dt;
    }
    live.erase(std::remove_if(live.begin(), live.end(), [](const Particle &p) { return p.age >= p.life; }), live.end());
    l.carry += s.rate * dt;
    const auto between = [&](double a, double b) { return a + (b - a) * l.rng.generateDouble(); };
    while (l.carry >= 1.0) {
        l.carry -= 1.0;
        if (int(live.size()) >= s.maxCount)
            continue;
        Particle p;
        p.position = QPointF(s.origin.x() + between(-s.extent.x(), s.extent.x()), s.origin.y() + between(-s.extent.y(), s.extent.y()));
        p.velocity = QPointF(between(s.velocityMin.x(), s.velocityMax.x()), between(s.velocityMin.y(), s.velocityMax.y()));
        p.life = float(between(s.life[0], s.life[1]));
        p.size = float(between(s.size[0], s.size[1]));
        p.alpha = float(between(s.alpha[0], s.alpha[1]));
        const double t = l.rng.generateDouble();
        for (int i = 0; i < 3; ++i)
            p.color[i] = float(s.colorMin[i] + (s.colorMax[i] - s.colorMin[i]) * t);
        live.push_back(p);
    }
}

QSGNode *SceneView::updatePaintNode(QSGNode *old, UpdatePaintNodeData *)
{
    auto *root = static_cast<SceneRoot *>(old);
    if (m_layers.empty() || width() <= 0 || height() <= 0 || !window()) {
        delete root;
        return nullptr;
    }
    if (root && m_structureChanged) {
        delete root;
        root = nullptr;
    }
    if (!root) {
        root = new SceneRoot;
        QImage white(1, 1, QImage::Format_ARGB32_Premultiplied);
        white.fill(Qt::white);
        root->white = window()->createTextureFromImage(white);
        // Load every picture once; images are freed as soon as the texture exists.
        for (const Layer &layer : m_layers) {
            QStringList files{layer.texture};
            for (const Effect &e : layer.effects)
                if (!e.mask.isEmpty())
                    files << e.mask;
            for (const QString &file : std::as_const(files)) {
                if (root->textures.contains(file))
                    continue;
                QImageReader reader(file);
                reader.setAllocationLimit(512);
                const QImage image = reader.read();
                QSGTexture *texture = image.isNull() ? nullptr : window()->createTextureFromImage(image);
                if (texture) {
                    texture->setFiltering(QSGTexture::Linear);
                    texture->setHorizontalWrapMode(QSGTexture::Repeat);
                    texture->setVerticalWrapMode(QSGTexture::Repeat);
                }
                root->textures.insert(file, texture);
            }
        }
        for (const Layer &layer : m_layers) {
            auto *node = new LayerNode(layer.blend == 1);
            node->scene()->texture = root->textures.value(layer.texture);
            node->scene()->mask = root->white;
            for (const Effect &e : layer.effects)
                if (!e.mask.isEmpty() && root->textures.value(e.mask)) {
                    node->scene()->mask = root->textures.value(e.mask);
                    break;
                }
            root->nodes.push_back(node);
            root->appendChildNode(node);
        }
        m_structureChanged = false;
    }

    const double dt = m_lastTime < 0 ? 0.0 : qBound(0.0, m_time - m_lastTime, 0.2);
    m_lastTime = m_time;
    const double scale = qMax(width() / m_sceneWidth, height() / m_sceneHeight);
    const auto toItem = [&](const QPointF &scene, const QPointF &shift) {
        return QPointF(width() / 2 + (scene.x() - m_sceneWidth / 2.0) * scale + shift.x(),
                       height() / 2 + (m_sceneHeight / 2.0 - scene.y()) * scale + shift.y());
    };
    const auto boundValue = [&](const QHash<QString, QString> &bindings, const char *key) -> QVariant {
        const auto it = bindings.constFind(key);
        if (it == bindings.constEnd())
            return {};
        return m_values.value(it.value());
    };

    for (size_t i = 0; i < m_layers.size(); ++i) {
        Layer &l = m_layers[i];
        LayerNode *node = root->nodes[i];
        bool visible = l.visible;
        double alpha = l.alpha;
        float color[3] = {l.color[0], l.color[1], l.color[2]};
        if (const QVariant v = boundValue(l.bindings, "visible"); v.isValid())
            visible = v.typeId() == QMetaType::Bool ? v.toBool() : v.toDouble() != 0.0;
        if (const QVariant v = boundValue(l.bindings, "alpha"); v.isValid())
            alpha = qBound(0.0, v.toDouble(), 1.0);
        if (const QVariant v = boundValue(l.bindings, "color"); v.isValid()) {
            const QColor c(v.toString());
            if (c.isValid()) {
                color[0] = float(c.redF());
                color[1] = float(c.greenF());
                color[2] = float(c.blueF());
            }
        }
        node->setFlag(QSGNode::UsePreprocess, false);
        if (!visible || !node->scene()->texture) {
            node->setQuadCount(1);
            Vertex *v = node->vertices();
            for (int k = 0; k < 4; ++k)
                v[k] = {0, 0, 0, 0, 0, 0, 0, 0};
            node->markDirty(QSGNode::DirtyGeometry);
            continue;
        }
        QPointF shift;
        if (m_parallax) {
            const double k = m_parallaxAmount * m_parallaxMouse * m_sceneWidth * scale * 0.05;
            shift = QPointF(-(m_mouse.x() - 0.5) * k * l.depth.x(), (m_mouse.y() - 0.5) * k * l.depth.y());
        }
        if (!l.particles) {
            node->setQuadCount(1);
            Vertex *v = node->vertices();
            const QPointF corner[4] = {{-l.size.width() / 2, l.size.height() / 2}, {l.size.width() / 2, l.size.height() / 2},
                                       {l.size.width() / 2, -l.size.height() / 2}, {-l.size.width() / 2, -l.size.height() / 2}};
            const float uv[4][2] = {{0, 0}, {1, 0}, {1, 1}, {0, 1}};
            const float r = float(color[0] * alpha), g = float(color[1] * alpha), b = float(color[2] * alpha), a = float(alpha);
            for (int k = 0; k < 4; ++k) {
                const QPointF p = toItem(l.world.map(corner[k]), shift);
                v[k] = {float(p.x()), float(p.y()), uv[k][0], uv[k][1], r, g, b, a};
            }
            SceneMaterial *m = node->scene();
            m->time = float(m_time);
            std::fill(std::begin(m->fx), std::end(m->fx), 0.f);
            for (size_t e = 0; e < l.effects.size(); ++e) {
                const Effect &fx = l.effects[e];
                float p[4] = {fx.p[0], fx.p[1], fx.p[2], fx.p[3]};
                static const char *names[4] = {"x", "speed", "scale", "direction"};
                Q_UNUSED(names)
                for (auto it = fx.bindings.constBegin(); it != fx.bindings.constEnd(); ++it) {
                    const QVariant bound = m_values.value(it.value());
                    if (!bound.isValid())
                        continue;
                    const double value = bound.toDouble();
                    if (it.key() == "speed")
                        p[1] = float(value);
                    else if (it.key() == "strength" || it.key() == "amount")
                        p[0] = float(value * 0.05);
                }
                float *dst = m->fx + e * 8;
                dst[0] = float(fx.type);
                dst[1] = fx.mask.isEmpty() ? 0.f : 1.f;
                dst[2] = p[0];
                dst[3] = p[1];
                dst[4] = p[2];
                dst[5] = p[3];
            }
        } else {
            step(l, dt);
            const int count = int(l.live.size());
            node->setQuadCount(qMax(count, 1));
            Vertex *v = node->vertices();
            const ParticleSystem &s = l.system;
            for (int n = 0; n < count; ++n) {
                const Particle &p = l.live[size_t(n)];
                const double life = p.age / p.life;
                double fade = 1.0;
                if (s.fadeIn > 0 && life < s.fadeIn)
                    fade = life / s.fadeIn;
                if (s.fadeOut > 0 && life > 1.0 - s.fadeOut)
                    fade = qMin(fade, (1.0 - life) / s.fadeOut);
                const double size = p.size * (s.sizeStart + (s.sizeEnd - s.sizeStart) * life);
                const double a = p.alpha * fade * alpha;
                const QPointF centre = l.world.map(p.position);
                const double half = size * 0.5;
                const QPointF corner[4] = {{-half, half}, {half, half}, {half, -half}, {-half, -half}};
                const float uv[4][2] = {{0, 0}, {1, 0}, {1, 1}, {0, 1}};
                for (int k = 0; k < 4; ++k) {
                    const QPointF q = toItem(centre + corner[k] * l.world.m11(), shift);
                    v[n * 4 + k] = {float(q.x()), float(q.y()), uv[k][0], uv[k][1], float(p.color[0] * color[0] * a),
                                    float(p.color[1] * color[1] * a), float(p.color[2] * color[2] * a), float(a)};
                }
            }
            if (count == 0)
                for (int k = 0; k < 4; ++k)
                    v[k] = {0, 0, 0, 0, 0, 0, 0, 0};
            node->scene()->time = float(m_time);
            std::fill(std::begin(node->scene()->fx), std::end(node->scene()->fx), 0.f);
        }
        node->markDirty(QSGNode::DirtyGeometry | QSGNode::DirtyMaterial);
    }
    return root;
}
