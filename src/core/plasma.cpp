#include "plasma.h"

#include <QCoreApplication>

#ifdef WOSS_HAVE_DBUS
#include <QDBusConnection>
#include <QDBusMessage>
#endif

namespace woss {

QString activateOnPlasma()
{
#ifdef WOSS_HAVE_DBUS
    QDBusMessage message = QDBusMessage::createMethodCall(
        QStringLiteral("org.kde.plasmashell"), QStringLiteral("/PlasmaShell"),
        QStringLiteral("org.kde.PlasmaShell"), QStringLiteral("evaluateScript"));
    message << QStringLiteral(
        "desktops().forEach(function (d) { d.wallpaperPlugin = 'org.wallpapeross.wallpaper'; });");
    const QDBusMessage reply = QDBusConnection::sessionBus().call(message, QDBus::Block, 5000);
    if (reply.type() == QDBusMessage::ErrorMessage)
        return QCoreApplication::translate("Plasma", "Could not reach Plasma: %1")
            .arg(reply.errorMessage());
    return {};
#else
    return QCoreApplication::translate("Plasma", "This build has no DBus support.");
#endif
}

} // namespace woss
