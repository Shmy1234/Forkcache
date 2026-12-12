# Forkcache

> **Branch-lifetime-aware KV-cache retention simulator in C++20 and Python that cuts modeled recomputation by 95% under memory pressure compared to LRU — inspectable in an interactive React lab.**

`C++20` · `Python 3.11` · `React + TypeScript` · `62 Python + 28 C++ + 25 Browser/Axe Tests (measured)` · `Zero GPU Required`

![Forkcache lab in dark mode showing modeled memory occupancy, branch phases, and paired policy comparisons](docs/images/dashboard.png)

## Headline Performance & Verification Summary

All throughput, recomputation, and swap figures are **modeled** from 10 paired synthetic branching workloads (seeds 1234–1243, 3 agents/seed, matched device/host cost configs in `configs/`). Test counts are **measured**.

| Metric | Result | Provenance | Source / Command |
|---|---:|---|---|
| **Memory pressure: Lifecycle-aware goodput** | **103.30 ± 8.82 tok/s** *(vs LRU 97.81 ± 8.80)* | `modeled` | `npm run demo:data` (`public/demo/*-report.json`) |
| **Memory pressure: Recomputed tokens** | **5,569.60** *(vs LRU 116,064.00 — **95.2% less**)* | `modeled` | `npm run demo:data` (`docs/results.md`) |
| **Low-pressure control (sanity baseline)** | **103.81 ± 8.68 tok/s** across all 4 policies *(0 recompute)* | `modeled` | `npm run demo:data` (`docs/results.md`) |
| **Automated verification suite** | **62 Python · 28 CTest · 10 Node · 25 Playwright/Axe (0 AA violations)** | `measured` | `sh ./verify --full` |

## Modeled results

All results **modeled**, not measured on hardware. 10 paired seeds (1234-1243), synthetic branching workloads. Goodput is mean +/- t-based 95% confidence interval half-width.

| Setup | Policy | Modeled goodput (tokens/s) | Modeled recompute (tokens) | Modeled swap (MiB) |
|---|---|---:|---:|---:|
| Memory pressure | lru | 97.81 +/- 8.80 | 116064.00 | 0.00 |
| Memory pressure | prefix | 99.83 +/- 8.72 | 76782.40 | 0.00 |
| Memory pressure | heuristic | 102.00 +/- 8.90 | 29195.20 | 22356.00 |
| Memory pressure | lifecycle | 103.30 +/- 8.82 | 5569.60 | 16003.60 |
| Balanced budget | lru | 103.81 +/- 8.68 | 0.00 | 0.00 |
| Balanced budget | prefix | 103.81 +/- 8.68 | 0.00 | 0.00 |
| Balanced budget | heuristic | 103.81 +/- 8.68 | 0.00 | 402.00 |
| Balanced budget | lifecycle | 103.81 +/- 8.68 | 0.00 | 0.00 |
| Low-pressure control | lru | 103.81 +/- 8.68 | 0.00 | 0.00 |
| Low-pressure control | prefix | 103.81 +/- 8.68 | 0.00 | 0.00 |
| Low-pressure control | heuristic | 103.81 +/- 8.68 | 0.00 | 0.00 |
| Low-pressure control | lifecycle | 103.81 +/- 8.68 | 0.00 | 0.00 |

Reproduce with `npm run demo:data`. Cost inputs are in `configs/`; raw per-seed runs and paired differences are in `public/demo/*-report.json`.

## Key Engineering Highlights & Design Tradeoffs

