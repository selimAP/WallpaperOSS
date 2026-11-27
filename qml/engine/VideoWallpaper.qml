import QtQuick
import QtMultimedia

Item {
    id: root
    required property var slot
    // The video drives its own redraws, the frame clock is not needed.
    readonly property bool animated: false
    readonly property var ctl: slot.view_.controller
    readonly property bool play: !ctl.paused && slot.view_.allowAnimation

    // Even when starting paused, play until the first frame is on screen.
    property bool hasFrame: false

    onPlayChanged: sync()
    onHasFrameChanged: sync()
    Component.onCompleted: sync()

    function sync() {
        if (play || !hasFrame)
            player.play()
        else
            player.pause()
    }

    Connections {
        target: output.videoSink
        enabled: !root.hasFrame
        function onVideoFrameChanged() { Qt.callLater(() => root.hasFrame = true) }
    }

    MediaPlayer {
        id: player
        source: root.slot.info ? root.slot.info.source : ""
        loops: MediaPlayer.Infinite
        videoOutput: output
        // Without an audio output the audio track is not decoded at all.
        audioOutput: root.ctl.muted || !root.play || !root.slot.current ? null : sound
        playbackRate: root.slot.values._speed !== undefined ? root.slot.values._speed : 1
        onErrorOccurred: (error, message) => console.warn("WallpaperOSS video:", message)
    }

    AudioOutput {
        id: sound
        volume: root.ctl.volume
    }

    VideoOutput {
        id: output
        anchors.fill: parent
        fillMode: root.slot.values._fit === "contain" ? VideoOutput.PreserveAspectFit
                : root.slot.values._fit === "stretch" ? VideoOutput.Stretch
                : VideoOutput.PreserveAspectCrop
    }
}
