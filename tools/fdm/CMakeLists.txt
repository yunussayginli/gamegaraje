cmake_minimum_required(VERSION 3.21)
project(GarajeFDM VERSION 1.2.4 LANGUAGES C CXX)
if(NOT EMSCRIPTEN)
  message(FATAL_ERROR "Emscripten araç zinciri gerekli")
endif()

set(LIBRARY_VERSION ${PROJECT_VERSION})
set(CMAKE_CXX_STANDARD 17)
set(BUILD_SHARED_LIBS OFF)
set(JSBSIM_ROOT "${CMAKE_CURRENT_SOURCE_DIR}/../../.fdm/jsbsim-${PROJECT_VERSION}" CACHE PATH "JSBSim kaynak dizini")
# Üst projenin isteğe bağlı codecov kancası tarayıcı derlemesinde kullanılmıyor.
function(add_coverage target)
endfunction()
add_compile_options(-fexceptions)
add_subdirectory("${JSBSIM_ROOT}/src" jsbsim EXCLUDE_FROM_ALL)
# FGJSBBase sürüm metninde __DATE__ ve __TIME__ kullanır. v1.2.4 arşiv zamanı.
set_property(TARGET libJSBSim PROPERTY CXX_COMPILER_LAUNCHER
  "${CMAKE_COMMAND};-E;env;SOURCE_DATE_EPOCH=1770458684")
# Emscripten soket başlıkları fd_set ve FD_SETSIZE tanımlarını dolaylı almıyor.
set_property(SOURCE "${JSBSIM_ROOT}/src/input_output/FGfdmSocket.cpp"
  TARGET_DIRECTORY InputOutput APPEND PROPERTY COMPILE_OPTIONS -include sys/select.h)
# musl strerror_r çağrısı int döndürür. libc++ için _GNU_SOURCE korunmalı.
# Yalnızca derleme kopyasında POSIX dalını seç, kaynak arşivine dokunma.
set(misc "${JSBSIM_ROOT}/src/simgear/misc")
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS "${misc}/strutils.cxx")
file(READ "${misc}/strutils.cxx" source)
string(REPLACE "defined(_GNU_SOURCE)" "(defined(_GNU_SOURCE) && !defined(__EMSCRIPTEN__))" source "${source}")
file(CONFIGURE OUTPUT strutils.cxx CONTENT "// 2026-12-31 GameGaraje: Emscripten icin POSIX strerror_r secildi.\n${source}" @ONLY)
set_property(TARGET Misc PROPERTY SOURCES "${misc}/sg_path.cxx" "${CMAKE_CURRENT_BINARY_DIR}/strutils.cxx")
target_include_directories(Misc PRIVATE "${misc}")
set_source_files_properties("${CMAKE_CURRENT_BINARY_DIR}/strutils.cxx" TARGET_DIRECTORY Misc
  PROPERTIES COMPILE_DEFINITIONS _POSIX_C_SOURCE=200809L)

add_executable(fdm bridge.cpp)
target_link_libraries(fdm PRIVATE libJSBSim)
target_link_options(fdm PRIVATE --bind --no-entry -fexceptions
  -sMODULARIZE=1 -sEXPORT_ES6=1 -sENVIRONMENT=web,worker,node
  -sEXPORTED_RUNTIME_METHODS=FS -sALLOW_MEMORY_GROWTH=1 -sSTACK_SIZE=1MB)
set_target_properties(fdm PROPERTIES SUFFIX ".mjs"
  RUNTIME_OUTPUT_DIRECTORY "${CMAKE_BINARY_DIR}/../dist")
configure_file("${JSBSIM_ROOT}/COPYING" ../dist/LGPL-2.1.txt COPYONLY)
configure_file("${EMSCRIPTEN_ROOT_PATH}/LICENSE" ../dist/Emscripten.txt COPYONLY)
configure_file("${JSBSIM_ROOT}/src/GeographicLib/LICENSE.txt" ../dist/GeographicLib.txt COPYONLY)
configure_file("${JSBSIM_ROOT}/src/simgear/xml/COPYING" ../dist/Expat.txt COPYONLY)
