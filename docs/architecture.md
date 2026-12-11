# Architecture (base version, draft)

Scope: the v0.1 slice in `docs/spec.md`. Not approved.

## Modules and dependency direction
C++ core (`src/`, headers in `include/forkcache/`), dependencies point downward only:

1. `expected`, `types`: result type, ids, enums. No dependencies.
2. `cost_model`: config parsing and derived costs (KV bytes per token from model shape, prefill time from FLOPs, decode time from memory bandwidth, swap time from link bandwidth).
3. `trace`: trace text format and validation.
4. `block_table`: block states, reference counts, state counters.
5. `policy`: eviction interface and the four policies, plus a factory by name. Policies see candidate views only, never the table.
6. `simulator`: event-driven engine using the above. `metrics`: result record and JSON.
7. `main`: CLI adapter.

Python (`src/forkcache/`): `generator` and `trace_format` produce traces; `simulator` is a port with a subprocess adapter; `experiment` and `stats` compare policies; `cli` is the adapter. The Python side never reimplements simulation.

## Model
- Block: `block_tokens` tokens (default 16). A block key is (origin branch, index); a child reuses its parent's keys for shared prefix blocks.
- Compute server: serial. Jobs are prefill/recompute/decode of the next ready branch, ordered by (ready time, sequence).
- Swap link: separate serial resource. Swap-out frees memory immediately and occupies the link; swap-in occupies the link and delays the resume.
- A decode step allocates all its blocks up front (documented simplification). The running branch's blocks are pinned.
- A paused branch is visible to policies with its expected resume time; once the actual resume time has passed it is ready and its blocks are next used now.
- Costs: all times are modeled from the cost config, never measured.

## Trace format
Line based, text. Header `forkcache-trace 1`. `branch <id> <start_us> <parent|-1> <fork_tokens> <prompt_tokens>` starts a branch; following `decode <tokens>` and `pause <actual_us> <expected_us>` lines are its steps. Ids are 0..n-1 in order, a parent has a lower id and an earlier or equal start, and the last step is a decode.

## Config format
`key=value` lines: `layers`, `kv_heads`, `head_dim`, `dtype_bytes`, `block_tokens`, `params_billion`, `gpu_tflops`, `gpu_mfu`, `gpu_hbm_gbps`, `pcie_gbps`, `kv_budget_mib`, `host_swap_mib`.

## Decisions
The static showcase boundary and frontend dependencies are recorded in `docs/adr/0001-showcase-results-boundary.md`. The build still defaults warnings-as-errors off; local showcase verification explicitly enables `FORKCACHE_WERROR`. Linux compiler verification remains outstanding.

## Showcase dependency direction

Node tools orchestrate CMake, the Python CLI, and the C++ CLI into versioned JSON. The React/Vite/TypeScript page reads validated JSON only. It never imports Python or implements policy simulation. See docs/showcase.md for the dataset contract and user workflow.