- **Lifecycle-aware KV-cache retention vs. classic baselines:** Tool-using LLM agents leave forked branches idle while waiting on external calls. Forkcache evaluates four policies — `lru`, `prefix` (shared-prefix reference counting), `heuristic` (recompute-vs-swap cost threshold), and `lifecycle` (branch-lifetime-aware retention) — on identical seeded traces under bounded device and host memory.
- **Single-source C++20 event simulator with paired statistics:** The C++ engine owns scheduling, shared-prefix reference counting, residency transitions, bounded host swap, and restore costs. Python drives deterministic trace generation and paired t-interval aggregation; the React lab strictly replays versioned simulator JSON rather than re-implementing policy logic in JavaScript (see [ADR 0001](docs/adr/0001-showcase-results-boundary.md)).
- **Recorded memory-pressure transition replay:** Under the occupancy chart, **Branch transition** replays the exact simulator event on `Memory pressure` (seed 1234) where branch 9 begins prefill as device memory saturates (748 → 768 blocks), letting reviewers step through dropped vs. swapped blocks in lockstep with the chart cursor, branch tracks, and shareable URL state.
- **Honest negative control built into the benchmark:** The **Low-pressure control** regime proves when retention logic adds zero modeled goodput, guarding against cherry-picked scenarios.

## Architecture

```mermaid
flowchart LR
    Seed[Seed & Workload Configs] --> Generator[Python Trace Generator]
    Generator --> Trace[Branch / Decode / Tool-Pause Trace]
    Costs[Device & Swap Cost Model] --> Engine[C++20 Event Simulator]
    Trace --> Engine
    Policies[LRU · Prefix · Heuristic · Lifecycle] --> Engine
    Engine --> Metrics[Modeled Metrics & Block Events]
    Metrics --> Stats[Python Paired Statistics]
    Metrics --> Bundle[Versioned JSON Bundle]
    Stats --> Bundle
    Bundle --> Lab[React + TypeScript Results Lab]
```

See [docs/architecture.md](docs/architecture.md), [docs/showcase.md](docs/showcase.md), [docs/spec.md](docs/spec.md), and [docs/video-notes.md](docs/video-notes.md).

## 60-Second Interactive Demo

**Instant bundled lab (Node 22.12+ only, no compiler needed):**

```sh
npm run demo -- --bundled
```

On Windows PowerShell with restricted script policy, use `npm.cmd`. Add `--no-open` in headless shells.

**Full end-to-end native reproduction (Node 22.12+, Python 3.11+, CMake 3.20+, C++20):**

```sh
npm run demo
```

To regenerate evidence using an already-built C++ engine: `npm run demo:data`.

**What to explore:** Open **Memory pressure**, toggle between **LRU** and **Lifecycle-aware**, play or step **Branch transition** (seed 1234, branch 9), scrub the timeline with arrow keys / Home / End, inspect **Low-pressure control**, and export/import full JSON datasets or share deep-link URLs.

<details>
<summary>Additional captures: Light desktop and Mobile (375 px)</summary>

![Forkcache lab in light theme](docs/images/dashboard-light.png)

![Forkcache lab on 375px mobile viewport](docs/images/dashboard-mobile.png)

</details>

## Verification & Reproducibility

```sh
python -m pip install -r requirements-dev.txt
npx playwright install chromium
sh ./verify --fast
sh ./verify --full
```

Runs Python formatting/lint/strict mypy/pytest, C++20 Release/Debug builds & CTest integration tests, ESLint/Prettier/TypeScript/Vite build, Node dataset contract & README parity tests, and Playwright + axe WCAG AA checks across dark, light, desktop, and mobile layouts (`npm run test:browser` uses local Chrome on Windows and Playwright Chromium in CI). Detailed evidence is in [PROGRESS.md](PROGRESS.md).

## Scope & Limitations

- Every performance number is **modeled** from synthetic traces and cost assumptions, never measured on GPU hardware; confidence intervals reflect seed variance, not hardware calibration error.
- Single serial compute server and single swap link; omits continuous batching, CUDA kernel behavior, network latency, and fitted production traces. Swap-out frees device blocks immediately and decode allocates blocks up front.
- Timeline visualizes branch execution phases and aggregate block-state occupancy rather than individual block addresses; restore combines recomputation and swap-in.
- Research spec remains draft pending owner-authored acceptance tests; pybind11 bindings, Parquet export, and real GPU validation are future extensions.
