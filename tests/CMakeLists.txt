qt_add_executable(test_core test_core.cpp)
set_target_properties(test_core PROPERTIES MACOSX_BUNDLE OFF)
target_link_libraries(test_core PRIVATE wosscore Qt6::Gui Qt6::Test)
add_test(NAME core COMMAND test_core)

qt_add_executable(test_scene test_scene.cpp)
set_target_properties(test_scene PROPERTIES MACOSX_BUNDLE OFF)
target_link_libraries(test_scene PRIVATE wosscore Qt6::Gui Qt6::Test)
add_test(NAME scene COMMAND test_scene)
