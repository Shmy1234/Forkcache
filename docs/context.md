# Forkcache: context
## Delivery contract
- Terminal / CLI only. Open directly in the working tool. No marketing homepage.
- Release scenario: Replay a branching trace with memory limits, compare recomputation to LRU in plain text and JSON.
- Use this repository's own ignored .env. Keep the CPU fixture runnable without paid services.
- Verify failure handling, clean install, packaging and online CPU execution. Record commands and gaps in PROGRESS.md.
## Purpose
Branching agents pause for tools and later resume, creating difficult KV-cache retention decisions. Forkcache studies lifecycle-aware scheduling for inference developers and infrastructure researchers through a working CPU simulator.
## Required release
- A C++ trace-driven KV-cache lifecycle and scheduling simulator.
- Memory budgets, branching, pause/resume and recomputation costs.
- Baseline policies and CPU reference correctness tests.
- A reproducible lightweight online demonstration.
## Optional extensions
- Optional: short real GPU tests with verified hardware and compatible vLLM/SGLang versions.
- Optional: CUDA/Triton kernels, selective quantization and offloading experiments.
- Optional: Python SDK. Keep profiling in the terminal.
## Out of scope
- Mandatory GPU, multi-GPU or datacenter access.
- Reporting simulated goodput as measured tokens per second or VRAM usage.
- Claiming prefix caching alone is novel.
- Guaranteed appendix speedups or memory reductions.
## Stack
- C++ for cache-block lifecycles, memory accounting and scheduling.
- Candidate: CMake for native builds.
- Python for trace analysis, experiment comparisons and the optional SDK.
- Optional technologies: vLLM/SGLang for real inference comparisons; CUDA/Triton for GPU kernels.
- Optional technology: pybind11 for Python bindings.
## Engineering constraints
- Build, test, benchmark, package and demonstrate the CPU core online without mandatory spend.
- Start with the unverified planning envelope of 2 vCPUs, 4 GB RAM and 10 GB storage.
- Use GitHub Actions for builds, tests, benchmark smoke tests and release packaging.
- Seed traces and scheduling experiments; document memory and recomputation assumptions.
- Use licensed traces or reproducible generated fixtures.
- Verify GPU access and compatibility before optional validation.
## Evidence rules
- Label simulated memory, latency, recomputation and goodput as simulation outputs.
- Separate measured CPU runtime from modeled inference costs.
- Real GPU claims require actual hardware measurements and recorded software versions.
- Use repeated paired comparisons and disclose variation and shared-host limits.
- Existing implementation. Verify from a clean install before any release claim.
## Key risks
- Simulation assumptions may poorly represent real agent workloads.
- Optional GPU validation depends on unverified online access.
## Open questions for the owner
- Which trace workloads and cost assumptions should define the initial benchmark?
- Which online CPU environment and fallback can support the complete release?
- Should real GPU integration follow the simulator release if permitted access becomes available?

## Local release path
Use `forkcache` (or `python -m forkcache`) with `FORKCACHE_SIM` pointing to
`forkcache_sim`:
- `forkcache validate --trace examples/seed-1234.trace [--json]`
- `forkcache replay --config configs/demo-pressure.conf --trace examples/seed-1234.trace [--json]`
- `forkcache benchmark --config configs/demo-pressure.conf --seeds 3 --seed-base 1234 --agents 3 [--json]`
The CLI snapshots inputs, separates modeled metrics from measured CPU runtime,
and emits plain text or JSON. See README.md for packaging and docs/architecture.md
for the upstream review.
