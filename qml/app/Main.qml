import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import WallpaperOSS.Engine

ApplicationWindow {
    id: window
    width: 1240
    height: 780
    minimumWidth: 900
    minimumHeight: 560
    visible: true
    title: "WallpaperOSS"

    palette {
        window: "#15171c"
        windowText: "#e8e9ee"
        base: "#1d2027"
        alternateBase: "#23262f"
        text: "#e8e9ee"
        button: "#2a2e38"
        buttonText: "#e8e9ee"
        highlight: "#5b7cfa"
        highlightedText: "#ffffff"
        placeholderText: "#80858f"
        toolTipBase: "#2a2e38"
        toolTipText: "#e8e9ee"
        light: "#3a3f4c"
        midlight: "#323641"
        mid: "#262a33"
        dark: "#101216"
        shadow: "#000000"
    }

    function notify(message) {
        toast.text = message
        toast.open()
    }

    function importUrls(urls) {
        let last = ""
        const errors = []
        for (const url of urls) {
            const result = Store.importFile(url)
            if (result.error)
                errors.push(result.error)
            else
                last = result.id
        }
        if (last)
            library.selectedId = last
        tabs.currentIndex = 0
        notify(errors.length ? errors.join("\n") : qsTr("Import finished."))
    }

    header: ToolBar {
        background: Rectangle { color: "#1b1e25" }
        RowLayout {
            anchors.fill: parent
            anchors.leftMargin: 16
            anchors.rightMargin: 12
            Label {
                text: "WallpaperOSS"
                font.pixelSize: 18
                font.bold: true
            }
            TabBar {
                id: tabs
                Layout.leftMargin: 24
                background: null
                TabButton { text: qsTr("Library"); width: implicitWidth + 20 }
                TabButton { text: qsTr("Playlist"); width: implicitWidth + 20 }
                TabButton { text: qsTr("Settings"); width: implicitWidth + 20 }
            }
            Item { Layout.fillWidth: true }
            Label {
                visible: Store.onBattery
                text: qsTr("On battery")
                color: "#ffc857"
            }
            Button {
                text: Store.config.paused ? qsTr("▶  Resume") : qsTr("⏸  Pause")
                onClicked: Store.setValue(["paused"], !Store.config.paused)
            }
        }
    }

    StackLayout {
        anchors.fill: parent
        currentIndex: tabs.currentIndex
        LibraryPage {
            id: library
            app: window
        }
        PlaylistPage {}
        SettingsPage { app: window }
    }

    DropArea {
        anchors.fill: parent
        onDropped: drop => {
            if (drop.hasUrls)
                window.importUrls(drop.urls)
        }
    }

    Popup {
        id: toast
        property alias text: toastLabel.text
        x: (window.width - width) / 2
        y: window.height - height - 90
        padding: 14
        closePolicy: Popup.CloseOnPressOutside | Popup.CloseOnEscape
        background: Rectangle { color: "#2a2e38"; radius: 8; border.color: "#454b5a" }
        Label {
            id: toastLabel
            width: Math.min(implicitWidth, window.width - 120)
            wrapMode: Text.Wrap
        }
        onOpened: hide.restart()
        Timer { id: hide; interval: 5000; onTriggered: toast.close() }
    }
}
