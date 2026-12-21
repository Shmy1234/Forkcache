# Public coding-agent replay

LRU won on p95 call latency, goodput and recomputation in every cell of this
single-shard experiment. We froze the corrected protocol on the June 7
development shard before evaluating any other dates. Future comparisons
should keep these filters, stream definition, clock, costs, grid and metrics
fixed and report held-out dates separately.

The previous 66.6% saving describes one synthetic
branch trace. This experiment changes both the workload and the cache unit.
It cannot isolate the effect of either change or predict GPU performance.

## Reproduce on CPU

Use Python 3.11 from the repository environment. From the root in Bash run

```sh
mkdir -p artifacts
curl -fL https://github.com/Azure/AzurePublicDataset/releases/download/ghcp-coding-agent-2026/date.2026-06-07.tar.gz -o artifacts/copilot.tar.gz
PYTHONPATH=src python -m forkcache.agent_benchmark artifacts/copilot.tar.gz artifacts/replay.json
python -m pytest -q tests/test_agent_trace.py tests/test_agent_replay.py
```

The reader checks SHA-256
`8b6da125b486aea3eb37c752adf6be14d61dd1e6a584f5967bca7077fafe8c3c`
before streaming only `date=2026-06-07/shard-0000.jsonl.gz` from the archive.
Compare with [all 27 aggregate runs](../results/copilot.json) excluding
the top-level `cpu_ns` array, which follows the same order as `rows`.
Two runs matched exactly after removing that array. No network, model weights or paid endpoint are needed after download.

