import QtQuick
import QtWebEngine

// Compatible with Wallpaper Engine's web wallpapers (user properties).
Item {
    id: root
    required property var slot
    readonly property bool animated: false
    readonly property var ctl: slot.view_.controller
    readonly property bool play: !ctl.paused && slot.view_.allowAnimation

    function weValue(property, value) {
        if (property.type !== "color")
            return value
        const c = Qt.color(value)
        return c.r + " " + c.g + " " + c.b
    }

    function pushProperties() {
        if (!slot.info || web.loading)
            return
        const payload = {}
        for (const property of slot.info.properties) {
            if (!property.key.startsWith("_"))
                payload[property.key] = { "value": weValue(property, slot.values[property.key]) }
        }
        web.runJavaScript("window.wallpaperPropertyListener && window.wallpaperPropertyListener.applyUserProperties"
                          + " && window.wallpaperPropertyListener.applyUserProperties(" + JSON.stringify(payload) + ");")
    }

    Connections {
        target: root.slot
        function onValuesChanged() { root.pushProperties() }
    }

    onPlayChanged: sync()

    // Only invisible pages can be frozen, so a snapshot stays on screen while paused.
    function sync() {
        if (play) {
            web.visible = true
            web.lifecycleState = WebEngineView.LifecycleState.Active
            still.source = ""
        } else if (!web.loading) {
            web.grabToImage(result => {
                if (root.play)
                    return
                still.source = result.url
                web.visible = false
                web.lifecycleState = WebEngineView.LifecycleState.Frozen
            })
        }
    }

    Image {
        id: still
        anchors.fill: parent
        cache: false
    }

    WebEngineView {
        id: web
        anchors.fill: parent
        url: root.slot.info ? root.slot.info.source : ""
        audioMuted: root.ctl.muted
        backgroundColor: "black"
        settings.localContentCanAccessRemoteUrls: false
        settings.javascriptCanOpenWindows: false
        settings.showScrollBars: false
        settings.playbackRequiresUserGesture: false
        onLoadingChanged: {
            root.pushProperties()
            if (!loading && !root.play)
                Qt.callLater(root.sync)
        }
        onNavigationRequested: request => {
            // A wallpaper must not navigate away from its local files.
            if (request.url.toString().startsWith("file:"))
                request.accept()
            else
                request.reject()
        }
        onContextMenuRequested: request => request.accepted = true
    }
}
