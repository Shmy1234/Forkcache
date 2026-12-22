# Held-out Copilot replay

LRU had lower simulated p95 and higher goodput than each challenger in all
81 paired settings per challenger. The June 7 recomputation result did
not always carry over. The [protocol](held-out-protocol.md) was committed
at a8a9637 before scoring. [All 243 rows](../results/held-out.json) include
each policy's differences from the LRU row on the same calls, arm, device
and link. No dates, grid cells or policies were replaced or omitted.

## Eligibility

Each shard had 500 sessions. All 2,000 IDs including June 7 were present
and unique within and across shards. No raw IDs are in the report. This
check cannot detect aliases, shared users or shared task content. Counts
below use the development filters. All accepted calls reported cache counts.

| June | Calls | Unsuccessful | Invalid success | Kept | Kept sessions | Off-date kept | Frozen eligible tokens | Prompt-only eligible |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 14,457 | 181 | 175 | 14,101 | 457 | 52 | 814,716,344 | 813,661,232 |
| 2 | 14,910 | 193 | 133 | 14,584 | 449 | 20 | 884,175,727 | 883,052,664 |
| 3 | 15,496 | 187 | 155 | 15,154 | 460 | 46 | 792,998,645 | 791,773,889 |

UTC windows overlap. June 1 includes two May 29 calls and June 3 includes
one July 2 call. The latter stretches the frozen 80 GiB, 4 GB/s LRU run
to 2,586,585 simulated seconds and depresses goodput to 0.00372 calls/s.
The same setting spans 297,176 and 86,607 seconds on the first two shards.
Keep idle time in the denominator. Compare within shard before averaging.
Three adjacent date partitions and a single shard index per date give
little information about other weeks or workload composition.

## Paired outcomes

Mean extra p95 seconds across the three dates, prefix / lifecycle relative
to LRU. Each date receives equal weight. Lower is better.

| GiB | GB/s | Frozen | Prompt-only | Incremental |
|---:|---:|---:|---:|---:|
| 80 | 4 | 64.864 / 4.153 | 64.902 / 4.115 | 64.864 / 4.075 |
| 80 | 8 | 51.547 / 3.809 | 52.098 / 3.772 | 51.547 / 3.752 |
| 80 | 32 | 2.912 / 0.732 | 2.947 / 0.735 | 2.912 / 0.729 |
| 160 | 4 | 61.949 / 6.409 | 62.181 / 6.475 | 61.949 / 6.276 |
| 160 | 8 | 47.631 / 6.588 | 48.031 / 6.582 | 47.631 / 6.433 |
| 160 | 32 | 4.308 / 1.315 | 4.336 / 1.350 | 4.308 / 1.313 |
| 320 | 4 | 26.618 / 5.253 | 26.655 / 5.386 | 26.618 / 5.427 |
| 320 | 8 | 24.164 / 4.849 | 24.256 / 4.839 | 24.164 / 4.562 |
| 320 | 32 | 2.436 / 1.174 | 2.401 / 1.156 | 2.436 / 1.157 |

Mean signed differences across 27 date-setting pairs per row. Ranges are
observed extremes, without confidence bounds. The same calls recur across
settings. No paired differences tied on these three metrics.

| Arm | Policy | p95 s (range) | Good calls/s | Recomputed millions | Fewer recomputes |
|---|---|---:|---:|---:|---:|
| Frozen | Prefix | 31.825 (1.625 to 122.426) | -0.008373 | 55.857 | 2 |
| Frozen | Lifecycle | 3.809 (0.508 to 11.247) | -0.003930 | 23.407 | 1 |
| Prompt-only | Prefix | 31.979 (1.616 to 122.995) | -0.008370 | 55.728 | 2 |
| Prompt-only | Lifecycle | 3.823 (0.459 to 11.247) | -0.003934 | 23.357 | 1 |
| Incremental | Prefix | 31.825 (1.625 to 122.426) | -0.008373 | 55.854 | 2 |
| Incremental | Lifecycle | 3.747 (0.508 to 10.970) | -0.003910 | 23.008 | 0 |

All reversals occurred at 80 GiB. On June 2 at 8 and 32 GB/s prefix saved
1,009,966 recomputed tokens each (1,010,226 prompt-only), yet frozen p95
rose 65.228 and 3.940 seconds. On June 3 at 8 GB/s lifecycle saved 15,663
tokens in frozen and prompt-only, losing that advantage under incremental
growth. Its worst frozen p95 penalty was 11.247 seconds on June 2 at
160 GiB and 8 GB/s.

