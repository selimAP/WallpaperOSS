// Developer tool: renders one frame of a wallpaper offscreen into an image file.
//   woss-render <id> <image> [width height time [mouseX mouseY]]
// With WOSS_BENCH=<frames> it also prints the average GPU time of a frame in milliseconds.
// With WOSS_SEQUENCE=<frames> it saves consecutive frames, 1/WOSS_FPS seconds apart (default 30),
// as <image> with "%1" replaced by the frame number, starting at <time>.
// Also works for QML files:  woss-render --qml <file.qml> <image> [width height]

#include "qmlpath.h"

#include <QElapsedTimer>
#include <QGuiApplication>
#include <QEventLoop>
#include <QImage>
#include <QQmlComponent>
#include <QQmlEngine>
#include <QQuickItem>
#include <QQuickRenderControl>
#include <QQuickRenderTarget>
#include <QQuickWindow>
#include <QTimer>
#include <rhi/qrhi.h>

#include <memory>

int main(int argc, char *argv[])
{
#ifdef Q_OS_MACOS
    // Offscreen with the GPU scene graph: works without a connected display.
    qputenv("QT_QPA_PLATFORM", "offscreen");
    qputenv("QT_QUICK_BACKEND", "rhi");
    QQuickWindow::setGraphicsApi(QSGRendererInterface::Metal);
#endif
    QGuiApplication app(argc, argv);
    QStringList arguments = app.arguments().mid(1);
    const bool qml = arguments.value(0) == "--qml";
    if (qml)
        arguments.removeFirst();
    if (arguments.size() < 2) {
        qWarning("usage: woss-render [--qml] <id|file> <image> [width height time [mouseX mouseY]]");
        return 1;
    }
    const QSize size(arguments.value(2, "960").toInt(), arguments.value(3, "540").toInt());

    QQuickRenderControl control;
    QQuickWindow window(&control);
    window.setGeometry(0, 0, size.width(), size.height());
    window.contentItem()->setSize(size);
    window.setColor(Qt::black);
    if (!control.initialize()) {
        qWarning("no graphics device");
        return 1;
    }
    QRhi *rhi = control.rhi();
    std::unique_ptr<QRhiTexture> texture(rhi->newTexture(
        QRhiTexture::RGBA8, size, 1, QRhiTexture::RenderTarget | QRhiTexture::UsedAsTransferSource));
    std::unique_ptr<QRhiRenderBuffer> depth(rhi->newRenderBuffer(QRhiRenderBuffer::DepthStencil, size));
    if (!texture->create() || !depth->create())
        return 1;
    QRhiTextureRenderTargetDescription description{QRhiColorAttachment(texture.get())};
    description.setDepthStencilBuffer(depth.get());
    std::unique_ptr<QRhiTextureRenderTarget> target(rhi->newTextureRenderTarget(description));
    std::unique_ptr<QRhiRenderPassDescriptor> pass(target->newCompatibleRenderPassDescriptor());
    target->setRenderPassDescriptor(pass.get());
    if (!target->create())
        return 1;
    window.setRenderTarget(QQuickRenderTarget::fromRhiRenderTarget(target.get()));

    QQmlEngine engine;
    woss::addEngineImportPath(&engine);
    QQmlComponent component(&engine);
    if (qml)
        component.loadUrl(QUrl::fromLocalFile(arguments[0]));
    else
        component.setData("import WallpaperOSS.Engine\n"
                          "WallpaperView { demoAudio: true; allowAnimation: false }",
                          QUrl::fromLocalFile("/woss-render.qml"));
    std::unique_ptr<QObject> object(component.createWithInitialProperties(
        qml ? QVariantMap() : QVariantMap{{"previewId", arguments[0]}}));
    auto *item = qobject_cast<QQuickItem *>(object.get());
    if (!item) {
        qWarning().noquote() << component.errorString();
        return 1;
    }
    item->setParentItem(window.contentItem());
    item->setSize(size);
    if (!qml)
        item->setProperty("time", arguments.value(4, "23").toDouble());

    if (!qml && arguments.size() > 6) // pointer position, 0..1 with y pointing up
        item->setProperty("mouse", QPointF(arguments[5].toDouble(), arguments[6].toDouble()));

    QImage image;
    const int benchFrames = qEnvironmentVariableIntValue("WOSS_BENCH");
    QElapsedTimer stopwatch;
    const auto draw = [&] {
        control.polishItems();
        control.beginFrame();
        control.sync();
        control.render();
        QRhiReadbackResult result;
        QRhiResourceUpdateBatch *batch = rhi->nextResourceUpdateBatch();
        batch->readBackTexture(QRhiReadbackDescription(texture.get()), &result);
        control.commandBuffer()->resourceUpdate(batch);
        control.endFrame(); // offscreen frames complete the readback here
        const QImage view(reinterpret_cast<const uchar *>(result.data.constData()), result.pixelSize.width(),
                          result.pixelSize.height(), QImage::Format_RGBA8888_Premultiplied);
        image = rhi->isYUpInFramebuffer() ? view.flipped() : view.copy();
    };
    for (int frame = 0; frame < 60 + benchFrames; ++frame) {
        if (frame < 60) {
            QEventLoop wait; // a real event loop, so images and videos can load
            QTimer::singleShot(frame < 40 ? 25 : 1, &wait, &QEventLoop::quit);
            wait.exec();
        } else {
            if (frame == 60)
                stopwatch.start();
            item->setProperty("time", arguments.value(4, "23").toDouble() + (frame - 59) / 30.0);
        }
        draw();
    }
    const int sequence = qEnvironmentVariableIntValue("WOSS_SEQUENCE");
    const int fps = qEnvironmentVariableIntValue("WOSS_FPS") > 0 ? qEnvironmentVariableIntValue("WOSS_FPS") : 30;
    for (int frame = 0; frame < sequence; ++frame) {
        item->setProperty("time", arguments.value(4, "23").toDouble() + frame / double(fps));
        draw();
        if (!image.save(arguments[1].arg(frame, 4, 10, QLatin1Char('0')), nullptr, 88))
            return 1;
    }
    if (sequence > 0)
        return 0;
    if (benchFrames > 0)
        printf("BENCH %.3f\n", stopwatch.nsecsElapsed() / 1e6 / benchFrames);
    object.reset();
    return image.save(arguments[1], nullptr, 88) ? 0 : 1;
}
