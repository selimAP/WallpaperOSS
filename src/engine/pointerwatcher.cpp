#include "pointerwatcher.h"

#include <QMouseEvent>
#include <QQuickWindow>

PointerWatcher::PointerWatcher(QQuickItem *parent) : QQuickItem(parent)
{
    connect(this, &QQuickItem::enabledChanged, this, [this] {
        if (!isEnabled())
            update(m_position, false);
    });
}

void PointerWatcher::itemChange(ItemChange change, const ItemChangeData &data)
{
    if (change == ItemSceneChange)
        watch(data.window);
    QQuickItem::itemChange(change, data);
}

void PointerWatcher::watch(QQuickWindow *window)
{
    if (m_window == window)
        return;
    if (m_window)
        m_window->removeEventFilter(this);
    m_window = window;
    if (m_window)
        m_window->installEventFilter(this);
    update(m_position, false);
}

bool PointerWatcher::eventFilter(QObject *watched, QEvent *event)
{
    if (watched == m_window && isEnabled()) {
        if (event->type() == QEvent::MouseMove) {
            const QPointF local = mapFromScene(static_cast<QMouseEvent *>(event)->scenePosition());
            update(local, contains(local));
        } else if (event->type() == QEvent::Leave) {
            update(m_position, false);
        }
    }
    return false;
}

void PointerWatcher::update(const QPointF &position, bool inside)
{
    if (position == m_position && inside == m_inside)
        return;
    m_position = position;
    m_inside = inside;
    emit moved();
}
