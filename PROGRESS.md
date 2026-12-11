# PROGRESS

## Current state

Forkcache v3 design pass is committed on `agent/v3-design`, based on `origin/main` at
`414986b`. No protected paths changed.

- The lab uses self-hosted IBM Plex Sans and IBM Plex Mono fonts with semantic OKLCH
  and sRGB tokens across dark (`#10151d`) and warm light (`#f3f1eb`) themes, honoring
  the system `prefers-color-scheme` preference unless overridden by the URL query.
- One shared modeled time cursor links the memory occupancy plot and the extracted
  branch lifecycle tracks, highlighting the active branch phase at the cursor and
  syncing the branch inspector readout.
- The metric strip, trace panels, comparison table, and methodology view preserve all
  existing seeded trace scrubbing, deep links, JSON import and export, and modeled
  evidence boundaries without inventing metrics or changing simulator outputs.
- Restrained control transitions disable cleanly under `prefers-reduced-motion: reduce`,
  and forced-colors outlines keep chart series and active states distinct.
- README screenshots in `docs/images/` (`dashboard.png`, `dashboard-light.png`, and
  `dashboard-mobile.png`) were replaced with fresh full-page captures of the redesigned
  interface. The bundled dataset SHA-256 remains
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
| Playwright | 23 passed |
| axe WCAG 2.2 AA | Zero violations across both result views in all six audited layouts |
| Docs, hygiene, diff, and commit-message guards | Passed against `origin/main` |

The browser tests cover all 12 budget/policy combinations, keyboard scrubbing and tabs,
synchronized cursor and selected-branch phase inspection, system theme and reduced-motion
loading behavior, chart hover previews, failed-load recovery, malformed JSON imports, and
JSON export. The six audited layouts cover 1440 px dark, 1440 px light, and both themes at
375 px and 320 px, with document width equal to viewport width in both views for each.

## Verification limits

- Git for Windows ran `sh ./verify --fast`. All available steps passed; the wrapper exited
  non-zero only because `cmake` and `ctest` are unavailable on PATH, so the C++ build and
  CTest suite were skipped locally and left to GitHub CI.
- Wrapper logs are under `artifacts/verify/20261211T162600Z/`.
- `sh ./verify --full` was not run locally because it invokes `npm ci` and would reinstall
  shared `node_modules`. Diff and commit guards were run directly against `origin/main`.
- Performance evidence is modeled from synthetic workloads and assumed costs. The research
  spec remains a draft pending owner approval and acceptance tests.
