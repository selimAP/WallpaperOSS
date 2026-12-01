import QtQuick
import QtQuick.Window

// Renders the wallpaper of one screen. Used by the Plasma plugin, the daemon and the preview.
Item {
    id: view

    property alias screenName: ctl.screenName
    property alias previewId: ctl.previewId
    property alias windowFocused: ctl.windowFocused
    property alias windowMaximized: ctl.windowMaximized
    property alias windowFullscreen: ctl.windowFullscreen
    property alias time: clock.time
    property bool demoAudio: false
    // Set to false while the item is hidden, e.g. a minimized preview.
    property bool allowAnimation: true

    readonly property alias controller: ctl
    readonly property alias spectrum: audio
    property point mouse: Qt.point(0.5, 0.5)

    property var front: slotA
    readonly property bool animated: front.item !== null && front.item.animated === true

    clip: true

    ScreenController {
        id: ctl
        onWallpaperChanged: view.show(wallpaper)
    }

    FrameClock {
        id: clock
        fps: ctl.fps
        speed: ctl.values._speed !== undefined && view.front.info && view.front.info.type === "shader" ? ctl.values._speed : 1
        running: view.allowAnimation && !ctl.paused && !ctl.unloaded && view.animated
        onTick: {
            // Wallpapers that react to the pointer carry a switch for it in their properties.
            const target = ctl.mouseEnabled && ctl.values._pointer !== false && pointer.inside
                ? Qt.point(pointer.position.x / view.width, 1 - pointer.position.y / view.height)
                : Qt.point(0.5, 0.5)
            const k = Math.min(1, 4 / clock.fps)
            const x = view.mouse.x + (target.x - view.mouse.x) * k
            const y = view.mouse.y + (target.y - view.mouse.y) * k
            if (Math.abs(x - view.mouse.x) > 0.0001 || Math.abs(y - view.mouse.y) > 0.0001)
                view.mouse = Qt.point(x, y)
            if (audio.active || audio.demo)
                audio.update(clock.time)
        }
    }

    AudioSpectrum {
        id: audio
        demo: view.demoAudio
        active: !demo && clock.running && ctl.audioReactive && view.front.info !== null && view.front.info.audio === true
    }

    PointerWatcher {
        id: pointer
        anchors.fill: parent
        enabled: ctl.mouseEnabled
    }

    Rectangle {
        anchors.fill: parent
        color: "black"
    }

    component Slot: Loader {
        id: slot
        property var info: null
        property var values: ({})
        readonly property Item view_: view
        readonly property bool current: view.front === slot

        anchors.fill: parent
        z: current ? 1 : 0

        // The outgoing slot keeps its last values while it fades out.
        Binding {
            target: slot
            property: "values"
            value: ctl.values
            when: slot.info !== null && ctl.wallpaper.id === slot.info.id
            restoreMode: Binding.RestoreNone
        }

        NumberAnimation on opacity {
            id: fade
            running: false
            from: 0
            to: 1
            duration: 500
            onFinished: view.releaseBack()
        }
        onLoaded: {
            if (!current)
                return
            if (ctl.transition && view.back().info !== null) {
                fade.restart()
            } else {
                opacity = 1
                view.releaseBack()
            }
        }
        function release() {
            fade.stop()
            source = ""
            info = null
        }
    }

    Slot { id: slotA }
    Slot { id: slotB }

    function back() {
        return front === slotA ? slotB : slotA
    }

    function releaseBack() {
        back().release()
    }

    function componentFor(type) {
        switch (type) {
        case "shader": return "ShaderWallpaper.qml"
        case "video": return "VideoWallpaper.qml"
        case "image": return "ImageWallpaper.qml"
        case "web": return "WebWallpaper.qml"
        case "scene": return "SceneWallpaper.qml"
        }
        return ""
    }

    function show(info) {
        if (ctl.unloaded)
            return
        if (!info || !info.supported) {
            slotA.release()
            slotB.release()
            return
        }
        const next = back()
        next.release()
        next.info = info
        next.values = ctl.values
        next.opacity = 0
        front = next
        next.setSource(Qt.resolvedUrl(componentFor(info.type)), { "slot": next })
    }

    Connections {
        target: ctl
        function onStateChanged() {
            if (ctl.unloaded) {
                slotA.release()
                slotB.release()
            } else if (view.front.info === null) {
                view.show(ctl.wallpaper)
            }
        }
    }

    Text {
        anchors.centerIn: parent
        width: parent.width * 0.8
        horizontalAlignment: Text.AlignHCenter
        wrapMode: Text.Wrap
        color: "#aaaaaa"
        z: 2
        visible: text.length > 0
        text: {
            const w = ctl.wallpaper
            if (ctl.unloaded)
                return ""
            if (!w || w.id === undefined)
                return qsTr("Wallpaper not found")
            if (!w.supported)
                return qsTr("“%1” (type %2) is not supported yet").arg(w.title).arg(w.type)
            if (view.front.status === Loader.Error)
                return w.type === "web" ? qsTr("Web wallpapers require qt6-webengine")
                                        : qsTr("A Qt module is missing for this wallpaper type (qt6-multimedia)")
            return ""
        }
    }
}
