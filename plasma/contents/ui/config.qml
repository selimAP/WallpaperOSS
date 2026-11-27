import QtQuick
import QtQuick.Controls as QQC2
import QtQuick.Layouts
import WallpaperOSS.Engine

ColumnLayout {
    id: root
    spacing: 12

    QQC2.Label {
        Layout.alignment: Qt.AlignHCenter
        text: qsTr("Wallpaper")
    }
    QQC2.ComboBox {
        Layout.alignment: Qt.AlignHCenter
        Layout.preferredWidth: 320
        model: Store.wallpapers.filter(w => w.supported)
        textRole: "title"
        valueRole: "id"
        Component.onCompleted: currentIndex = indexOfValue(Store.config.screens["*"])
        onActivated: Store.apply(currentValue, "*")
    }
    QQC2.Button {
        Layout.alignment: Qt.AlignHCenter
        text: qsTr("Open WallpaperOSS (all settings)")
        onClicked: Store.openApp()
    }
    Item { Layout.fillHeight: true }
}
