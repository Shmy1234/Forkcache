# C++

Used by: Forkcache, FleetSim (primary); Chronos (supporting).

## Toolchain
| Purpose | Tool | Setting |
|---|---|---|
| Standard | C++20 (`CMAKE_CXX_STANDARD 20`, extensions off) | |
| Build | CMake presets + Ninja; dependencies through `FetchContent` pinned by tag and hash, or vcpkg manifest with a baseline | |
| Compilers | GCC and Clang both in CI | `-Wall -Wextra -Wpedantic -Wconversion -Wshadow -Wnon-virtual-dtor -Werror` |
| Format | `clang-format --dry-run --Werror` | column limit 100 |
| Static analysis | `clang-tidy` with `bugprone-*`, `cppcoreguidelines-*`, `modernize-*`, `performance-*`, `readability-function-size`, `readability-function-cognitive-complexity` | warnings as errors |
| Sanitizers | ASan + UBSan; TSan on concurrency tests | |
| Tests | GoogleTest or Catch2 via CTest | |
| Property tests | RapidCheck | simulators, schedulers, allocators |
| Benchmarks | Google Benchmark | paired, with variance |
| Python bindings | pybind11 | bindings are an adapter, never the core |

`verify` builds and runs CTest when `CMakeLists.txt` exists.

## Design idioms
- RAII for every resource; no raw `new`/`delete`; `std::unique_ptr` for ownership, references or `std::span` for borrowing.
- Value semantics and `const` by default; small regular types for domain values (`TokenCount`, `BlockId`).
- Interfaces as abstract classes with a virtual destructor at module seams, or concepts for compile-time polymorphism on hot paths.
- Variants with `std::variant` + `std::visit` for closed sets; one factory owns construction.
- Errors: `std::expected` style result types for expected failures (a small local implementation until C++23 is adopted); exceptions only across the process boundary or for programmer errors, decided per repo in an ADR.
- Deterministic simulation: inject the clock and a seeded `std::mt19937_64`; no global RNG.

## Avoid
Owning raw pointers, C-style casts, `using namespace std` in headers, macros for code, singletons, inheritance for reuse, `// NOLINT` (the guard flags it), comments.

## Sources
C++ Core Guidelines, ISO/IEC 14882:2020, clang-tidy check list, GoogleTest, RapidCheck and Google Benchmark docs.