Relative to the same 81 frozen rows, excluding previous output from the
prefix cap changed mean p95 by +105 ms (range -84 to +1,039 ms). This
reduces the set counted as recomputable. Token identity remains unknown.
Incremental growth changed 22 of 81 p95 values, averaging -21 ms over
all 81 (range -620 to +485 ms). Only the event source uses the recorded
output count to end decode. The cache admits the prompt, finishes reads
and prefill, then reserves each next token before its 2 ms step. Spill
decisions see elapsed compute and serialized writes. The host restore
pin is released before growth. These arms vary one assumption at a time.
No runtime integration, GPU timing or default policy change follows.

## Peak correction in #20

At 9866cda, a three-token resident plus a one-token prompt and two decode
steps reported four tokens on a five-token device. The first step filled
the device. The second spilled the resident and left three tokens. Decode
occupancy only increases between spills, so recording capacity immediately
before eviction and sampling at the end captures the exact maximum.

Against 9866cda, 72 of 81 incremental device peaks rose by 1 to 17 tokens.
All other deterministic fields across 243 rows matched, including host
peaks, traffic, latency and paired differences. The 27 June 7 rows matched
the development report. A separate local simulation used ordered resident
and FIFO host maps, counted each incremental token, and checked both peaks,
budgets, FCFS elapsed time and p95 on all 270 rows. The generated LRU test
in tests/test_sensitivity.py compares against per-token resident sums.
The queued regression includes a three-token write and finishes at 4,163 us
with p95 of 4,162 us.

The original clean full run (20261222T010341Z) and pre-edit fast baseline
(20261222T013525Z) passed 107 Python and 31 native tests at 9866cda.
Both used Git Bash, Windows CPython 3.11.9, CMake 4.5.1 and the existing
Debug Ninja build (1.13.2.git.kitware.jobserver-pipe-1) with Zig 0.13.0
in C++ mode. A separate scratch Ninja/MSVC build had native failures and
a stall before this Python change. That environment remains unresolved.

## Replication and CPU cost

Use the [June 7 setup and attribution](agent-replay.md) first. From the
root with CPython 3.11 in Bash, keep all downloads under ignored artifacts.
The runner checks the pinned Microsoft Azure CC BY 4.0 source files, all
four archive digests and development parity. The report aggregates filtered
metadata and simulated results. Compare repeated runs excluding process CPU.

```sh
set -e
mkdir -p artifacts/held
cd artifacts/held
ref=77ed9f007086c68a9780a2091a1259523fef508d
for f in LICENSE GitHubCopilotCodingAgentDataset2026.md; do
  curl -fsSL --retry 3 https://raw.githubusercontent.com/Azure/AzurePublicDataset/$ref/$f -o $f
done
echo '9bbc1ea9fe5c96df01b311a2ac864d5b18fc87b9948bfd14770e4b44db755ee9  LICENSE
13b99fc6c34d90f05d10a4c6f1c80c36e296bbe837a56c2ad05b07273cab000b  GitHubCopilotCodingAgentDataset2026.md' | sha256sum -c -
for day in 01 02 03; do
  file=date.2026-06-$day.tar.gz
  curl -fsSL --retry 3 https://github.com/Azure/AzurePublicDataset/releases/download/ghcp-coding-agent-2026/$file -o $file
  sha256sum $file
done
cd ../..
PYTHONPATH=src python -m forkcache.held_out artifacts/held artifacts/repeat18.json
python - <<'PY'
import json
from pathlib import Path
def stable(name):
    data=json.loads(Path(name).read_bytes())
    for shard in data.values():
        for row in shard["rows"]:
            del row["cpu_ns"]
    return data
assert stable("results/held-out.json")==stable("artifacts/repeat18.json")
PY
python -m pytest -q tests/test_agent_*.py tests/test_held_*.py tests/test_sensitivity.py
./verify --fast
./verify --full
```

Measured Windows CPython 3.11.9 process CPU per replay including metrics,
excluding parsing, validation and JSON output. The 81 frozen runs took
12.609 s total (63 to 297 ms each), prompt-only 11.984 s (94 to 234 ms)
and incremental 81.578 s (656 to 1,609 ms). Total 106.172 CPU seconds,
down 6.141 s from 112.313 s at 9866cda. One sample per cell, coarse timer
resolution and host load preclude attributing this difference to the fix.
Per-token iteration adds simulator overhead. Costs do not measure inference.
