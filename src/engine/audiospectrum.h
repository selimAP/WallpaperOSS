#pragma once

#include <QObject>
#include <QVector4D>
#include <qqmlintegration.h>

#include <array>
#include <memory>

class AudioCapture;

/// 16 frequency bands of what is currently playing (the output monitor, never the microphone).
/// Capture only runs while `active` is true.
class AudioSpectrum : public QObject
{
    Q_OBJECT
    QML_ELEMENT
    Q_PROPERTY(bool active READ active WRITE setActive NOTIFY activeChanged)
    Q_PROPERTY(bool demo MEMBER m_demo NOTIFY demoChanged)
    Q_PROPERTY(bool available READ available CONSTANT)
    Q_PROPERTY(QVector4D bands0 READ bands0 NOTIFY bandsChanged)
    Q_PROPERTY(QVector4D bands1 READ bands1 NOTIFY bandsChanged)
    Q_PROPERTY(QVector4D bands2 READ bands2 NOTIFY bandsChanged)
    Q_PROPERTY(QVector4D bands3 READ bands3 NOTIFY bandsChanged)

public:
    explicit AudioSpectrum(QObject *parent = nullptr);
    ~AudioSpectrum() override;

    bool active() const { return m_active; }
    void setActive(bool active);
    bool available() const;
    QVector4D bands0() const { return group(0); }
    QVector4D bands1() const { return group(4); }
    QVector4D bands2() const { return group(8); }
    QVector4D bands3() const { return group(12); }

    /// Recomputes the bands; call once per rendered frame.
    Q_INVOKABLE void update(double time);

signals:
    void activeChanged();
    void demoChanged();
    void bandsChanged();

private:
    QVector4D group(int i) const { return {m_bands[i], m_bands[i + 1], m_bands[i + 2], m_bands[i + 3]}; }

    std::shared_ptr<AudioCapture> m_capture;
    std::array<float, 16> m_bands{};
    bool m_active = false;
    bool m_demo = false;
};
