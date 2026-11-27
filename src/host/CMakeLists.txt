qt_add_executable(wallpapeross-daemon main.cpp)
set_target_properties(wallpapeross-daemon PROPERTIES
    MACOSX_BUNDLE OFF
    RUNTIME_OUTPUT_DIRECTORY ${CMAKE_BINARY_DIR}/bin)
target_link_libraries(wallpapeross-daemon PRIVATE wosscore Qt6::Gui Qt6::Qml Qt6::Quick)
add_dependencies(wallpapeross-daemon wossengine wallpapers)
qt_add_resources(wallpapeross-daemon "woss_host_qml" PREFIX "/host"
    BASE ${PROJECT_SOURCE_DIR}/qml/host FILES ${PROJECT_SOURCE_DIR}/qml/host/Host.qml)
if(LayerShellQt_FOUND)
    target_link_libraries(wallpapeross-daemon PRIVATE LayerShellQt::Interface)
    target_compile_definitions(wallpapeross-daemon PRIVATE WOSS_HAVE_LAYERSHELL)
endif()
if(XCB_FOUND)
    target_link_libraries(wallpapeross-daemon PRIVATE PkgConfig::XCB)
    target_compile_definitions(wallpapeross-daemon PRIVATE WOSS_HAVE_XCB)
endif()
install(TARGETS wallpapeross-daemon RUNTIME DESTINATION ${CMAKE_INSTALL_BINDIR})
