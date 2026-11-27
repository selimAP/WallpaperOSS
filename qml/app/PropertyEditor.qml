import QtQuick
import QtQuick.Controls
import QtQuick.Dialogs
import QtQuick.Layouts
import WallpaperOSS.Engine

RowLayout {
    id: editor
    property string wallpaperId
    property var definition
    spacing: 10

    // Read once when created; afterwards the control itself holds the value.
    property var initial
    Component.onCompleted: {
        const overrides = Store.config.properties[wallpaperId]
        initial = overrides !== undefined && overrides[definition.key] !== undefined
            ? overrides[definition.key] : definition.value
        control.sourceComponent = definition.type === "slider" ? sliderControl
            : definition.type === "color" ? colorControl
            : definition.type === "bool" ? boolControl
            : definition.type === "combo" ? comboControl : textControl
    }

    function store(value) {
        Store.setValue(["properties", wallpaperId, definition.key], value)
    }

    Label {
        Layout.preferredWidth: editor.width * 0.42
        // Wallpaper Engine texts may contain HTML markup; show them as plain text.
        text: String(editor.definition.text).replace(/<[^>]*>/g, "")
        textFormat: Text.PlainText
        wrapMode: Text.Wrap
    }
    Loader {
        id: control
        Layout.fillWidth: true
    }

    Component {
        id: sliderControl
        RowLayout {
            Slider {
                id: slider
                Layout.fillWidth: true
                from: editor.definition.min !== undefined ? editor.definition.min : 0
                to: editor.definition.max !== undefined ? editor.definition.max : 1
                value: Number(editor.initial)
                onMoved: delay.start()
                // Throttle config writes while dragging.
                Timer { id: delay; interval: 60; onTriggered: editor.store(Math.round(slider.value * 1000) / 1000) }
            }
            Label { text: slider.value.toFixed(2); Layout.preferredWidth: 36; opacity: 0.7 }
        }
    }

    Component {
        id: colorControl
        Button {
            id: swatch
            property color current: editor.initial
            implicitHeight: 28
            background: Rectangle { radius: 5; color: swatch.current; border.color: "#667"; border.width: 1 }
            onClicked: dialog.open()
            ColorDialog {
                id: dialog
                selectedColor: swatch.current
                onAccepted: {
                    swatch.current = selectedColor
                    editor.store(String(Qt.rgba(selectedColor.r, selectedColor.g, selectedColor.b, 1)))
                }
            }
        }
    }

    Component {
        id: boolControl
        Switch {
            checked: Boolean(editor.initial)
            onToggled: editor.store(checked)
        }
    }

    Component {
        id: comboControl
        ComboBox {
            model: editor.definition.options || []
            textRole: "label"
            valueRole: "value"
            Component.onCompleted: currentIndex = Math.max(0, indexOfValue(editor.initial))
            onActivated: editor.store(currentValue)
        }
    }

    Component {
        id: textControl
        TextField {
            text: String(editor.initial)
            onEditingFinished: editor.store(text)
        }
    }
}
