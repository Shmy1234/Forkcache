# PROGRESS (rewrite each session; newest state only; under 60 lines)

## Current goal
Base version (v0.1 slice) on branch `agent/v01-base`: seeded trace generator, C++ simulator with four
policies, experiment runner with paired comparisons. Spec and architecture are drafts for owner approval.

## Done
- `docs/spec.md` (Status: draft, pending owner approval) and `docs/architecture.md`.
- Python (verified locally, measured: ruff, mypy --strict, pytest, 45 tests): SplitMix64 RNG, trace text
  format with parser and validation, seeded generator, t-based 95% intervals, simulator port with
  subprocess adapter, experiment runner (per-policy summaries, paired differences lifecycle minus
  baseline), `python -m forkcache generate|run`.
- C++ (NOT VERIFIED LOCALLY: no compiler or CMake here; first compile happens in Linux CI): cost model
  from config, trace parser, block table (resident/swapped/dropped counters), policies `lru`, `prefix`,
  `heuristic`, `lifecycle`, event-driven simulator (serial compute server, separate swap link,
  shared prefix blocks by refcount), metrics JSON, `forkcache_sim` CLI, GoogleTest suites, CTest
  `cli_end_to_end` driving the binary from Python.

## How to run
- Python checks: `./verify --fast` (cmake steps need CMake and a compiler).
- Build: `cmake -S . -B build -DCMAKE_BUILD_TYPE=Release && cmake --build build && ctest --test-dir build`
- Compare policies: `PYTHONPATH=src python -m forkcache run --simulator build/forkcache_sim --config configs/a100_8b.conf --seeds 10 --out report.json`

## Not verified
- All C++ code and tests (hand-traced only; expected numbers in `ResumeCost` tests were derived by hand).
- Warnings-as-errors is off (`FORKCACHE_WERROR`); turn it on after the first clean Linux build.
- GoogleTest is pinned by tag `v1.15.2` only, not by hash.
- Default budget in `configs/a100_8b.conf` (4 GiB KV, 2 GiB host) is a guess; no result below is a finding.
- No results reported: every cost is modeled, never measured; the hypothesis is untested.

## Gotchas
- `pyproject.toml` and `requirements-dev.txt` are protected paths (PR needs `protected-change`).
- ruff excludes `scripts/` (protected `guard.py` does not pass the lint rules).
- AGENTS.md layout section is protected and not updated; code layout is in `docs/architecture.md`.

## Next (ordered)
1. Owner approves or edits the spec; write acceptance tests in `acceptance/`.
2. Fix whatever the first Linux CI build reports, then enable `FORKCACHE_WERROR` and clang-tidy.
3. Run 10+ seeds, inspect the lifecycle policy against baselines; tune the budget.
4. pybind11 module, web timeline from per-branch block-state events, JSON/Parquet output.
5. Fit generator lengths to public request-length distributions.

## Open questions for human
- Trace distributions and cost assumptions for the initial benchmark (see spec).
- Is a serial compute server plus one swap link enough, or is batching needed?
