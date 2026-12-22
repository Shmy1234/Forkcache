# Forkcache

When memory fills up, should a branching agent keep the KV blocks it used
most recently or the ones it expects to resume soonest? Forkcache compares
these choices on a CPU. **LRU won the held-out simulation.** Lifecycle
saved work on some synthetic traces, with no demonstrated production speedup.

## What the evidence shows

- **[Held-out Copilot replay](docs/held-out.md)**. LRU had lower simulated
  p95 latency and higher goodput than both lifecycle and prefix eviction
  in all 81 paired settings per challenger across three June shards.
  Compare within a shard. A July 2 call stretches the June 3 window to
  nearly 30 days, depressing frozen LRU goodput to 0.00372 calls/s at
  80 GiB and 4 GB/s. The [June 7 development replay](docs/agent-replay.md)
  reserves whole contexts using future completion lengths.
- **[Synthetic block simulation](site/data/runs)**. Across 12 replays the
  largest saving was [trace 73 at 3,072 MiB](site/data/runs/73-3072.json).
  Lifecycle recomputed 116,848 tokens versus LRU's 350,336, saving
  233,488 (66.6%). On [trace 1234 at 1,536 MiB](site/data/runs/1234-1536.json)
  it recomputed zero versus 57,104. Both reached zero at 16,384 MiB on all
  three traces.
- **[Measured CPU inference](docs/cpu-kv.md)**. On a tiny untrained GPT-2,
  lifecycle knew exact future reuse and reused 96 tokens per pass versus
  LRU's 32. It was slower in 4/9 published pairs and 5/9 in an
  [independent rerun](docs/offline.md#cpu-cross-check). The median ranking
  reversed. Neither run measures GPU serving or prediction errors.

The [source audit](docs/architecture.md) traces vLLM's free block queue
and SGLang's radix leaf eviction. Forkcache counts shared blocks once and
ranks eligible victims by expected wait, references and age. It models
swap versus recomputation locally without integrating either runtime.

[Build and check the Windows ZIP offline](docs/offline.md) or
[run from a checkout](#run-from-a-checkout). The [historical walkthrough](docs/media/walkthrough.mp4)
covers the explorer and earlier work ([captions](docs/media/walkthrough.srt),
[credits](docs/media/walkthrough-credits.md)).

## Web explorer

The [site](site) compares seeded synthetic replays. With Node.js, npm and
a disposable local PostgreSQL database, run the following from the repo.

![Homepage with the animated memory delta](docs/images/site-home.png)
![Dashboard with replay stats](docs/images/site-dashboard.png)

```sh
cd site
npm ci
cp .env.example .env
```

Set `DATABASE_URL` for the local database, a random `BETTER_AUTH_SECRET`
and `BETTER_AUTH_URL=http://localhost:3237` in `.env`. Both migration and
seed scripts read `.env`. With only `.env.local`, migration fails with
`url: undefined`. Leave provider keys empty for recorded answers.

```sh
npm run migrate
npm run seed
npm run dev
```

Open http://localhost:3237 and choose **Try the demo** for read-only access.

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
Replay times and costs are modeled. No model weights, GPU or account are required.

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

Build the archive from the checkout after compiling the simulator. Setuptools
uses a fresh temporary directory for each build, so native test libraries can stay in
`build/lib`. The archive includes the wheel, native CPU simulator, license,
demo configs and `examples/seed-1234.trace`.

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
