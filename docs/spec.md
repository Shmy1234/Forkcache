Status: draft, pending owner approval

# Forkcache spec: base version (v0.1 slice)

## Problem
An inference developer running branching agents (a root prompt that forks into several tool-using branches) must decide, under a fixed GPU memory budget, which KV-cache blocks to keep, swap to host memory or drop while branches wait on tools. Recency-only policies ignore that a branch waiting on a 10 s tool call is a better eviction victim than one waiting 100 ms. There is no cheap way to compare such policies without a GPU.

## Users and workflow
Users are inference developers and infrastructure researchers. Journey: generate a seeded agent trace, run it through the simulator under several policies with one named cost setup, and read a comparison of modeled goodput, recomputed tokens, swap traffic and peak memory with confidence intervals over seeds.

## Scope
- Required core (this slice): seeded trace generator; trace-driven simulator with memory budget, branch fork with shared prefix blocks, pause/resume, recompute and swap costs; policies LRU, refcounted prefix caching, recompute-vs-swap heuristic and lifecycle-aware; cost model from a config file; CLI; multi-seed experiment runner with paired comparisons.
- First release: pybind11 module, web timeline of block states, JSON/Parquet result files, benchmark smoke test, online demonstration.
- Later: real GPU validation, kernels, offloading experiments.

## Non-goals
- Any GPU requirement, or any claim that simulated numbers are measured tokens per second or VRAM.
- Claiming prefix caching alone is novel.
- Guaranteed speedups or memory reductions.

## Functional requirements
1. The generator produces a trace for a seed and parameters; the same seed and parameters give a byte-identical trace.
2. A trace describes branches (start time, parent, shared prefix tokens, prompt tokens) and steps (decode tokens, tool pause with actual and expected duration).
3. The simulator accepts a cost config, a trace and a policy name and prints one JSON result.
4. KV memory is accounted in fixed-size blocks; a block is resident, swapped or dropped.
5. A forked branch shares whole prefix blocks with its parent by reference count.
6. On resume a branch's blocks must all be resident; swapped blocks pay swap-in time on the link, dropped blocks pay recompute time on the compute server.
7. When resident blocks would exceed the budget the active policy chooses a victim and an action (swap or drop); blocks of the running branch are never evicted.
8. Swap capacity in host memory is bounded; a swap request beyond it becomes a drop.
9. Policies: LRU (drop), refcounted prefix caching (drop), recompute-vs-swap heuristic, lifecycle-aware (uses branch state and expected pause).
10. The result reports makespan, modeled goodput, decoded, prefilled and recomputed tokens, swap bytes in and out, evictions, peak resident blocks and resume stall, all labelled modeled.
11. The experiment runner runs N seeds for each policy, reports mean and 95% confidence interval per metric and paired differences against each baseline.
12. Unknown policy, malformed trace, malformed config or a budget too small for one branch is a clear error with a nonzero exit code.

## Nonfunctional requirements
CPU only, within 2 vCPU, 4 GB RAM and 10 GB disk. One simulation of the default fixture finishes in seconds. No ambient time or randomness in core logic.

## Success criteria
Each maps to a test; the acceptance tests are not written yet (see Open questions).
- SC1 allocated KV never exceeds the budget: simulator test `BudgetInvariant`.
- SC2 every block is in exactly one state: `BlockTable` consistency test.
- SC3 resume finds blocks or pays recompute: `ResumeCost` tests.
- SC4 same trace and policy give identical results: `Determinism` test; generator byte-identity in the Python tests.
- SC5 end to end: the experiment runner drives the built simulator over seeded traces (CTest `cli_end_to_end`).

## Research hypothesis and evaluation protocol
Hypothesis: lifecycle-aware retention increases modeled goodput under a fixed memory budget compared with LRU and refcounted prefix caching on branching agent workloads. Baselines: the three listed. Metrics: modeled goodput, recomputed tokens, swap bytes, peak memory. Seeds: at least 10, paired by seed; report confidence intervals. All costs are modeled from one named setup (8B-class model, one A100-class GPU); no GPU performance claim follows from the simulator. The base fixture is a synthetic generator, not a fitted trace; request-length fitting is future work.

## Testing decisions
Seams: C++ simulator through its public run function (policy by name); Python generator and runner through their public functions with an injected simulator; one end-to-end CTest. Good tests assert invariants and observable metrics, not internals. Policy decisions are tested on candidate lists.

## Open questions
- Which public trace distributions should fit the generator, and which licensed traces are allowed?
- Acceptance tests under `acceptance/` need owner approval before this spec is approved.
- Is the serial compute server with a separate swap link an acceptable first cost model, or is batching needed?

## Showcase extension

The read-only lab workflow and exported-data contract are in docs/showcase.md. The showcase implements the required core workflow plus JSON replay, branch-phase and aggregate-memory charts, policy comparisons, and seeded demo commands. The original first-release extensions (pybind11, Parquet, and online deployment) remain outstanding. This implementation does not change this draft's approval status or acceptance-test ownership.
