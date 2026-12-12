# PROGRESS

## Current state

Forkcache design v5 is on branch `design/v5`, based on `origin/main` at `1c5a97a`.
No protected paths changed.

- Oscilloscope on deep-sea teal palette (`#0E191D` canvas, `#18272B` surface, `#E2F3EE` text,
  `#5ED7C2` accent, `#31444A` dividers) with one fixed palette and no dark/light theme toggle
  or `prefers-color-scheme` switching.
- Timeline-first layout (`web/TraceScope.tsx`): full-width memory occupancy plot with
  time-locked branch lifecycle lanes directly beneath it sharing the same x-axis and playhead,
  followed by the time scrubber, Branch transition replay and Branch inspector side by side,
  the run metric strip, and the Policy comparison table.
- Responsive layouts verified at 1440px, 1024px, 390px, and 320px with zero horizontal
  overflow and WCAG AA axe checks passing.
- Fresh screenshots captured at 1440x900 (`docs/images/dashboard.png`) and 390x844
  (`docs/images/dashboard-mobile.png`), and the obsolete light-theme screenshot was removed.

## Measured verification

Windows with Python 3.11.9 (`.venv`), Node 26.13.1, and local Google Chrome:

- `guard.py docs`, `guard.py hygiene`, `guard.py diff`: ok.
- Python: `ruff format --check`, `ruff check`, `mypy` (20 source files), `pytest` (62 passed).
- Node: `prettier --check`, `eslint`, `tsc --noEmit`, `vite build`, Node data-contract tests
  (10 passed, including README `## Modeled results` parity with `docs/results.md`), and
  Playwright + axe browser tests (26 passed across 1440px, 1024px, 390px, and 320px).

## Verification limits

- Native CMake/CTest build was not re-run locally on this frontend-only redesign branch;
  no C++ or Python engine files changed. GitHub CI runs the full matrix on the PR.
- Performance evidence remains modeled from synthetic workloads and assumed costs.
