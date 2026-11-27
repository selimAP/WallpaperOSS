// Standalone wallpaper renderer for compositors with wlr-layer-shell (Hyprland, Sway, river, ...)
// and for X11 window managers. KDE Plasma uses the wallpaper plugin instead.

#include "config.h"
#include "qmlpath.h"

#include <QDir>
#include <QGuiApplication>
#include <QHash>
#include <QLockFile>
#include <QQuickView>
#include <QStandardPaths>
#include <QTextStream>

#ifdef WOSS_HAVE_LAYERSHELL
#include <LayerShellQt/Window>
#endif
#ifdef WOSS_HAVE_XCB
#include <xcb/xcb.h>
#include <cstdlib>
#include <cstring>
#endif

namespace {

enum class Backend { LayerShell, X11, Window };

#ifdef WOSS_HAVE_XCB
void makeDesktopWindow(QQuickView *view)
{
    auto *x11 = qGuiApp->nativeInterface<QNativeInterface::QX11Application>();
    if (!x11)
        return;
    xcb_connection_t *connection = x11->connection();
    const auto atom = [connection](const char *name) {
        auto *reply = xcb_intern_atom_reply(
            connection, xcb_intern_atom(connection, 0, std::strlen(name), name), nullptr);
        const xcb_atom_t result = reply ? reply->atom : XCB_ATOM_NONE;
        std::free(reply);
        return result;
    };
    const xcb_atom_t type = atom("_NET_WM_WINDOW_TYPE");
    const xcb_atom_t desktop = atom("_NET_WM_WINDOW_TYPE_DESKTOP");
    view->create();
    xcb_change_property(connection, XCB_PROP_MODE_REPLACE, static_cast<xcb_window_t>(view->winId()),
                        type, XCB_ATOM_ATOM, 32, 1, &desktop);
    xcb_flush(connection);
}
#endif

QQuickView *createView(QScreen *screen, Backend backend)
{
    auto *view = new QQuickView;
    woss::addEngineImportPath(view->engine());
    view->setTitle("WallpaperOSS");
    view->setColor(Qt::black);
    view->setScreen(screen);
    view->setResizeMode(QQuickView::SizeRootObjectToView);
    view->setGeometry(screen->geometry());

    if (backend == Backend::LayerShell) {
#ifdef WOSS_HAVE_LAYERSHELL
        using LayerShellQt::Window;
        Window *layer = Window::get(view);
        layer->setLayer(Window::LayerBackground);
        layer->setAnchors(Window::Anchors(Window::AnchorTop | Window::AnchorBottom
                                          | Window::AnchorLeft | Window::AnchorRight));
        layer->setExclusiveZone(-1);
        layer->setKeyboardInteractivity(Window::KeyboardInteractivityNone);
        layer->setScope("wallpapeross");
#endif
    } else if (backend == Backend::X11) {
        view->setFlags(Qt::Window | Qt::FramelessWindowHint | Qt::WindowStaysOnBottomHint
                       | Qt::WindowDoesNotAcceptFocus);
#ifdef WOSS_HAVE_XCB
        makeDesktopWindow(view);
#endif
    }

    view->setInitialProperties({{"screenName", screen->name()}});
    view->setSource(QUrl("qrc:/host/Host.qml"));
    if (view->status() != QQuickView::Ready) {
        delete view;
        return nullptr;
    }
    QObject::connect(screen, &QScreen::geometryChanged, view,
                     [view](const QRect &geometry) { view->setGeometry(geometry); });
    view->show();
    return view;
}

} // namespace

int main(int argc, char *argv[])
{
    // One render thread less per screen; frames are timer driven anyway.
    if (!qEnvironmentVariableIsSet("QSG_RENDER_LOOP"))
        qputenv("QSG_RENDER_LOOP", "basic");

    QCoreApplication::setApplicationName("wallpapeross");
    QGuiApplication app(argc, argv);
    QGuiApplication::setDesktopFileName("wallpapeross-daemon");
    app.setQuitOnLastWindowClosed(false);

    QTextStream err(stderr);
    const bool window = app.arguments().contains("--window");
    const bool force = app.arguments().contains("--force");
    const QString desktop = qEnvironmentVariable("XDG_CURRENT_DESKTOP");
    const QString platform = QGuiApplication::platformName();

    Backend backend = Backend::Window;
    if (!window) {
        if (desktop.contains("KDE") && !force) {
            err << "KDE Plasma does not need the daemon: use 'wallpapeross activate'.\n";
            return 2;
        }
        if (platform.startsWith("wayland")) {
#ifdef WOSS_HAVE_LAYERSHELL
            if (desktop.contains("GNOME") && !force) {
                err << "GNOME on Wayland does not support wlr-layer-shell.\n";
                return 2;
            }
            backend = Backend::LayerShell;
#else
            err << "Built without layer-shell-qt; Wayland is not supported.\n";
            return 2;
#endif
        } else if (platform == "xcb") {
#ifdef WOSS_HAVE_XCB
            backend = Backend::X11;
#else
            err << "Built without libxcb; X11 is not supported.\n";
            return 2;
#endif
        } else {
            err << "Platform '" << platform << "' is not supported (for testing: --window).\n";
            return 2;
        }
    }

    QDir().mkpath(woss::configDir());
    const QString runtime = QStandardPaths::writableLocation(QStandardPaths::RuntimeLocation);
    QLockFile lock((runtime.isEmpty() ? woss::configDir() : runtime) + "/wallpapeross-daemon.lock");
    lock.setStaleLockTime(0);
    if (!lock.tryLock()) {
        err << "The daemon is already running.\n";
        return 1;
    }

    QHash<QScreen *, QQuickView *> views;
    const auto add = [&](QScreen *screen) {
        if (backend == Backend::Window && !views.isEmpty())
            return;
        if (QQuickView *view = createView(screen, backend)) {
            if (backend == Backend::Window) {
                view->setGeometry(screen->geometry().x() + 100, screen->geometry().y() + 100, 960, 540);
                QObject::connect(view, &QWindow::visibleChanged, &app, [](bool visible) {
                    if (!visible)
                        QCoreApplication::quit();
                });
            }
            views.insert(screen, view);
        }
    };
    for (QScreen *screen : QGuiApplication::screens())
        add(screen);
    if (views.isEmpty())
        return 1;
    QObject::connect(&app, &QGuiApplication::screenAdded, &app, add);
    QObject::connect(&app, &QGuiApplication::screenRemoved, &app, [&](QScreen *screen) {
        delete views.take(screen);
    });

    const int result = app.exec();
    qDeleteAll(views);
    return result;
}
