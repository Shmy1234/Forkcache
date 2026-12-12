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

## Round 2 evidence (2026-12-12)

- Deterministic trace validation (`forkcache validate --trace ... [--json]`):
  validates header, branch ordering, parent references, positive step values,
  non-empty traces, canonical formatting, and deterministic SHA-256 digest.
  On `examples/seed-1234.trace`: 15 branches, 68 decode / 53 pause steps,
  49,975 prompt / 16,289 decode tokens, canonical=yes, SHA-256
  `be84c9c3d190f675ac31ac1b321e89b000a4e989fa9b7f17da495e299bc07c31`.
- Reproducible paired CPU benchmark suite (`forkcache benchmark`): runs all
  four policies (`lru`, `prefix`, `heuristic`, `lifecycle`) across paired seeds,
  separating modeled inference metrics from measured host CPU runtime. On
  `configs/demo-pressure.conf` with 3 paired seeds (`1234..1236`, 3 agents):
  mean recomputed tokens were LRU 135,872.0 (stdev 70,447.0), prefix 90,128.0,
  heuristic 34,970.7, lifecycle 6,138.7 (stdev 9,839.8); tokens saved vs LRU
  129,733.3 +/- 157,965.2 (95% CI); measured host CPU runtime 5.971s.
- CLI distribution & packaging: added `[project.scripts]` `forkcache` console
  entry point and `FORKCACHE_SIM` env setting. Built wheel with
  `python -m pip wheel . --no-deps`, installed offline into `artifacts/clean`,
  and verified `forkcache --help`, `validate`, `replay`, `benchmark`, and
  negative cases (empty trace, invalid `FORKCACHE_SIM`, missing config).
- Verification: `pytest -q` passed 74 tests, `ruff check` and `ruff format
  --check` passed on 24 files, strict `mypy` passed on 25 source files.

## Round 3 evidence (2026-12-12)

- Simulator auto-discovery: `settings.discover_simulator()` locates a sibling
  `forkcache_sim[.exe]` next to the venv Python executable (or bundled `bin/`
  or `PATH`), while honoring explicit `FORKCACHE_SIM`.
- Portable archive builder (`scripts/package_bundle.py`): packages the offline
  Python wheel, native CPU simulator, `LICENSE`, `configs/demo-pressure.conf`,
  `configs/demo-roomy.conf`, `examples/seed-1234.trace`, and `README.txt` into
  a `.zip` or `.tar.gz` archive.
- Clean-extract smoke & negative test: built
  `artifacts/bundle/forkcache-portable-win64.zip`, extracted outside the repo
  into a fresh temp directory with `FORKCACHE_SIM` unset, installed the wheel
  offline into `.venv`, copied `bin/forkcache_sim.exe` into `.venv/Scripts/`,
  and ran `forkcache validate`, `forkcache replay` (LRU 57,104 vs lifecycle 0),
  and `forkcache benchmark` (2 paired seeds: LRU mean 34,528.0 vs lifecycle 0.0,
  measured CPU runtime 2.570s) with no `--simulator` flag. Negative test on an
  empty trace exited 1 with clean stderr.
- Website cleanup & source build review: confirmed no website files or Node
  dependencies remain (only generic `[ -f package.json ]` template guards in
  `verify` / `.github/workflows/verify.yml`). Source CMake/CTest build path
  preserved.
- Verification: `pytest -q` passed 75 tests, `ruff check` and `ruff format
  --check` passed on 24 files, strict `mypy` passed on 26 source files,
  `guard.py docs` and `guard.py hygiene` passed.

## Portable acceptance fixes (2026-12-12)

- Static MSVC runtime (`CMakeLists.txt`): added `FORKCACHE_STATIC_MSVC_RUNTIME`
  (`/MT`) and rebuilt `artifacts/msvc-portable/forkcache_sim.exe` in Release.
  `dumpbin /imports` confirmed only `KERNEL32.dll` (zero `MSVCP140`,
  `VCRUNTIME140`, `VCRUNTIME140_1`, or `api-ms-win-crt-*` imports).
- Actionable missing simulator diagnostic (`src/forkcache/simulator_process.py`):
  `FileNotFoundError` now raises `SimulatorError` pointing to `Copy-Item`,
  `FORKCACHE_SIM`, or `--simulator PATH` (covered by `test_cli.py`).
- Native `--help` (`src/main.cpp`): `--help` / `-h` prints usage to stdout and
  exits `0`.
- Regenerated `artifacts/bundle/forkcache-portable-win64.zip` (SHA-256
  `710F51E8DA95E0BD4EF0648CED36665E09C544FDC33B8DF48CBD573676E703AD`).
