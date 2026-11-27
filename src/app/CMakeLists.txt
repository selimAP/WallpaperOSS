qt_add_executable(wallpapeross main.cpp)
set_target_properties(wallpapeross PROPERTIES
    MACOSX_BUNDLE OFF
    RUNTIME_OUTPUT_DIRECTORY ${CMAKE_BINARY_DIR}/bin)
target_link_libraries(wallpapeross PRIVATE wosscore Qt6::Gui Qt6::Qml Qt6::Quick Qt6::QuickControls2)
add_dependencies(wallpapeross wossengine wallpapers)

set(_files Main LibraryPage DetailsPane PropertyEditor PlaylistPage SettingsPage)
set(_paths)
foreach(name ${_files})
    list(APPEND _paths ${PROJECT_SOURCE_DIR}/qml/app/${name}.qml)
endforeach()
qt_add_resources(wallpapeross "woss_app_qml" PREFIX "/app" BASE ${PROJECT_SOURCE_DIR}/qml/app FILES ${_paths})

install(TARGETS wallpapeross RUNTIME DESTINATION ${CMAKE_INSTALL_BINDIR})
target_compile_definitions(wallpapeross PRIVATE WOSS_VERSION="${PROJECT_VERSION}")
