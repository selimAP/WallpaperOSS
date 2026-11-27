import QtQuick
import QtQuick.Window
import org.kde.plasma.plasmoid
import org.kde.taskmanager as TaskManager
import WallpaperOSS.Engine

WallpaperItem {
    id: root

    property bool windowFocused: false
    property bool windowMaximized: false
    property bool windowFullscreen: false

    WallpaperView {
        anchors.fill: parent
        screenName: root.Screen.name
        windowFocused: root.windowFocused
        windowMaximized: root.windowMaximized
        windowFullscreen: root.windowFullscreen
    }

    TaskManager.VirtualDesktopInfo { id: desktopInfo }
    TaskManager.ActivityInfo { id: activityInfo }

    // Windows on this screen, desktop and activity. Used to pause when the wallpaper is covered.
    TaskManager.TasksModel {
        id: tasks
        groupMode: TaskManager.TasksModel.GroupDisabled
        filterByScreen: true
        filterByVirtualDesktop: true
        filterByActivity: true
        screenGeometry: Qt.rect(root.Screen.virtualX, root.Screen.virtualY, root.Screen.width, root.Screen.height)
        virtualDesktop: desktopInfo.currentDesktop
        activity: activityInfo.currentActivity

        onDataChanged: Qt.callLater(root.inspectWindows)
        onRowsInserted: Qt.callLater(root.inspectWindows)
        onRowsRemoved: Qt.callLater(root.inspectWindows)
        onModelReset: Qt.callLater(root.inspectWindows)
    }

    function inspectWindows() {
        let focused = false, maximized = false, fullscreen = false
        for (let row = 0; row < tasks.count; ++row) {
            const index = tasks.index(row, 0)
            const is = role => tasks.data(index, role) === true
            if (!is(TaskManager.AbstractTasksModel.IsWindow) || is(TaskManager.AbstractTasksModel.IsMinimized))
                continue
            focused = focused || is(TaskManager.AbstractTasksModel.IsActive)
            maximized = maximized || is(TaskManager.AbstractTasksModel.IsMaximized)
            fullscreen = fullscreen || is(TaskManager.AbstractTasksModel.IsFullScreen)
        }
        windowFocused = focused
        windowMaximized = maximized
        windowFullscreen = fullscreen
    }

    Component.onCompleted: Qt.callLater(inspectWindows)
}
