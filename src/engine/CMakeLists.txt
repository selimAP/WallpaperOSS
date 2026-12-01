qt_add_library(wossengine MODULE)

set(_qml_files
    WallpaperView ShaderWallpaper VideoWallpaper ImageWallpaper WebWallpaper SceneWallpaper)
set(_qml_paths)
foreach(name ${_qml_files})
    set(path ${PROJECT_SOURCE_DIR}/qml/engine/${name}.qml)
    set_source_files_properties(${path} PROPERTIES QT_RESOURCE_ALIAS ${name}.qml)
    list(APPEND _qml_paths ${path})
endforeach()
# QtWebEngine is optional, so this file must not be compiled ahead of time.
set_source_files_properties(${PROJECT_SOURCE_DIR}/qml/engine/WebWallpaper.qml
    PROPERTIES QT_QML_SKIP_CACHEGEN ON)

qt_add_qml_module(wossengine
    URI WallpaperOSS.Engine
    VERSION 1.0
    PLUGIN_TARGET wossengine
    OUTPUT_DIRECTORY ${CMAKE_BINARY_DIR}/qml/WallpaperOSS/Engine
    DEPENDENCIES QtQuick
    SOURCES
        store.cpp store.h
        screencontroller.cpp screencontroller.h
        frameclock.cpp frameclock.h
        audiospectrum.cpp audiospectrum.h
        pointerwatcher.cpp pointerwatcher.h
        sceneview.cpp sceneview.h
    QML_FILES ${_qml_paths}
)
target_include_directories(wossengine PRIVATE ${CMAKE_CURRENT_SOURCE_DIR})
target_link_libraries(wossengine PRIVATE wosscore Qt6::Gui Qt6::Qml Qt6::Quick)

qt_add_shaders(wossengine "woss_engine_shaders"
    PREFIX "/qt/qml/WallpaperOSS/Engine"
    BASE ${PROJECT_SOURCE_DIR}/shaders
    FILES ${PROJECT_SOURCE_DIR}/shaders/imagefx.frag ${PROJECT_SOURCE_DIR}/shaders/scenelayer.vert
          ${PROJECT_SOURCE_DIR}/shaders/scenelayer.frag
)

if(PIPEWIRE_FOUND)
    target_link_libraries(wossengine PRIVATE PkgConfig::PIPEWIRE)
    target_compile_definitions(wossengine PRIVATE WOSS_HAVE_PIPEWIRE)
endif()

if(CMAKE_SYSTEM_NAME STREQUAL "Linux")
    set(_dest ${WOSS_QML_INSTALL_DIR}/WallpaperOSS/Engine)
    install(TARGETS wossengine LIBRARY DESTINATION ${_dest})
    install(FILES
        ${CMAKE_BINARY_DIR}/qml/WallpaperOSS/Engine/qmldir
        ${CMAKE_BINARY_DIR}/qml/WallpaperOSS/Engine/wossengine.qmltypes
        DESTINATION ${_dest})
endif()
