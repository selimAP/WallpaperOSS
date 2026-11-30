import QtQuick
import QtQuick.Window

Item {
    id: root
    required property var slot
    readonly property bool animated: true
    readonly property Item view: slot.view_
    readonly property real renderScale: view.controller.renderScale
    readonly property size pixels: Qt.size(Math.max(1, Math.round(width * Screen.devicePixelRatio * renderScale)),
                                           Math.max(1, Math.round(height * Screen.devicePixelRatio * renderScale)))

    function colorValue(key) {
        const v = slot.values[key]
        return v === undefined ? "#ffffff" : v
    }
    function numberValue(key) {
        const v = slot.values[key]
        return v === undefined ? 0 : Number(v)
    }

    function textureSource(index) {
        const list = slot.info ? slot.info.textures : undefined
        return list && list.length > index ? list[index] : ""
    }

    // Pre-rendered images of photographic scenes. Unused slots stay empty.
    component SceneTexture: Image {
        visible: false
        smooth: true
        mipmap: true
        cache: false
    }
    SceneTexture { id: texture0; source: root.textureSource(0) }
    SceneTexture { id: texture1; source: root.textureSource(1) }
    SceneTexture { id: texture2; source: root.textureSource(2) }

    // Rendering into a smaller texture and upscaling saves most of the GPU time.
    Item {
        anchors.fill: parent
        layer.enabled: root.renderScale < 0.999
        layer.textureSize: root.pixels
        layer.smooth: true

        ShaderEffect {
            anchors.fill: parent
            blending: root.slot.opacity < 1
            fragmentShader: root.slot.info ? root.slot.info.source : ""

            property var tex0: texture0
            property var tex1: texture1
            property var tex2: texture2
            property real time: root.view.time
            property size resolution: root.pixels
            property point mouse: root.view.mouse
            property color color1: root.colorValue("color1")
            property color color2: root.colorValue("color2")
            property color color3: root.colorValue("color3")
            property color color4: root.colorValue("color4")
            property real param1: root.numberValue("param1")
            property real param2: root.numberValue("param2")
            property real param3: root.numberValue("param3")
            property real param4: root.numberValue("param4")
            property vector4d audio0: root.view.spectrum.bands0
            property vector4d audio1: root.view.spectrum.bands1
            property vector4d audio2: root.view.spectrum.bands2
            property vector4d audio3: root.view.spectrum.bands3

            onStatusChanged: if (status === ShaderEffect.Error) console.warn("WallpaperOSS shader:", log)
        }
    }
}