Data credit goes to Microsoft Azure's
[GitHub Copilot Coding Agent Traces 2026](https://github.com/Azure/AzurePublicDataset/blob/master/GitHubCopilotCodingAgentDataset2026.md)
under the publisher's CC BY terms. See Banruo Liu, Haoran Qiu, Inigo Goiri,
Rodrigo Fonseca, Ricardo Bianchini and Esha Choukse,
[Agentic Coding in the Wild](https://arxiv.org/abs/2608.00101), 2026.
The derived report filters and aggregates metadata and adds simulated outcomes.
Keep the downloaded archive local. No conversations or session identifiers
are published here.

## Coverage and uncertainty

- The shard contains 500 sessions, 1,689 turns and 15,372 calls. We retained
  14,940 calls from 439 sessions, including 39 calls dated June 6. We excluded
  204 unsuccessful calls and 228 successes without prompt and completion counts.
  Dropping these events can hide state changes and load.
- Recorded UTC timestamps supply arrivals, rounded to microseconds with stable
  source order for ties. Observed totals are 1,018,327,377 prompt and 10,488,328
  completion tokens. All retained calls report cached counts, 14,138 positive.
- All 13,235 tool batches have a timestamp and duration. These describe tool
  execution. Blocking intervals, exact KV ownership, token identity and fork
  edges are unknown. No pauses or forks are inserted. Observed service times
  are not used to set synthetic service costs.
- Each session ordinal and anonymized model pair forms one stream. We assume
  reuse of at most the smaller of the last context length and the current
  reported cache count, zero for a cold stream or missing count. This proxy
  can overstate continuity after interleaving and miss cross-session sharing.
  Production cache behavior influences this estimate. It is not ground truth.

Of 908,958,805 reported cached tokens, 902,801,556 (99.32%) qualify under
the length cap. Of 468 streams, 180 reported positive cache counts on their
first retained call, totaling 3,526,750 tokens. Another 3,188 calls exceeded
the previous prompt plus completion by 2,630,499 tokens in aggregate. We
exclude those excess tokens. Even equal lengths can describe different
token sequences, so eligibility cannot establish a shared prefix.

## Model

The Python replay is a separate whole-context experiment. The C++ branch
simulator uses block references and explicit resume events that cannot be
recovered here. A single FCFS server takes arrivals open loop, even if prior
calls in a stream have not finished. No batching or compute/transfer overlap.
All policies use a shared oracle assumption. At service start they reserve
128 KiB per prompt and completion token using the recorded final completion
length, which a live scheduler would not yet know. We reconstruct context
sizes, eligible prefixes, predictions, residency, transfers and finish times.
Device limits are
80, 160 and 320 GiB with 160 GiB of FIFO host space throughout. JSON capacities
and peaks are in tokens. Every policy sees identical calls and costs.

LRU evicts the oldest arrival. Prefix evicts the smallest previously reused
prefix first. Lifecycle predicts the next arrival by repeating the last
interarrival interval and evicts the furthest future prediction. First and
overdue predictions get zero remaining time. At each eviction the clock
is the later of arrival and previous finish plus all spill time already
incurred on this call. Only recorded arrivals enter interval history. Ties use oldest arrival then
insertion order. Stale large prefixes and long predicted gaps can displace
active streams. None sees future calls.

All policies write a full victim only if it fits beside any pinned restore
and two rounded one-way transfers cost less than recomputing the victim.
Host pressure discards oldest spills. Reads transfer only the reconstructed
prefix. Each direction costs ceil(bytes / bytes per microsecond). At 40 us
per prefill token the continuous break-even rate is 6.5536 GB/s. Partial
reuse and unused writes raise the effective threshold. Decode costs 2 ms
per token. Recomputed tokens are eligible prefix misses within total prefill.

Latency runs from recorded arrival through queueing, transfers and final
decode. The p95 uses nearest rank. Goodput counts calls completed within
two seconds divided by seconds from first arrival to final completion,
including idle time. This is a call-level proxy for user wait. Agent task
completion, streaming first-token latency and real hardware speed are unknown.

## Simulated outcomes at 80 GiB

| GB/s | Policy | Recomputed tokens | In / out TB | p95 s | Good calls/s |
|---:|---|---:|---:|---:|---:|
| 4 | LRU | 17,085,592 | 0 / 0 | 32.66 | 0.10219 |
| 4 | Prefix | 186,509,763 | 0 / 0 | 54.62 | 0.07691 |
| 4 | Lifecycle | 79,229,622 | 0 / 0 | 35.61 | 0.09177 |
| 8 | LRU | 1,080,513 | 2.10 / 8.89 | 35.09 | 0.09951 |
| 8 | Prefix | 1,293,650 | 24.28 / 34.07 | 54.22 | 0.07717 |
| 8 | Lifecycle | 1,142,803 | 10.38 / 18.16 | 38.02 | 0.09084 |
| 32 | LRU | 1,080,513 | 2.10 / 8.89 | 29.86 | 0.10306 |
| 32 | Prefix | 1,293,650 | 24.28 / 34.07 | 33.71 | 0.09700 |
| 32 | Lifecycle | 1,145,325 | 12.48 / 20.43 | 30.76 | 0.10025 |

Faster transfers can change which predictions are overdue. Lifecycle
therefore chooses different victims at 8 and 32 GB/s. In the multiple-spill
regression, service starts at 3,000 us. A 10 us write takes the clock past
the second prediction at 3,005 us. The oldest remaining entry then spills.
Two writes and 800 us of prefill finish at 3,820 us.

LRU swaps at 8 GB/s and recomputes far less, yet writes more than four
times the bytes it reads. Its p95 only beats drop-only at the sampled
32 GB/s with 80 GiB. At 160 and 320 GiB even 32 GB/s loses to dropping
on LRU p95. No lifecycle win appeared across the tested grid.

Measured CPU overhead on Windows with CPython 3.11.9 ranged from 93.75
to 171.875 ms of process CPU per 14,940-call run. One sample per cell covers
replay and metric aggregation, excluding archive parsing and output.
Timer resolution and host load limit comparisons.

## Runtime interface and prior work

For [vLLM's compatible server](https://docs.vllm.ai/en/latest/serving/online_serving/openai_compatible_server/),
pass the decoded single-response dictionary to
`forkcache.agent_trace.runtime_call(session_ordinal, arrival_us, response)`.
Enable `--enable-prompt-tokens-details` for cached counts. Preserve caller
arrival time and sort calls before replay. Only model and usage are read.
CPU fixtures check normalization and replay parity. No live server or
runtime KV control was tested.

[InferCept](https://arxiv.org/pdf/2402.01869) compares memory waste for
preserve, discard and swap at interceptions and budgets transfers around
inference iterations. This replay makes reactive capacity decisions,
charges serialized transfers and has no interception scheduler.
[RadixAttention](https://arxiv.org/pdf/2312.07104) matches real token
prefixes in a radix tree with leaf LRU and cache-aware scheduling. Our
prefix baseline ranks whole streams by past reuse length without a tree,
cross-stream sharing or request reordering. Neither paper is a measured
competitor here.
