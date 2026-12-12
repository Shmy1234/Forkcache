# CPU replay design and source audit

Inspected raw source at the cached revisions below. All three repositories were active,
unarchived and pushed on 2026-12-12. No upstream code or dependency is bundled.

- vllm-project/vllm a91cf05c7cf1 (Apache-2.0), vllm/v1/core/block_pool.py,
  get_new_blocks and free_blocks. Allocation draws from a free queue. Adopt the
  accounting principle, count shared physical blocks once. Defer benchmarking
  against the Python/PyTorch runtime until matching model and GPU access exist.
- sgl-project/sglang b9736a9efcce (Apache-2.0), python/sglang/srt/mem_cache/radix_cache.py,
  evict and inc_lock_ref. Unlocked leaves can expose evictable parents. Benchmark
  shared-prefix pressure locally against LRU, defer radix integration and direct
  serving comparisons requiring PyTorch, accelerator kernels and model weights.
- triton-lang/triton bc04fcf55a05 (MIT), python/tutorials/01-vector-add.py,
  add_kernel and benchmark. Tail masking guards partial tiles. Defer JIT kernels
  and throughput measurements requiring Triton, PyTorch and a supported GPU.

Python replay passes one trace snapshot and one cost config snapshot to isolated
C++ simulator runs. The scheduler owns simulated time and the block table owns
residency. Compare lifecycle against LRU only after both succeed. Require matching
budgets and peaks within capacity. Savings are LRU minus lifecycle in tokens,
including negative results. Keep raw timelines for offline inspection.
Test paired arithmetic, identical inputs, output formats, invalid input, and
pressure versus roomy runs with the real binary. One seed is descriptive only.

## Burst eviction

The scheduler snapshots eligible physical blocks once per allocation. At fixed
simulated time the policy comparator depends only on candidate metadata, with a
unique block key as the final tie breaker. A partial sort selects the required
prefix. Host capacity affects the swap/drop action only and is checked again
for each victim. The policy test compares this order with repeated individual
selection including tied timestamps. No wall-clock improvement is claimed.
