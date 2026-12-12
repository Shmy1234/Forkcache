# PROGRESS

## Current state

Forkcache v4 is committed on `agent/v4-polish`, based on `origin/main` at `1ac3fa1`.
No protected paths changed.

- Branch transition replay: a recorded moment from the simulator, picked from the exported
  memory samples where a positive-duration prefill starts under memory pressure. On Memory
  pressure, seed 1234, branch 9 starts prefill at 43.08 s modeled; resident occupancy rises
  from 748 to 768 of 768 blocks and 8 blocks are dropped (LRU, prefix, lifecycle) or swapped
  (cost heuristic). Play, Pause, Step and Reset move through exact samples, drive the chart
  cursor and branch tracks, and store the step in the URL as `time_us`. Playback stops when
  the scene leaves the viewport or the tab is hidden; reduced motion keeps Step and Reset.
  Choreography: `docs/design/motion.md`.
- Browser tests run against a free preview port with the local Chrome channel.
- `docs/video-notes.md` lists the demo command, click path, and modeled numbers with sources.
- `.plans/desktop-feasibility.md` records the decision not to add a desktop shell.
- `npm run demo:data` regenerated the bundled dataset byte for byte (SHA-256
  `75478D3A34ABA8D58DABCEE59F48A8D1778E1535CA498865AAD582C1FF1E2847`); README results unchanged.
- README screenshots in `docs/images/` were recaptured at 1440 px (dark, light) and 375 px.

## Measured verification

Windows with Python 3.11.9, Node 26.13.1, and local Google Chrome. CMake, Ninja, and the
Zig C++ compiler from `artifacts/tools/` were on PATH, so the native steps ran locally.

`sh ./verify --fast` passed every step: docs, hygiene, ruff format and lint, strict mypy,
pytest, Prettier, ESLint, TypeScript, Node and Playwright browser tests (25 passed,
including axe checks), CMake build, and CTest. Logs: `artifacts/verify/20261212T005631Z/`.

## Verification limits

- `sh ./verify --full` was not run locally because it invokes `npm ci` and would reinstall
  shared `node_modules`. GitHub CI runs it on the PR.
- Performance evidence is modeled from synthetic workloads and assumed costs. The research
  spec remains a draft pending owner approval and acceptance tests.
