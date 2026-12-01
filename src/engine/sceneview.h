#pragma once

#include <QHash>
#include <QPointF>
#include <QQuickItem>
#include <QRandomGenerator>
#include <QTransform>
#include <QVariantMap>
#include <qqmlintegration.h>

#include <memory>
#include <vector>

/// Plays a Wallpaper Engine scene which was converted by wallpapeross (scene.woss.json): layers of
/// pictures with blend modes, a handful of effects, particles and mouse parallax. The file is
/// checked and limited while it is read; nothing in it is ever executed.
class SceneView : public QQuickItem
{
    Q_OBJECT
    QML_ELEMENT
    Q_PROPERTY(QString source READ source WRITE setSource NOTIFY sourceChanged)
    Q_PROPERTY(double time READ time WRITE setTime NOTIFY timeChanged)
    Q_PROPERTY(QPointF mouse READ mouse WRITE setMouse NOTIFY mouseChanged)
    Q_PROPERTY(QVariantMap values READ values WRITE setValues NOTIFY valuesChanged)
    Q_PROPERTY(bool animated READ animated NOTIFY loadedChanged)
    Q_PROPERTY(QString error READ error NOTIFY loadedChanged)

public:
    explicit SceneView(QQuickItem *parent = nullptr);
    ~SceneView() override;

    QString source() const { return m_source; }
    void setSource(const QString &source);
    double time() const { return m_time; }
    void setTime(double time);
    QPointF mouse() const { return m_mouse; }
    void setMouse(const QPointF &mouse);
    QVariantMap values() const { return m_values; }
    void setValues(const QVariantMap &values);
    bool animated() const { return m_animated; }
    QString error() const { return m_error; }

    struct Effect {
        int type = 0; // 1 scroll, 2 shake, 3 waves, 4 sway, 5 pulse
        QString mask;
        float p[4] = {0, 0, 0, 0};
        QHash<QString, QString> bindings; // parameter -> user property
    };
    struct ParticleSystem {
        int maxCount = 300;
        double rate = 20;
        QPointF origin, extent;
        double life[2] = {2, 2}, size[2] = {20, 20}, alpha[2] = {1, 1};
        QPointF velocityMin, velocityMax, gravity;
        float colorMin[3] = {1, 1, 1}, colorMax[3] = {1, 1, 1};
        double drag = 0, fadeIn = 0.1, fadeOut = 0.3, sizeStart = 1, sizeEnd = 1;
    };
    struct Particle {
        QPointF position, velocity;
        float age = 0, life = 1, size = 10, alpha = 1;
        float color[3] = {1, 1, 1};
    };
    struct Layer {
        bool particles = false;
        QString texture;
        QSizeF size;
        QTransform world;
        int blend = 0; // 0 normal, 1 additive
        double alpha = 1;
        float color[3] = {1, 1, 1};
        bool visible = true;
        QPointF depth{1, 1};
        QHash<QString, QString> bindings;
        std::vector<Effect> effects;
        ParticleSystem system;
        std::vector<Particle> live;
        double carry = 0;
        QRandomGenerator rng;
    };

protected:
    QSGNode *updatePaintNode(QSGNode *old, UpdatePaintNodeData *) override;
    void geometryChange(const QRectF &now, const QRectF &before) override;
    void releaseResources() override;

signals:
    void sourceChanged();
    void timeChanged();
    void mouseChanged();
    void valuesChanged();
    void loadedChanged();

private:
    void load();
    void step(Layer &layer, double dt);
    void warmUp(Layer &layer);

    QString m_source, m_error, m_directory;
    double m_time = 0, m_lastTime = -1;
    QPointF m_mouse{0.5, 0.5};
    QVariantMap m_values;
    bool m_animated = false, m_structureChanged = true;
    int m_sceneWidth = 1920, m_sceneHeight = 1080;
    float m_clear[3] = {0, 0, 0};
    bool m_parallax = false;
    double m_parallaxAmount = 0.5, m_parallaxMouse = 1.0;
    std::vector<Layer> m_layers;
};
