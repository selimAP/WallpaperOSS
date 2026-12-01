#include "frameclock.h"

#include <algorithm>
#include <cmath>

// Shader time is a 32 bit float. Wrapping keeps it precise on machines that run for weeks.
static constexpr double wrapSeconds = 6283.185307179586;

FrameClock::FrameClock(QObject *parent) : QObject(parent)
{
    m_timer.setTimerType(Qt::PreciseTimer);
    m_timer.setInterval(1000 / m_fps);
    connect(&m_timer, &QTimer::timeout, this, &FrameClock::advance);
}

void FrameClock::setFps(int fps)
{
    fps = std::clamp(fps, 1, 144);
    if (fps == m_fps)
        return;
    m_fps = fps;
    m_timer.setInterval(1000 / fps);
    emit fpsChanged();
}

void FrameClock::setRunning(bool running)
{
    if (running == m_timer.isActive())
        return;
    if (running) {
        m_elapsed.start();
        m_timer.start();
    } else {
        m_timer.stop();
    }
    emit runningChanged();
}

void FrameClock::setTime(double time)
{
    m_time = time;
    emit tick();
}

void FrameClock::advance()
{
    // Timers fire a little early or late. Moving the picture by those irregular amounts looks like
    // stutter, so a tick close to its turn advances by exactly one frame.
    const double elapsed = m_elapsed.restart() / 1000.0;
    const double frame = 1.0 / m_fps;
    // Clamp larger steps so a suspended machine does not make the animation jump.
    const double step = std::abs(elapsed - frame) < frame * 0.4 ? frame : std::min(elapsed, 0.25);
    m_time = std::fmod(m_time + step * m_speed, wrapSeconds);
    emit tick();
}
