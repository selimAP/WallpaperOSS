#pragma once

#include <QElapsedTimer>
#include <QObject>
#include <QTimer>
#include <qqmlintegration.h>

/// Drives animations at a fixed frame rate. Nothing is redrawn while it is stopped.
class FrameClock : public QObject
{
    Q_OBJECT
    QML_ELEMENT
    Q_PROPERTY(int fps READ fps WRITE setFps NOTIFY fpsChanged)
    Q_PROPERTY(bool running READ running WRITE setRunning NOTIFY runningChanged)
    Q_PROPERTY(double speed MEMBER m_speed NOTIFY speedChanged)
    Q_PROPERTY(double time READ time WRITE setTime NOTIFY tick)

public:
    explicit FrameClock(QObject *parent = nullptr);

    int fps() const { return m_fps; }
    void setFps(int fps);
    bool running() const { return m_timer.isActive(); }
    void setRunning(bool running);
    double time() const { return m_time; }
    void setTime(double time);

signals:
    void fpsChanged();
    void runningChanged();
    void speedChanged();
    void tick();

private:
    void advance();

    QTimer m_timer;
    QElapsedTimer m_elapsed;
    int m_fps = 30;
    double m_speed = 1.0;
    double m_time = 0.0;
};
