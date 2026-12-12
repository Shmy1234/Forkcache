# Forkcache

Replay a branching agent trace on a CPU and compare simulated KV-cache
recomputation under lifecycle eviction and LRU.

## Run from a checkout

Use Python 3.11+, CMake 3.20+ and a C++20 compiler. The following shell
commands build the simulator without downloading GoogleTest.

```sh
cmake -S . -B build -DFORKCACHE_BUILD_TESTS=OFF -DCMAKE_BUILD_TYPE=Release
cmake --build build --parallel 1
python -m pip install .
python -m forkcache replay --simulator build/forkcache_sim --trace examples/seed-1234.trace --config configs/demo-pressure.conf
python -m forkcache replay --simulator build/forkcache_sim --trace examples/seed-1234.trace --config configs/demo-roomy.conf --json > replay.json
```

Use the actual executable path on Windows, typically build/Release/forkcache_sim.exe
for Visual Studio. The Python wheel contains the CLI and generator. Supply the
native executable separately or put forkcache_sim on PATH.

The pressure profile limits resident KV to 1536 MiB and the roomy profile allows
16384 MiB. Both allow 2048 MiB of host swap. Edit kv_budget_mib in a copy to
try another limit. A working set that cannot fit fails on stderr with exit 1.

Positive saved_tokens means lifecycle recomputed fewer tokens. Negative values
mean LRU recomputed fewer. JSON includes both complete runs. Inspect phases by
branch and start_us/end_us, and memory by time_us to follow resident, swapped
and dropped blocks. Multiply resident blocks by block_bytes for simulated bytes.
All reported times and costs are modeled. No model weights, GPU or account are required.

## More traces and tests

```sh
python -m forkcache generate --seed 42 --agents 8 --out custom.trace
python -m forkcache run --simulator build/forkcache_sim --config configs/a100_8b.conf --seeds 10 --out paired.json
python -m pip install -r requirements-dev.txt
python -m pytest
cmake -S . -B build-tests -DFORKCACHE_BUILD_TESTS=ON
cmake --build build-tests --parallel 1
ctest --test-dir build-tests --output-on-failure
```

The test build fetches GoogleTest 1.15.2. See [architecture](docs/architecture.md)
for the comparison contract and [specification](docs/spec.md) for modeling assumptions.
