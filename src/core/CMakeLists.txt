add_library(wosscore STATIC
    config.cpp config.h
    library.cpp library.h
    policy.cpp policy.h
    fft.h
    plasma.cpp plasma.h
    scene/reader.h
    scene/pkg.cpp scene/pkg.h
    scene/tex.cpp scene/tex.h
    scene/sceneimport.cpp scene/sceneimport.h
)
set_target_properties(wosscore PROPERTIES POSITION_INDEPENDENT_CODE ON)
target_include_directories(wosscore PUBLIC ${CMAKE_CURRENT_SOURCE_DIR})
target_link_libraries(wosscore PUBLIC Qt6::Core Qt6::Gui)
get_target_property(_qsb Qt6::qsb IMPORTED_LOCATION)
if(NOT _qsb)
    get_target_property(_qsb Qt6::qsb IMPORTED_LOCATION_RELEASE)
endif()
target_compile_definitions(wosscore PRIVATE
    WOSS_DATADIR="${CMAKE_INSTALL_FULL_DATADIR}/wallpapeross"
    WOSS_QSB="${_qsb}"
)
if(Qt6DBus_FOUND AND CMAKE_SYSTEM_NAME STREQUAL "Linux")
    target_link_libraries(wosscore PUBLIC Qt6::DBus)
    target_compile_definitions(wosscore PUBLIC WOSS_HAVE_DBUS)
endif()
qt_add_resources(wosscore "wosscore_shaders"
    PREFIX "/woss/shaders"
    BASE "${PROJECT_SOURCE_DIR}/shaders"
    FILES "${PROJECT_SOURCE_DIR}/shaders/header.glsl" "${PROJECT_SOURCE_DIR}/shaders/footer.glsl"
)
