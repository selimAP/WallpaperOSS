import QtQuick
import QtQuick.Controls
import QtQuick.Dialogs
import QtQuick.Layouts
import WallpaperOSS.Engine

Item {
    id: page
    required property var app
    property string selectedId: Store.config.screens["*"] || "aurora"

    readonly property var types: ["", "shader", "video", "image", "web"]
    readonly property var filtered: {
        const needle = search.text.trim().toLowerCase()
        const type = types[Math.max(0, typeFilter.currentIndex)]
        return Store.wallpapers.filter(w => (!type || w.type === type)
            && (!needle || w.title.toLowerCase().includes(needle) || w.description.toLowerCase().includes(needle)))
    }

    function typeName(type) {
        const names = { "shader": qsTr("Animated"), "video": qsTr("Video"), "image": qsTr("Image"), "web": qsTr("Web"), "scene": qsTr("Scene") }
        return names[type] || type
    }

    function isActive(id) {
        const screens = Store.config.screens
        return !Store.config.playlist.enabled && Object.keys(screens).some(k => screens[k] === id)
    }

    RowLayout {
        anchors.fill: parent
        spacing: 0

        ColumnLayout {
            Layout.fillWidth: true
            Layout.fillHeight: true
            Layout.margins: 12
            spacing: 10

            RowLayout {
                TextField {
                    id: search
                    Layout.fillWidth: true
                    placeholderText: qsTr("Search wallpapers …")
                }
                ComboBox {
                    id: typeFilter
                    model: [qsTr("All types"), qsTr("Animated"), qsTr("Video"), qsTr("Image"), qsTr("Web")]
                }
                Button {
                    text: qsTr("Import …")
                    onClicked: fileDialog.open()
                }
                Button {
                    text: qsTr("Folder …")
                    ToolTip.visible: hovered
                    ToolTip.text: qsTr("Import a Wallpaper Engine folder with a project.json")
                    onClicked: folderDialog.open()
                }
                Button {
                    text: "⟳"
                    ToolTip.visible: hovered
                    ToolTip.text: qsTr("Rescan library")
                    onClicked: Store.refresh()
                }
            }

            GridView {
                id: grid
                Layout.fillWidth: true
                Layout.fillHeight: true
                clip: true
                readonly property int columns: Math.max(1, Math.floor(width / 230))
                cellWidth: Math.floor(width / columns)
                cellHeight: Math.round(cellWidth * 0.5625) + 40
                model: page.filtered
                ScrollBar.vertical: ScrollBar {}
                boundsBehavior: Flickable.StopAtBounds
                // rows just outside the view are ready before they scroll in
                cacheBuffer: cellHeight * 3

                // The built-in wheel steps are far too small for a grid of large tiles: one notch
                // moves almost a whole row and glides there, a touchpad moves directly and faster.
                function scrollBy(distance, glided) {
                    const top = originY
                    const bottom = originY + Math.max(0, contentHeight - height)
                    const from = glide.running ? glide.to : contentY
                    const to = Math.max(top, Math.min(bottom, from + distance))
                    cancelFlick()
                    glide.stop()
                    if (glided) {
                        glide.from = contentY
                        glide.to = to
                        glide.start()
                    } else {
                        contentY = to
                    }
                }
                NumberAnimation {
                    id: glide
                    target: grid
                    property: "contentY"
                    duration: 190
                    easing.type: Easing.OutCubic
                }
                WheelHandler {
                    target: null
                    acceptedDevices: PointerDevice.Mouse | PointerDevice.TouchPad
                    onWheel: event => {
                        if (event.pixelDelta.y !== 0 && Math.abs(event.angleDelta.y) < 120)
                            grid.scrollBy(-event.pixelDelta.y * 2.5, false)
                        else if (event.angleDelta.y !== 0)
                            grid.scrollBy(-event.angleDelta.y / 120 * grid.cellHeight * 0.9, true)
                    }
                }

                delegate: Item {
                    id: card
                    required property var modelData
                    width: grid.cellWidth
                    height: grid.cellHeight

                    Rectangle {
                        anchors.fill: parent
                        anchors.margins: 5
                        radius: 8
                        color: mouse.containsMouse ? "#2a2e38" : "#1d2027"
                        border.width: page.selectedId === card.modelData.id ? 2 : 0
                        border.color: window.palette.highlight

                        Image {
                            id: thumb
                            x: 4; y: 4
                            width: parent.width - 8
                            height: parent.height - 34
                            source: card.modelData.preview
                            sourceSize.width: 480
                            fillMode: Image.PreserveAspectCrop
                            asynchronous: true
                            clip: true
                        }
                        Label {
                            anchors.centerIn: thumb
                            visible: thumb.status !== Image.Ready
                            text: page.typeName(card.modelData.type)
                            opacity: 0.5
                        }
                        Rectangle {
                            visible: page.isActive(card.modelData.id)
                            anchors.right: thumb.right
                            anchors.top: thumb.top
                            anchors.margins: 6
                            width: badge.implicitWidth + 12
                            height: badge.implicitHeight + 6
                            radius: 4
                            color: window.palette.highlight
                            Label { id: badge; anchors.centerIn: parent; text: qsTr("Active"); font.pixelSize: 11 }
                        }
                        Label {
                            anchors.left: parent.left
                            anchors.right: parent.right
                            anchors.bottom: parent.bottom
                            anchors.margins: 8
                            text: card.modelData.title
                            elide: Text.ElideRight
                            opacity: card.modelData.supported ? 1 : 0.45
                        }
                        MouseArea {
                            id: mouse
                            anchors.fill: parent
                            hoverEnabled: true
                            onClicked: page.selectedId = card.modelData.id
                            onDoubleClicked: if (card.modelData.supported) Store.apply(card.modelData.id, "*")
                        }
                    }
                }

                Label {
                    anchors.centerIn: parent
                    visible: grid.count === 0
                    text: qsTr("No wallpapers found")
                    opacity: 0.6
                }
            }
        }

        DetailsPane {
            Layout.preferredWidth: 390
            Layout.fillHeight: true
            app: page.app
            page: page
            wallpaper: Store.wallpapers.find(w => w.id === page.selectedId) || null
        }
    }

    FileDialog {
        id: fileDialog
        title: qsTr("Import wallpapers")
        fileMode: FileDialog.OpenFiles
        nameFilters: [qsTr("Wallpaper (*.mp4 *.webm *.mkv *.mov *.avi *.m4v *.ogv *.png *.jpg *.jpeg *.webp *.gif *.bmp *.avif *.svg *.frag *.glsl *.fs *.pkg project.json)"), qsTr("All files (*)")]
        onAccepted: page.app.importUrls(selectedFiles)
    }

    FolderDialog {
        id: folderDialog
        onAccepted: page.app.importUrls([selectedFolder])
    }
}
