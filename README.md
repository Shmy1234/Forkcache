# Forkcache

Replay a branching agent trace on a CPU and compare simulated KV-cache
recomputation under lifecycle eviction and LRU.

## In short

*AI inference memory optimization.* I built Forkcache, a simulator for managing language model memory across multiple conversation branches. I designed a cache policy that considers when paused AI agents may resume, rather than only when memory was last used. In a simulated workload with a roughly three-gigabyte memory budget, my policy reduced the number of recomputed tokens by about sixty-seven percent compared with standard least-recently-used eviction.

**Walkthrough video:** [watch the two-minute demo](docs/media/walkthrough.mp4). It walks through the real app, the key code and the measured results, with music, sound effects and burned-in captions. An [SRT copy](docs/media/walkthrough.srt) and the [image credits](docs/media/walkthrough-credits.md) are alongside.

## Replay results

Across [12 simulated replays](site/data/runs), the largest saving came on
[trace 73 at 3,072 MiB](site/data/runs/73-3072.json). Lifecycle recomputed
116,848 tokens versus 350,336 for LRU, saving **233,488 tokens (66.6%)**.
On [trace 1234 at 1,536 MiB](site/data/runs/1234-1536.json), lifecycle
recomputed zero tokens versus 57,104 for LRU. At 16,384 MiB both policies
avoided recomputation on all three traces.

## Web explorer

The [site](site) lets you browse every replay, compare budgets per trace and
ask questions about evictions in a simulated run.

![Homepage with the animated memory delta](docs/images/site-home.png)
![Dashboard with replay stats](docs/images/site-dashboard.png)

The homepage scenery is a river delta: signals flow along each channel the way
KV blocks move between kept, swapped and dropped. Dashboard figures count up
from the seeded replay data, cards and rows reveal in sequence, comparison bars
draw in and sections fade in on scroll. All motion stops when the system asks
for reduced motion.

```sh
cd site
npm ci
cp .env.example .env.local
npm run migrate
npm run seed
npm run dev
```

Fill `DATABASE_URL`, `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` in
`.env.local`; the AI and sign-in provider keys are optional. The dev server
runs at http://localhost:3237.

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

## Portable offline archive

Build a self-contained archive with the CLI wheel, native CPU simulator,
`LICENSE`, demo configs, and `examples/seed-1234.trace`:

```sh
python -m pip wheel . --no-deps -w dist/wheel
python scripts/package_bundle.py \
  --simulator build/forkcache_sim \
  --wheel dist/wheel/forkcache-0.1.0-py3-none-any.whl \
  --out dist/forkcache-portable.tar.gz
```

On Windows, pass `--simulator build/Release/forkcache_sim.exe` and
`--out dist/forkcache-portable-win64.zip`. After extracting the archive, follow
its `README.txt` to install the wheel offline into a venv and copy
`bin/forkcache_sim` into the venv script directory; `forkcache` then discovers
the sibling simulator automatically without `--simulator` or `FORKCACHE_SIM`.
