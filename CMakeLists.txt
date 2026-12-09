cmake_minimum_required(VERSION 3.20)
project(forkcache LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

option(FORKCACHE_WERROR "Treat compiler warnings as errors" OFF)
option(FORKCACHE_BUILD_TESTS "Build the test suite" ON)

function(forkcache_warnings target)
  if(CMAKE_CXX_COMPILER_ID MATCHES "GNU|Clang")
    target_compile_options(${target} PRIVATE
      -Wall -Wextra -Wpedantic -Wconversion -Wshadow -Wnon-virtual-dtor)
    if(FORKCACHE_WERROR)
      target_compile_options(${target} PRIVATE -Werror)
    endif()
  endif()
endfunction()

add_library(forkcache_core STATIC
  src/block_table.cpp
  src/cost_model.cpp
  src/policy.cpp
  src/trace.cpp)
target_include_directories(forkcache_core PUBLIC include)
forkcache_warnings(forkcache_core)

if(FORKCACHE_BUILD_TESTS)
  enable_testing()
  include(FetchContent)
  FetchContent_Declare(googletest
    GIT_REPOSITORY https://github.com/google/googletest.git
    GIT_TAG v1.15.2
    GIT_SHALLOW TRUE)
  set(INSTALL_GTEST OFF CACHE BOOL "" FORCE)
  FetchContent_MakeAvailable(googletest)

  add_executable(forkcache_tests
    tests/cpp/block_table_test.cpp
    tests/cpp/cost_model_test.cpp
    tests/cpp/policy_test.cpp
    tests/cpp/trace_test.cpp)
  target_link_libraries(forkcache_tests PRIVATE forkcache_core GTest::gtest_main)
  forkcache_warnings(forkcache_tests)
  include(GoogleTest)
  gtest_discover_tests(forkcache_tests)
endif()
