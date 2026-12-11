# PROGRESS

## Current state
Finish and polish work remains uncommitted on `agent/v1-finish`, based on `e086587`.
This run kept the current branch and treated `.git` and the external `.factory` directory as read-only.
No commits, pushes, PR updates, external writes, or push-script writes were attempted.
The original research spec is still a draft; owner acceptance tests have not been approved.

## What works
- Seeded Python traces, C++ event simulation, four retention policies, bounded device and host memory,
  shared prefixes, pause/resume costs, multi-seed comparisons, and paired confidence intervals.
- Windows CRLF traces and strict finite numeric/config-dimension validation with regressions.
- Exported branch execution phases and aggregate block-state occupancy, replayed by React.
- Dark-first React/Vite/TypeScript lab with budget/policy/seed controls, memory chart, branch phases,
  time scrubber, paired comparison table, assumptions, light theme, and validated JSON import/export.
- Shared URLs retain workload, policy, seed, theme, time cursor, and the selected results tab.
- Import validation rejects malformed metadata, invalid parent/policy references, inconsistent sample
  counts, fractional block occupancy, duplicate seeds, and non-finite paired evidence.
- Invalid imports preserve both the last valid dataset and the current policy/tab selection.
- Explicit loading, empty, HTTP-error, import-error, and recovery states; keyboard controls and focus.
- Mobile header actions remain reachable at 320 pixels; narrow selectors use a single column.
  Memory charts and comparison tables scroll horizontally with keyboard focus and visible guidance.
- `npm run demo -- --bundled` installs frontend dependencies when needed and opens committed evidence
  with Node alone. Add `--no-open` to serve headlessly; use `npm.cmd` in restricted PowerShell.
- `npm run demo` builds/tests C++, regenerates seeded evidence, serves the lab, and requests a browser.
- Three modeled budgets, ten paired seeds per budget, three agents per seed, two trace previews.
- Recruiter README with guided exploration, architecture, screenshot, scripted results, and limits.

## Measured verification in this run
- Existing portable Python 3.11: 45 tests passed; ruff formatting/lint and strict mypy passed.
- Existing local Clang via Zig: Release build with project warnings-as-errors; 28 CTest checks passed,
  including CLI integration. The initial existing Debug test binaries also passed all 28 checks.
- Frontend format, lint, types, and production build passed.
- Six dataset-contract tests, one real HTTP bundled-demo test, and nine Chromium browser tests passed.
- Browser checks cover policy/seed selection, exports, import recovery with preserved selection,
  loading/empty/error states, tab/time deep links, mobile layout, and host-memory chart scaling.
- Automated axe checks found no WCAG AA violations in dark/light views, the evidence tab, and mobile.
  Desktop, light/mobile, and narrow-screen screenshots were inspected.
- Viewport/content widths matched at 320, 390, 768, 900, 1024, and 1440 pixels.
- Full demo rebuilt, tested, regenerated evidence, and served HTML and modeled JSON with HTTP 200.
  The bundled command separately served the correct lab and modeled JSON with HTTP 200.
- Regenerated dataset SHA-256 matches the starting bundle:
  `75478D3A34ABA8D58DABCEE59F48A8D1778E1535CA498865AAD582C1FF1E2847`.
- Logs are in `artifacts/verify/finish-polish/`; generated tool/build artifacts remain ignored.
- No functional tests are known to fail. No tests were skipped, disabled, weakened, or deleted.

## Verification limits and remaining work
- Direct `./verify --fast` cannot launch on this Windows host (Access denied); no POSIX shell was
  available on PATH. Component checks were run separately. This run does not claim a wrapper PASS.
- Default Playwright lookup lacked Chromium; browser checks used the existing `artifacts/browsers` cache.
  The compiler initially hit its default cache permissions; the existing workspace caches allowed build.
- Diff guard fails only for the pre-existing new `package-lock.json`, requiring protected-change review.
  This run did not edit protected paths. Commit-message guard passes.
- `gh issue view 4` returned HTTP 401. No authentication setup or public actions were attempted.
- Browser auto-launch, fresh dependency installation, Linux GCC, sanitizers, clang-tidy, manual
  accessibility conformance, and independent verification remain unverified in this run.
- All performance evidence is modeled from synthetic traces and assumed costs, never GPU measurements.
- One serial compute server and swap link; immediate device release on swap-out; decode allocation up front.
  No batching, fitted production workloads, pybind11, Parquet, online deployment, or per-block address histories.

## Handoff
- `COMMIT_PLAN.txt` lists the starting uncommitted changes first, then each logical change from this run.
  The existing `.git/info/exclude` ignores that plan; it was left unchanged. The root file is present.
- `handoff/Forkcache-finish-pr-body.md` contains the local review description and verification summary.
- Existing handoff scripts predate this run and target the older branch. They were left untouched and
  were not executed. `handoff/README.md` replaces their stale execution instructions with this workflow.
