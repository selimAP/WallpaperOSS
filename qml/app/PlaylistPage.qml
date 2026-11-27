import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import WallpaperOSS.Engine

Item {
    id: page
    readonly property var playlist: Store.config.playlist
    readonly property var items: playlist.items

    function title(id) {
        const w = Store.wallpapers.find(w => w.id === id)
        return w ? w.title : id
    }
    function preview(id) {
        const w = Store.wallpapers.find(w => w.id === id)
        return w ? w.preview : ""
    }
    function setItems(list) {
        Store.setValue(["playlist", "items"], list)
    }
    function move(index, delta) {
        const list = Array.from(items)
        const moved = list.splice(index, 1)[0]
        list.splice(index + delta, 0, moved)
        setItems(list)
    }

    ColumnLayout {
        anchors.fill: parent
        anchors.margins: 20
        spacing: 12

        RowLayout {
            spacing: 18
            Switch {
                text: qsTr("Playlist enabled")
                checked: page.playlist.enabled
                enabled: page.items.length > 0
                onToggled: Store.setValue(["playlist", "enabled"], checked)
            }
            Label { text: qsTr("Change every") }
            SpinBox {
                from: 1
                to: 1440
                editable: true
                value: page.playlist.intervalMinutes
                onValueModified: Store.setValue(["playlist", "intervalMinutes"], value)
            }
            Label { text: qsTr("minutes") }
            CheckBox {
                text: qsTr("Random order")
                checked: page.playlist.shuffle
                onToggled: Store.setValue(["playlist", "shuffle"], checked)
            }
            Button {
                text: qsTr("Next")
                enabled: page.playlist.enabled
                onClicked: Store.setValue(["playlist", "offset"], page.playlist.offset + 1)
            }
            Item { Layout.fillWidth: true }
        }

        ListView {
            Layout.fillWidth: true
            Layout.fillHeight: true
            clip: true
            spacing: 6
            model: page.items
            ScrollBar.vertical: ScrollBar {}
            delegate: Rectangle {
                id: row
                required property string modelData
                required property int index
                width: ListView.view.width
                height: 62
                radius: 8
                color: "#1d2027"
                RowLayout {
                    anchors.fill: parent
                    anchors.margins: 7
                    spacing: 12
                    Image {
                        Layout.preferredWidth: 86
                        Layout.fillHeight: true
                        source: page.preview(row.modelData)
                        sourceSize.width: 200
                        fillMode: Image.PreserveAspectCrop
                        clip: true
                        asynchronous: true
                    }
                    Label { text: page.title(row.modelData); Layout.fillWidth: true; elide: Text.ElideRight }
                    Button { text: "↑"; enabled: row.index > 0; onClicked: page.move(row.index, -1) }
                    Button { text: "↓"; enabled: row.index < page.items.length - 1; onClicked: page.move(row.index, 1) }
                    Button { text: qsTr("Remove"); onClicked: page.setItems(page.items.filter((_, i) => i !== row.index)) }
                }
            }
            Label {
                anchors.centerIn: parent
                visible: parent.count === 0
                text: qsTr("Add wallpapers to the playlist from the library.")
                opacity: 0.6
            }
        }
    }
}
