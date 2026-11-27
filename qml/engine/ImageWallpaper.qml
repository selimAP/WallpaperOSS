import QtQuick
import QtQuick.Window

Item {
    id: root
    required property var slot
    readonly property Item view: slot.view_
    readonly property bool isGif: slot.info !== null && slot.info.source.toLowerCase().endsWith(".gif")
    readonly property string effect: slot.values._effect !== undefined ? slot.values._effect : "none"
    readonly property var effects: ["none", "parallax", "water", "snow", "rain", "breathe"]
    // A still image without effect costs nothing: no timer, no redraws.
    readonly property bool animated: !isGif && effect !== "none"
    readonly property int fillMode: slot.values._fit === "contain" ? Image.PreserveAspectFit
                                  : slot.values._fit === "stretch" ? Image.Stretch
                                  : Image.PreserveAspectCrop

    Loader {
        anchors.fill: parent
        active: root.isGif
        sourceComponent: AnimatedImage {
            source: root.slot.info ? root.slot.info.source : ""
            fillMode: root.fillMode
            cache: false
            paused: root.view.controller.paused || !root.view.allowAnimation
        }
    }

    Image {
        id: picture
        anchors.fill: parent
        source: !root.isGif && root.slot.info ? root.slot.info.source : ""
        fillMode: root.fillMode
        asynchronous: true
        mipmap: true
        // Decode no larger than needed: a 8K photo would otherwise sit in video memory.
        sourceSize: root.width > 0 ? Qt.size(Math.ceil(root.width * Screen.devicePixelRatio * 1.15),
                                             Math.ceil(root.height * Screen.devicePixelRatio * 1.15))
                                   : undefined
        visible: !root.isGif
        layer.enabled: root.animated
        layer.smooth: true
    }

    Loader {
        anchors.fill: parent
        active: root.animated && picture.status === Image.Ready
        sourceComponent: ShaderEffect {
            property var source: picture
            property real time: root.view.time
            property real strength: root.slot.values._strength !== undefined ? root.slot.values._strength : 1
            property real effect: Math.max(0, root.effects.indexOf(root.effect))
            property size resolution: Qt.size(width, height)
            property point mouse: root.view.mouse
            fragmentShader: Qt.resolvedUrl("imagefx.frag.qsb")
        }
        onLoaded: picture.opacity = 0
        onActiveChanged: if (!active) picture.opacity = 1
    }
}
