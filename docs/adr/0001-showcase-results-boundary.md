# 0001: Export simulator evidence to a static lab

Status: implemented for the showcase; research spec remains a draft.

## Context

The recruiter workflow must work without a GPU or a running application backend. The existing C++ simulator is the authority for modeled execution. Reimplementing it in the browser would create two models with different semantics.

## Decision

The C++ result record carries executed branch phases and aggregate memory snapshots. Python retains responsibility for seeded workloads, paired policy experiments, and confidence intervals. Node composes these outputs into a versioned dataset; React consumes this data only. The static lab never computes replacement simulation results.

The frontend adds React, Vite, TypeScript, and Radix Tabs with a committed npm lockfile. Charts use SVG and shared CSS tokens; native selects, buttons, and range controls supply keyboard semantics. Native controls and CSS avoid additional styling and chart dependencies. Browser tests use Playwright and axe. The frontend dependency manifests require protected-change review.

The demo uses three synthetic agents per seed, ten paired seeds per budget, and two detailed trace previews. It includes constrained, balanced, and low-pressure budgets. The browser shows single-seed cards separately from multi-seed confidence intervals.

## Consequences

The lab is a read-only replay of exported outputs. Changing policy or budget selects another recorded run rather than executing C++ in the browser. The full command builds and tests the engine, regenerates outputs, and starts the local page. A recruiter can also inspect bundled outputs with only Node installed.

Memory snapshots reflect allocation decisions in the model, including immediate device release on swap-out. Branch phases distinguish tool waits, compute queues, prefill, decode, and restore; restore combines recomputation and swap-in. They are not per-block address histories. Duplicate memory timestamps are collapsed to the final allocation state at that timestamp in the dashboard bundle; the C++ output retains every transition.

Alternatives: a browser-side simulator would duplicate the model; a server backend would add deployment and runtime dependencies; a plotting library is unnecessary for two small SVG views. Parquet, pybind11, GPU validation, and deployment remain separate extensions.