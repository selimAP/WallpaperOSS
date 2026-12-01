#pragma once

#include <QPointF>
#include <QPointer>
#include <QQuickItem>
#include <qqmlintegration.h>

class QQuickWindow;

/// Follows the pointer over this item by watching the window's events. Unlike a HoverHandler it
/// also works when other items cover this one, as the desktop's icon view does on Plasma.
/// It only observes and never consumes an event.
class PointerWatcher : public QQuickItem
{
    Q_OBJECT
    QML_ELEMENT
    Q_PROPERTY(bool inside READ inside NOTIFY moved)
    Q_PROPERTY(QPointF position READ position NOTIFY moved)

public:
    explicit PointerWatcher(QQuickItem *parent = nullptr);

    bool inside() const { return m_inside; }
    QPointF position() const { return m_position; }

    bool eventFilter(QObject *watched, QEvent *event) override;

signals:
    void moved();

protected:
    void itemChange(ItemChange change, const ItemChangeData &data) override;

private:
    void watch(QQuickWindow *window);
    void update(const QPointF &position, bool inside);

    QPointer<QQuickWindow> m_window;
    QPointF m_position;
    bool m_inside = false;
};
