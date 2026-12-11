cmake_minimum_required(VERSION 3.22.1)
project(peyvspell CXX)

file(GLOB HUNSPELL_SOURCES ${CMAKE_CURRENT_SOURCE_DIR}/hunspell/*.cxx)

add_library(peyvspell SHARED peyv_jni.cpp ${HUNSPELL_SOURCES})
target_include_directories(peyvspell PRIVATE ${CMAKE_CURRENT_SOURCE_DIR}/hunspell)
target_compile_definitions(peyvspell PRIVATE HUNSPELL_STATIC)
target_compile_options(peyvspell PRIVATE -fvisibility=hidden -Wno-deprecated-declarations)
# 16 KB page alignment for newer devices, and reproducible builds.
target_link_options(peyvspell PRIVATE -Wl,-z,max-page-size=16384 -Wl,--build-id=none -Wl,--exclude-libs,ALL)
target_link_libraries(peyvspell PRIVATE log)
