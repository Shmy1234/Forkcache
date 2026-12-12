# Forkcache release readiness

Local work/release-readiness, 2026-12-12. Terminal only. Retired the standalone
website and its build, tests, generated reports and screenshots. Kept two seeded
traces, all four simulator policies and the multi-seed runner. The Python replay
command preserves both native timelines in JSON. The native scheduler ranks
burst victims once and checks host capacity per eviction.

## Local evidence

- Before edits, bash ./verify --fast failed in WSL due to missing Python dev
  tools and CMake/CTest. Used isolated Windows tools instead. No full guard
  or remote CI pass claimed. The retired package-lock.json is a protected
  deletion under the template and needs review before integration.
- Windows, Python 3.11.9, MSVC 19.44, Ninja Release. CMake configured with
  -Dgtest_force_shared_crt=ON. cmake --build artifacts/msvc -j1 succeeded.
  ctest --test-dir artifacts/msvc --output-on-failure passed 31/31 including
  burst victim order, header-only rejection, replay and the multi-seed runner.
- python -m pytest -q passed 63 tests. Ruff check and format checks passed
  on src and tests. Strict mypy passed. guard.py docs and hygiene passed.
- python -m pip wheel . --no-deps produced a Python wheel. Installed offline
  into an isolated venv. The C++ executable is supplied separately.
- On examples/seed-1234.trace, demo-pressure.conf simulated 768/768 peak
  resident blocks for both policies and 57104 vs 0 recomputed tokens (LRU vs
  lifecycle). demo-roomy.conf simulated 1859/8192 and zero recomputation for
  both. Checked text and JSON agreement and timeline bounds. Header-only input
  and a 2 MiB budget returned 1 with stderr and no partial stdout.
- These are single-fixture simulation results. No hardware or speedup claims.

## Next gate

Run the README commands and full verification in a clean hosted Linux CPU
environment with protected deletion reviewed. No external runs or publishing
were performed. Run paired seeds before drawing workload-level conclusions.
