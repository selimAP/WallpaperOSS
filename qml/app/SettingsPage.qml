import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import WallpaperOSS.Engine

ScrollView {
    id: page
    required property var app
    contentWidth: availableWidth
    clip: true

    readonly property var performance: Store.config.performance
    readonly property var audio: Store.config.audio
    readonly property var general: Store.config.general
    readonly property bool plasma: Store.desktop.indexOf("KDE") >= 0

    function setPerformance(key, value) {
        Store.setValue(["performance", key], value)
    }
    function preset(fps, scale) {
        setPerformance("fps", fps)
        setPerformance("renderScale", scale)
    }

    component Heading: Label {
        Layout.topMargin: 16
        font.pixelSize: 17
        font.bold: true
    }
    component Hint: Label {
        Layout.fillWidth: true
        wrapMode: Text.Wrap
        opacity: 0.6
        font.pixelSize: 12
    }
    component Row_: RowLayout {
        property alias label: text.text
        spacing: 12
        Label { id: text; Layout.preferredWidth: 260; wrapMode: Text.Wrap }
    }
    component ValueSlider: RowLayout {
        id: vs
        property real value
        property alias from: s.from
        property alias to: s.to
        property alias stepSize: s.stepSize
        property var format: v => Math.round(v)
        signal edited(real value)
        Slider {
            id: s
            Layout.preferredWidth: 280
            snapMode: Slider.SnapAlways
            value: vs.value
            onPressedChanged: if (!pressed) vs.edited(value)
            Keys.onReleased: vs.edited(value)
        }
        Label { text: vs.format(s.value) }
    }
    component Behavior_: ComboBox {
        property string key
        property var choices: [
            { "value": "keep", "label": qsTr("Keep running") },
            { "value": "pause", "label": qsTr("Pause") },
            { "value": "unload", "label": qsTr("Stop (free memory)") }
        ]
        Layout.preferredWidth: 280
        model: choices
        textRole: "label"
        valueRole: "value"
        function sync() { currentIndex = Math.max(0, indexOfValue(page.performance[key])) }
        Component.onCompleted: sync()
        onActivated: page.setPerformance(key, currentValue)
        Connections { target: Store; function onConfigChanged() { sync() } }
    }

    ColumnLayout {
        width: Math.min(page.availableWidth - 40, 760)
        x: 20
        spacing: 10

        Heading { text: qsTr("Quality") }
        RowLayout {
            Button { text: qsTr("Low"); onClicked: page.preset(15, 0.5) }
            Button { text: qsTr("Medium"); onClicked: page.preset(30, 0.75) }
            Button { text: qsTr("High"); onClicked: page.preset(30, 1.0) }
            Button { text: qsTr("Ultra"); onClicked: page.preset(60, 1.0) }
        }
        Row_ {
            label: qsTr("Frames per second")
            ValueSlider { from: 5; to: 144; stepSize: 1; value: page.performance.fps; onEdited: v => page.setPerformance("fps", Math.round(v)) }
        }
        Row_ {
            label: qsTr("Render resolution")
            ValueSlider {
                from: 0.25; to: 1; stepSize: 0.05
                value: page.performance.renderScale
                format: v => Math.round(v * 100) + " %"
                onEdited: v => page.setPerformance("renderScale", Math.round(v * 100) / 100)
            }
        }
        Hint { text: qsTr("FPS and resolution apply to animated wallpapers. Videos play at their own frame rate.") }

        Heading { text: qsTr("Playback") }
        Row_ { label: qsTr("When a window is focused"); Behavior_ { key: "onFocused" } }
        Row_ { label: qsTr("When a window is maximized"); Behavior_ { key: "onMaximized" } }
        Row_ { label: qsTr("When fullscreen (e.g. games)"); Behavior_ { key: "onFullscreen" } }
        Row_ {
            label: qsTr("On battery")
            Behavior_ {
                key: "onBattery"
                choices: [
                    { "value": "keep", "label": qsTr("Keep running") },
                    { "value": "reduce", "label": qsTr("Power saving") },
                    { "value": "pause", "label": qsTr("Pause") }
                ]
            }
        }
        Row_ {
            label: qsTr("Power saving: frames per second")
            visible: page.performance.onBattery === "reduce"
            ValueSlider { from: 5; to: 60; stepSize: 1; value: page.performance.batteryFps; onEdited: v => page.setPerformance("batteryFps", Math.round(v)) }
        }
        Row_ {
            label: qsTr("Power saving: resolution")
            visible: page.performance.onBattery === "reduce"
            ValueSlider {
                from: 0.25; to: 1; stepSize: 0.05
                value: page.performance.batteryScale
                format: v => Math.round(v * 100) + " %"
                onEdited: v => page.setPerformance("batteryScale", Math.round(v * 100) / 100)
            }
        }
        Hint { text: qsTr("Window detection currently works on KDE Plasma.") }

        Heading { text: qsTr("Audio") }
        Switch {
            text: qsTr("Mute wallpapers")
            checked: page.audio.muted
            onToggled: Store.setValue(["audio", "muted"], checked)
        }
        Row_ {
            label: qsTr("Volume")
            enabled: !page.audio.muted
            ValueSlider {
                from: 0; to: 1; stepSize: 0.05
                value: page.audio.volume
                format: v => Math.round(v * 100) + " %"
                onEdited: v => Store.setValue(["audio", "volume"], Math.round(v * 100) / 100)
            }
        }
        Switch {
            text: qsTr("React to system audio (visualizer)")
            checked: page.audio.reactive
            onToggled: Store.setValue(["audio", "reactive"], checked)
        }

        Heading { text: qsTr("General") }
        Switch {
            text: qsTr("Mouse parallax")
            checked: page.general.mouse
            onToggled: Store.setValue(["general", "mouse"], checked)
        }
        Switch {
            text: qsTr("Smooth transitions")
            checked: page.general.transition
            onToggled: Store.setValue(["general", "transition"], checked)
        }

        Heading { text: qsTr("Desktop integration") }
        Button {
            visible: page.plasma
            text: qsTr("Enable on all Plasma desktops")
            highlighted: true
            onClicked: page.app.notify(Store.activateOnPlasma() || qsTr("WallpaperOSS is now active on the desktop."))
        }
        Switch {
            visible: !page.plasma
            text: qsTr("Start the wallpaper daemon at login")
            Component.onCompleted: checked = Store.autostartEnabled()
            onToggled: {
                const error = Store.setAutostart(checked)
                if (error)
                    page.app.notify(error)
            }
        }
        Hint {
            text: page.plasma
                  ? qsTr("On Plasma a wallpaper plugin renders directly inside plasmashell. No extra process is running.")
                  : qsTr("On Hyprland, Sway and X11, “wallpapeross-daemon” draws the wallpaper. On Hyprland and Sway, start the daemon from the compositor configuration.")
        }
        Item { Layout.preferredHeight: 20 }
    }
}
