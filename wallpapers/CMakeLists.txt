# Compiles every built-in wallpaper into <build>/share/wallpapeross/wallpapers/<id>/.
get_target_property(_qsb Qt6::qsb IMPORTED_LOCATION)
if(NOT _qsb)
    get_target_property(_qsb Qt6::qsb IMPORTED_LOCATION_RELEASE)
endif()

file(GLOB projects CONFIGURE_DEPENDS ${CMAKE_CURRENT_SOURCE_DIR}/*/project.json)
set(outputs)
foreach(project ${projects})
    get_filename_component(dir ${project} DIRECTORY)
    get_filename_component(id ${dir} NAME)
    set(out ${CMAKE_BINARY_DIR}/share/wallpapeross/wallpapers/${id})
    set(wrapped ${CMAKE_CURRENT_BINARY_DIR}/${id}.frag)

    add_custom_command(
        OUTPUT ${out}/shader.frag.qsb
        COMMAND ${CMAKE_COMMAND} -DHEADER=${PROJECT_SOURCE_DIR}/shaders/header.glsl
                -DBODY=${dir}/shader.frag -DFOOTER=${PROJECT_SOURCE_DIR}/shaders/footer.glsl
                -DOUT=${wrapped} -P ${PROJECT_SOURCE_DIR}/cmake/ConcatShader.cmake
        COMMAND ${CMAKE_COMMAND} -E make_directory ${out}
        COMMAND ${_qsb} --qt6 -o ${out}/shader.frag.qsb ${wrapped}
        DEPENDS ${dir}/shader.frag ${PROJECT_SOURCE_DIR}/shaders/header.glsl
                ${PROJECT_SOURCE_DIR}/shaders/footer.glsl ${PROJECT_SOURCE_DIR}/cmake/ConcatShader.cmake
        COMMENT "Compiling wallpaper ${id}"
        VERBATIM)
    list(APPEND outputs ${out}/shader.frag.qsb)

    foreach(name project.json preview.jpg scene.jpg aux.png sprites.png disk1.png disk2.png sky.png)
        if(EXISTS ${dir}/${name})
            add_custom_command(OUTPUT ${out}/${name}
                COMMAND ${CMAKE_COMMAND} -E copy ${dir}/${name} ${out}/${name}
                DEPENDS ${dir}/${name} VERBATIM)
            list(APPEND outputs ${out}/${name})
        endif()
    endforeach()
endforeach()

add_custom_target(wallpapers ALL DEPENDS ${outputs})
if(CMAKE_SYSTEM_NAME STREQUAL "Linux")
    install(DIRECTORY ${CMAKE_BINARY_DIR}/share/wallpapeross/wallpapers
            DESTINATION ${CMAKE_INSTALL_DATADIR}/wallpapeross)
endif()