- Verification: `pytest -q` passed 76 tests, `ruff check` and `ruff format
  --check` passed on 24 files, strict `mypy` passed on 26 source files.

## Final local release-readiness pass (2026-12-12)

- Trace validation parity (`src/trace.cpp`, `src/forkcache/trace_format.py`):
  rejected root branches (`parent_id == -1`) with non-zero `fork_tokens` in both
  C++ and Python, rejected `parent < -1` and trailing fields on branch/step
  records in C++, and added regression tests in `tests/test_trace_format.py` and
  `tests/cpp/trace_test.cpp`.
- Portable bundle instructions (`scripts/package_bundle.py`): added
  `cd forkcache-portable` to Windows PowerShell and Linux/macOS quick-install
  instructions in `README.txt` and removed the module docstring flagged by
  `guard.py diff`.
- Deterministic CI smoke (`.github/workflows/verify.yml`, protected change):
  added a Linux `Portable bundle and benchmark smoke` job step that builds the
  Release simulator, wheels the CLI, packages `forkcache-portable-linux.tar.gz`,
  extracts into a fresh temp directory, installs offline, and runs `validate`,
  `replay`, and `benchmark` (`--seeds 2`).
- Static runtime & release artifact: rebuilt `artifacts/msvc-portable/forkcache_sim.exe`
  (`dumpbin /imports` confirmed `KERNEL32.dll` only) and packaged
  `artifacts/release/forkcache-portable-win64.zip` (SHA-256
  `06B81CDFDD716DB51711202A0F90F33B86298DD9E7CF7685EEFCE79BE4A74301`, also synced
  to `artifacts/bundle/forkcache-portable-win64.zip`). Clean-directory Windows
  extraction smoke passed (`validate`, `replay`, `benchmark`).
- Retired website test coverage: `web/e2e/{accessibility,lab,replay}.spec.ts`
  were removed with the standalone website; equivalent CLI replay, validation,
  benchmark, and negative-path behavior is covered by `tests/test_cli.py`,
  `tests/test_validate.py`, `tests/test_benchmark.py`, and `tests/test_trace_format.py`.
- Verification: `pytest -q` passed 77/77, `ctest` passed 31/31, `ruff check`
  and `ruff format --check` passed on 59 files, strict `mypy` passed on 26 files,
  `guard.py docs` and `guard.py hygiene` passed, `git diff --check origin/main...HEAD`
  passed (exit 0). Remaining `guard.py diff` findings are only the 3 disclosed
  protected paths (`.github/workflows/verify.yml`, `package-lock.json`,
  `pyproject.toml`) and the 3 retired `web/e2e/*.spec.ts` files.

## Adversarial validation, JSON error & reproducibility pass (2026-12-12)

- Adversarial trace validation parity (`src/forkcache/trace_format.py`, `src/trace.cpp`):
  rejected zero-duration pauses (`pause 0 ...` / `pause ... 0`) in C++ to match
  Python; rejected NUL bytes, underscored integer literals (`1_000`), leading
  `+`, and non-ASCII digits in Python; preserved accurate 1-based line numbers
  across blank lines.
- Machine-readable CLI error handling (`src/forkcache/cli.py`): when `--json` is
  set, `validate`, `replay`, `benchmark`, and `SettingsError` failures emit
  structured JSON (`error`, `error_type`, `exit_code`) on stderr with empty
  stdout.
- Benchmark reproducibility metadata (`src/forkcache/experiment.py`,
  `src/forkcache/benchmark.py`): added `config_sha256` and per-seed
  `trace_digests` (SHA-256) to benchmark/experiment JSON reports.
- Rebuilt static-runtime `artifacts/msvc-portable/forkcache_sim.exe`, wheel, and
  `artifacts/release/forkcache-portable-win64.zip` (SHA-256
  `F1AEBF9AB2CC04F6118BCFE2458AEE1981B00422199DC3FB58ED9F8F5141C780`, synced to
  `artifacts/bundle/forkcache-portable-win64.zip`) and passed clean-directory
  extraction smoke (`validate --json`, `benchmark --json`).
- Verification: `pytest -q` passed 82/82, `ctest -j 1` passed 31/31,
  `ruff check` and `ruff format --check` passed on `src` and `tests`, strict
  `mypy` passed on 14 source files, `guard.py docs` and `guard.py hygiene`
  passed.

## Next gate

Run the README commands and full verification in a clean hosted Linux CPU
environment with protected deletion reviewed. No external runs or publishing
were performed. Run paired seeds before drawing workload-level conclusions.
