cmake_minimum_required(VERSION 3.22)
project(WallpaperOSS VERSION 0.1.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
if(NOT CMAKE_BUILD_TYPE AND NOT CMAKE_CONFIGURATION_TYPES)
    set(CMAKE_BUILD_TYPE Release CACHE STRING "Build type" FORCE)
endif()

include(GNUInstallDirs)

find_package(Qt6 6.5 REQUIRED COMPONENTS Core Gui Qml Quick QuickControls2 ShaderTools)
find_package(Qt6 QUIET OPTIONAL_COMPONENTS DBus Test)
qt_standard_project_setup(REQUIRES 6.5)

# Optional Linux features. Everything builds without them, with reduced functionality.
if(CMAKE_SYSTEM_NAME STREQUAL "Linux")
    find_package(PkgConfig)
    if(PkgConfig_FOUND)
        pkg_check_modules(PIPEWIRE IMPORTED_TARGET libpipewire-0.3)
        pkg_check_modules(XCB IMPORTED_TARGET xcb)
    endif()
    find_package(LayerShellQt QUIET)
endif()

# Where Qt looks for system QML modules (plasmashell imports the engine from there).
get_target_property(_qmake Qt6::qmake IMPORTED_LOCATION)
execute_process(COMMAND ${_qmake} -query QT_INSTALL_QML
                OUTPUT_VARIABLE _qt_qml_dir OUTPUT_STRIP_TRAILING_WHITESPACE)
set(WOSS_QML_INSTALL_DIR "${_qt_qml_dir}" CACHE PATH "Install directory for the QML engine module")

add_subdirectory(src/core)
add_subdirectory(src/engine)
add_subdirectory(src/app)
add_subdirectory(src/host)
add_subdirectory(wallpapers)

if(CMAKE_SYSTEM_NAME STREQUAL "Linux")
    install(DIRECTORY plasma/ DESTINATION ${CMAKE_INSTALL_DATADIR}/plasma/wallpapers/org.wallpapeross.wallpaper)
    install(FILES packaging/wallpapeross.desktop DESTINATION ${CMAKE_INSTALL_DATADIR}/applications)
    install(FILES packaging/wallpapeross.svg DESTINATION ${CMAKE_INSTALL_DATADIR}/icons/hicolor/scalable/apps)
endif()

option(WOSS_BUILD_TOOLS "Build developer tools (preview renderer, needs Qt private headers)" OFF)
if(WOSS_BUILD_TOOLS)
    add_subdirectory(tools)
endif()

include(CTest)
if(BUILD_TESTING AND Qt6Test_FOUND)
    add_subdirectory(tests)
endif()

message(STATUS "WallpaperOSS features:")
message(STATUS "  Audio-reactive (PipeWire):    ${PIPEWIRE_FOUND}")
message(STATUS "  Wayland layer-shell daemon:   ${LayerShellQt_FOUND}")
message(STATUS "  X11 desktop window (xcb):     ${XCB_FOUND}")
message(STATUS "  DBus (Plasma/Lockscreen):     ${Qt6DBus_FOUND}")
message(STATUS "  QML install dir:              ${WOSS_QML_INSTALL_DIR}")
