# Forkcache

A CPU simulation lab for deciding which KV-cache blocks branching agents should keep, swap, or rebuild.

Tool calls leave agent branches idle while their KV state occupies memory. Forkcache compares lifecycle-aware retention against LRU, shared-prefix caching, and a recompute-versus-swap heuristic under the same synthetic workloads and modeled device costs. No GPU is required.

## Open the lab

With Node 22.12+ installed, one command installs frontend dependencies when needed and opens the bundled simulator results:

```sh
npm run demo -- --bundled
```

On Windows PowerShell with script execution disabled, use `npm.cmd` in place of `npm`. For a headless environment add `--no-open`.

Start with **Memory pressure** and switch between **LRU** and **Lifecycle-aware**. Scrub the memory chart, select a branch to inspect its origin, then compare the paired policy results. Switch to **Low-pressure control** to see a budget where retention adds no modeled goodput. **Model & evidence** explains the assumptions and reproduction commands.

Under the memory chart, **Branch transition** replays one recorded moment from the simulator: on Memory pressure with seed 1234, branch 9 starts prefill as device memory fills, and the run drops or swaps blocks depending on policy. Play, Pause, Step, and Reset move through the exported memory samples; the chart cursor, branch tracks, and URL follow each step. Hover over the memory chart to preview occupancy. Click the plot or use the time slider to inspect the same point in the branch timeline. The slider supports arrow keys, Page Up and Page Down, and Home and End. Use the arrow keys between the result tabs. On a phone, the chart and comparison table scroll horizontally.

Import and export complete JSON datasets from the header. Copy the page URL to share the workload, policy, seed, theme, cursor, and tab for the bundled results. For an imported dataset, share the JSON file as well. For frontend development, use `npm ci` followed by `npm run dev`.

![Forkcache lab in dark mode showing modeled memory occupancy, branch phases, and paired policy comparisons](docs/images/dashboard.png)

[Light desktop screenshot](docs/images/dashboard-light.png) ? [Mobile screenshot](docs/images/dashboard-mobile.png)

## Reproduce end to end

Install Node 22.12+, Python 3.11+, CMake 3.20+, Git, and a C++20 compiler, or use the devcontainer with Node added. From the repository root:

```sh
npm run demo
```

This command installs frontend dependencies if needed, builds and tests the C++ engine, generates seeded traces and policy comparisons, starts the lab, and opens a browser. The first build downloads GoogleTest. For a headless environment use `npm run demo -- --no-open`.

To regenerate evidence with an already-built engine:

```sh
npm run demo:data
```

The showcase uses three synthetic agents per seed, ten paired seeds per budget, and two detailed trace previews. JSON outputs and source traces are bundled under `public/demo/`; the generation script also writes the table below and `docs/results.md`. Policies share the same seeded traces. Cards show a single selected run; the comparison table summarizes all seeds.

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

## Architecture

```mermaid
flowchart LR
    Seed[Seed and workload parameters] --> Generator[Python trace generator]
    Generator --> Trace[Branch / decode / tool-pause trace]
    Costs[Cost model and memory budgets] --> Engine[C++ event simulator]
    Trace --> Engine
    Policies[LRU / Prefix / Heuristic / Lifecycle] --> Engine
    Engine --> Metrics[Modeled metrics and execution events]
    Metrics --> Stats[Python paired statistics]
    Metrics --> Bundle[Versioned JSON bundle]
    Stats --> Bundle
    Bundle --> Lab[React + TypeScript results lab]
```

The simulator owns scheduling, shared-prefix references, block residency, bounded host swap, and restore costs. Python owns workload generation and statistical aggregation. The frontend replays exported outputs; selecting a policy loads another recorded simulation. It does not run a second policy implementation in the browser. See [architecture](docs/architecture.md), [dataset contract](docs/showcase.md), and [design decision](docs/adr/0001-showcase-results-boundary.md).

## Verification

```sh
python -m pip install -r requirements-dev.txt
npx playwright install chromium
sh ./verify --fast
sh ./verify --full
```

Verification runs Python and frontend checks, Playwright interactions, axe WCAG AA checks, and native build and integration tests. `npm run test:browser` uses local Google Chrome on Windows when it is installed at the standard path. CI uses Playwright Chromium. See [PROGRESS.md](PROGRESS.md) for measured verification results.

## Limitations

- Every performance number is **modeled** from synthetic traces and cost assumptions, not measured on a GPU. Intervals express seed variability, not model accuracy. The low-pressure control shows when extra retention logic changes no modeled goodput.
- The engine uses one serial compute server and one swap link. It omits batching, kernel behavior, network overhead, and production workload fitting. Swap-out frees device blocks immediately; decode allocates blocks up front. Completed branches leave cache entries available for prefix reuse and eviction.
- The timeline shows branch execution phases and aggregate block-state occupancy, not individual block-address histories. Restore combines recomputation and swap-in.
- The research spec remains a draft awaiting owner approval and owner-authored acceptance tests. pybind11, Parquet, online deployment, and real GPU validation remain future extensions.
- See [the spec](docs/spec.md) for the research hypothesis and evaluation protocol.
