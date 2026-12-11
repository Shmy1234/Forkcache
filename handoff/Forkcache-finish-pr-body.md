Tool-using agent branches hold KV state while idle. This change makes retention tradeoffs inspectable in a reproducible CPU lab: generate seeded workloads, run four C++ retention policies, and inspect modeled branch phases, memory occupancy, and paired confidence intervals.

The React/Vite/TypeScript lab replays the engine's outputs across three memory budgets. It includes dark/light themes, validated JSON import/export, loading/empty/error recovery, and URLs that retain workload, policy, seed, theme, cursor, and the evidence tab. Invalid imports preserve the current view. Mobile headers, selectors, charts, and comparison tables have readable layouts and keyboard paths. The README explains the problem, guided workflow, architecture, generated results, and model limitations.

Run `npm run demo -- --bundled` to install frontend dependencies when needed and open committed evidence with Node alone. Run `npm run demo` to rebuild/test the engine and regenerate evidence first. Both support `--no-open`. Restricted Windows PowerShell users can invoke `npm.cmd`.

## Validation

Measured on the existing Windows toolchain in this finish run:

- Python: 45 tests passed; ruff format/lint and strict mypy passed.
- C++: Release build with project warnings-as-errors and 28 CTest checks passed, including CLI integration. Initial existing Debug test binaries also passed 28 checks.
- Frontend: formatting, lint, types, production build, six dataset-contract tests, one real HTTP demo test, and nine Chromium browser tests passed.
- Browser coverage includes policy/seed selection against simulator evidence, export, loading/empty/error recovery, rejected imports preserving policy/tab, cursor/tab URL restoration, mobile layout, and host-memory chart scaling.
- Automated axe checks found no WCAG AA violations in dark/light views, the evidence tab, and mobile. Screenshots were inspected. Viewport/content widths matched at 320, 390, 768, 900, 1024, and 1440 pixels.
- Full regeneration and bundled demo modes both served the correct lab and modeled dataset with HTTP 200. Browser auto-launch and fresh dependency installation remain unverified.
- Regenerated dataset SHA-256 matched the starting bundle: `75478D3A34ABA8D58DABCEE59F48A8D1778E1535CA498865AAD582C1FF1E2847`.
- No tests were skipped, disabled, weakened, or deleted. No acceptance tests or protected paths were edited during this polish run.

Component-check summary; direct `./verify --fast` could not launch on this Windows host, so this is not a claim that the wrapper passed:

```text
PASS docs and hygiene guards
PASS Python formatting, lint, types, 45 tests
PASS frontend formatting, lint, types, production build
PASS 7 Node tests (6 dataset contract + 1 demo HTTP)
PASS 9 Chromium browser tests, including automated axe checks
PASS Release build and 28 CTest checks
PASS full-demo HTTP smoke and deterministic dataset hash
PASS commit-message guard and git diff --check
FAIL diff guard: pre-existing new package-lock.json requires protected-change review
```

Evidence: `artifacts/verify/finish-polish/`. The final browser rerun is recorded in `node-browser-final.log`. Logs and portable tools remain ignored. Default Chromium lookup and compiler-cache permissions were resolved with the already-existing workspace caches; no toolchain installation was performed.

## Owner review and limits

The pre-existing frontend manifest/lockfile needs owner review; the diff guard specifically flags `package-lock.json`. This polish run adds no dependencies and does not edit protected files.

All performance evidence is modeled from synthetic traces and assumed costs. It is not GPU measurement. The model uses serial compute and a separate swap link, immediate device release on swap-out, and up-front decode allocation. The lab replays outputs instead of simulating in the browser. The research spec and acceptance tests still await owner approval. Linux GCC, sanitizers, clang-tidy, independent verification, full manual accessibility conformance, pybind11, Parquet, online deployment, and hardware validation remain outstanding.

This is a local review draft on `agent/v1-finish`. No commits, PR updates, pushes, push-script writes, or external `.factory` writes were attempted. `COMMIT_PLAN.txt` records the starting changes followed by this run's logical changes. The older handoff scripts were left untouched and were not executed.
