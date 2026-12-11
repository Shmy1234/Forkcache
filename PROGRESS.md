# PROGRESS

## Current state

Forkcache v2 polish is committed locally on `agent/v2-polish`, based on `origin/main` at
`9268ed5`. The branch has no push or merge from this pass. No protected paths changed.

- Desktop shows the memory chart and branch timeline side by side. Phone layouts keep
  experiment selectors in two compact rows and contain chart and table scrolling.
- Both themes distinguish device resident memory, host swapped memory, and the device
  budget. Chart hover previews occupancy, and clicking pins the shared time cursor.
- The scrubber supports one-percent arrow steps, ten-percent Page Up and Page Down
  steps, and Home and End. Radix tabs provide arrow-key navigation.
- Invalid JSON keeps the current results and selection. Successful imports name the
  source file and cancel any pending bundled load. Export returns the active dataset.
- The README includes rendered dark desktop, light desktop, and phone screenshots.
  Its modeled table and `docs/results.md` match the shared generator formatter and
  the committed reports. The bundled dataset SHA-256 is
  `75478D3A34ABA8D58DABCEE59F48A8D1778E1535CA498865AAD582C1FF1E2847`.

## Measured verification

Windows with Python 3.11.9, Node 26.13.1, npm 11.20.0, and local Google Chrome 158.0.8127.108.

| Check | Result |
|---|---|
| Ruff formatting | 56 files already formatted |
| Ruff lint | Passed |
| Strict mypy | Passed across 20 source files |
| pytest | 62 passed |
| Prettier, ESLint, TypeScript, and Vite production build | Passed |
| Node dataset and HTTP demo tests | 10 passed |
| Playwright | 21 passed |
| axe WCAG AA | Zero violations across both result views in all six audited layouts |
| Docs, hygiene, diff, and commit-message guards | Passed |

The browser tests round-trip all 12 budget/policy combinations and exercise keyboard
scrubbing and tabs, chart previews, failed-load recovery, malformed imports, and JSON
export. The six audited layouts cover 1440 px dark, 1280 px light, and both themes
at 375 px and 320 px. The document width matched the viewport in both views for each.
The three full-page screenshots were captured in Playwright and visually inspected.

## Verification limits

- Git for Windows ran `sh ./verify --fast`. All available steps passed. The wrapper
  returned failure because `cmake` and `ctest` are unavailable on PATH. The C++ build,
  CTest suite and CLI integration, and native evidence regeneration were skipped.
  Linux CI and its bundled Playwright Chromium were not run locally.
- Wrapper logs are under `artifacts/verify/20261211T114643Z/`. Additional local
  checks are logged under `artifacts/verify/v2-polish/`.
- Performance evidence is modeled from synthetic workloads and assumed costs. The
  research spec remains a draft pending owner approval and acceptance tests.
