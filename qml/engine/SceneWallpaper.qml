import QtQuick

// A converted Wallpaper Engine scene: pictures, effects, particles and mouse parallax.
Item {
    id: root
    required property var slot
    readonly property Item view: slot.view_
    readonly property bool animated: scene.animated

    Rectangle {
        anchors.fill: parent
        color: "#000000"
    }

    SceneView {
        id: scene
        anchors.fill: parent
        source: root.slot.info ? root.slot.info.source : ""
        time: root.view.time
        mouse: root.view.mouse
        values: root.slot.values
    }

    Text {
        anchors.centerIn: parent
        width: parent.width * 0.8
        horizontalAlignment: Text.AlignHCenter
        wrapMode: Text.Wrap
        color: "#aaaaaa"
        visible: scene.error !== ""
        text: scene.error
    }
}
