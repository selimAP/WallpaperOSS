import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import WallpaperOSS.Engine

Rectangle {
    id: pane
    required property var app
    required property var page
    property var wallpaper: null
    color: "#191c22"

    readonly property var playlistItems: Store.config.playlist.items
    readonly property bool inPlaylist: wallpaper !== null && playlistItems.indexOf(wallpaper.id) >= 0
    readonly property var screenNames: ["*"].concat(Qt.application.screens.map(s => s.name))

    ColumnLayout {
        anchors.fill: parent
        anchors.margins: 14
        spacing: 10
        visible: pane.wallpaper !== null

        // Live preview, only animated while the window is actually used.
        Rectangle {
            Layout.fillWidth: true
            Layout.preferredHeight: width * 0.5625
            color: "black"
            WallpaperView {
                anchors.fill: parent
                previewId: pane.wallpaper ? pane.wallpaper.id : ""
                demoAudio: pane.wallpaper !== null && pane.wallpaper.audio
                allowAnimation: pane.visible && pane.Window.active
            }
        }

        Label {
            Layout.fillWidth: true
            text: pane.wallpaper ? pane.wallpaper.title : ""
            font.pixelSize: 19
            font.bold: true
            wrapMode: Text.Wrap
        }
        Label {
            Layout.fillWidth: true
            text: pane.wallpaper ? pane.page.typeName(pane.wallpaper.type) + (pane.wallpaper.audio ? qsTr("  ·  audio reactive") : "") : ""
            opacity: 0.6
        }
        Label {
            Layout.fillWidth: true
            visible: text !== ""
            text: pane.wallpaper ? pane.wallpaper.description : ""
            textFormat: Text.PlainText
            wrapMode: Text.Wrap
            maximumLineCount: 4
            elide: Text.ElideRight
            opacity: 0.85
        }

        Label {
            Layout.fillWidth: true
            visible: pane.wallpaper !== null && pane.wallpaper.compat.length > 0
            text: pane.wallpaper ? qsTr("Not fully supported:") + "\n• " + pane.wallpaper.compat.slice(0, 6).join("\n• ")
                                   + (pane.wallpaper.compat.length > 6 ? qsTr("\n• … and %1 more").arg(pane.wallpaper.compat.length - 6) : "") : ""
            wrapMode: Text.Wrap
            font.pixelSize: 12
            opacity: 0.75
        }
        Label {
            Layout.fillWidth: true
            visible: pane.wallpaper !== null && pane.wallpaper.needsImport
            text: qsTr("This Wallpaper Engine scene has to be imported first. Import converts it once; the original files stay untouched.")
            wrapMode: Text.Wrap
            font.pixelSize: 12
            opacity: 0.85
        }
        Button {
            Layout.fillWidth: true
            visible: pane.wallpaper !== null && pane.wallpaper.needsImport
            text: qsTr("Import scene")
            highlighted: true
            onClicked: {
                const result = Store.importFile(Qt.resolvedUrl("file://" + pane.wallpaper.dir))
                if (result.error)
                    pane.app.notify(result.error)
                else
                    pane.page.selectedId = result.id
            }
        }

        RowLayout {
            ComboBox {
                id: screenBox
                Layout.fillWidth: true
                model: pane.screenNames.map(n => n === "*" ? qsTr("All monitors") : n)
            }
            Button {
                text: qsTr("Apply")
                highlighted: true
                enabled: pane.wallpaper !== null && pane.wallpaper.supported
                onClicked: Store.apply(pane.wallpaper.id, pane.screenNames[Math.max(0, screenBox.currentIndex)])
            }
        }
        RowLayout {
            Button {
                Layout.fillWidth: true
                text: pane.inPlaylist ? qsTr("Remove from playlist") : qsTr("Add to playlist")
                enabled: pane.wallpaper !== null && pane.wallpaper.supported
                onClicked: {
                    const id = pane.wallpaper.id
                    const items = Array.from(pane.playlistItems)
                    Store.setValue(["playlist", "items"], pane.inPlaylist ? items.filter(i => i !== id) : items.concat([id]))
                }
            }
            Button {
                text: qsTr("Delete …")
                visible: pane.wallpaper !== null && pane.wallpaper.removable
                onClicked: confirmDelete.open()
            }
        }

        RowLayout {
            Layout.topMargin: 6
            Label { text: qsTr("Properties"); font.bold: true; Layout.fillWidth: true }
            Button {
                text: qsTr("Reset")
                flat: true
                onClicked: {
                    Store.resetValue(["properties", pane.wallpaper.id])
                    pane.rebuild()
                }
            }
        }

        ScrollView {
            id: scroll
            Layout.fillWidth: true
            Layout.fillHeight: true
            clip: true
            contentWidth: availableWidth

            Column {
                width: scroll.availableWidth
                spacing: 8
                Repeater {
                    id: editors
                    model: pane.wallpaper ? pane.wallpaper.properties : []
                    delegate: PropertyEditor {
                        required property var modelData
                        width: parent ? parent.width - 6 : 0
                        wallpaperId: pane.wallpaper ? pane.wallpaper.id : ""
                        definition: modelData
                    }
                }
            }
        }
    }

    function rebuild() {
        editors.model = []
        editors.model = Qt.binding(() => pane.wallpaper ? pane.wallpaper.properties : [])
    }

    Label {
        anchors.centerIn: parent
        visible: pane.wallpaper === null
        text: qsTr("Select a wallpaper")
        opacity: 0.6
    }

    Dialog {
        id: confirmDelete
        parent: Overlay.overlay
        anchors.centerIn: parent
        modal: true
        title: qsTr("Delete wallpaper?")
        standardButtons: Dialog.Yes | Dialog.Cancel
        // A fixed width avoids a binding loop between the dialog and its text in the Breeze style.
        implicitWidth: 380
        Label {
            width: confirmDelete.availableWidth
            wrapMode: Text.Wrap
            text: pane.wallpaper ? qsTr("“%1” will be permanently deleted.").arg(pane.wallpaper.title) : ""
        }
        onAccepted: {
            const error = Store.remove(pane.wallpaper.id)
            if (error)
                pane.app.notify(error)
        }
    }
}
