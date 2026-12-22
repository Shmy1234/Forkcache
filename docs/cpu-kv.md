# Local CPU KV experiment

This is an opt-in Windows x64 inference run. The [frozen protocol](cpu-kv-protocol.md)
precedes measurement. The [observations](../results/cpu-kv.json) contain
one list per arm, then pass, then request in ABCABACBA order. Times are
wall-clock nanoseconds measured around CPU work. No replay timestamps,
modeled transfer costs or external requests contribute.

## Runtime choice

On Windows 11 Home 10.0.26300, CPython 3.11.9, Ryzen 7 5825U (8 physical
cores, integrated Radeon, 16101444 KiB visible RAM), neither serving
runtime was installed. Reproduce the native wheel checks from PowerShell.

```powershell
python -m pip install --dry-run --only-binary=:all: vllm
python -m pip install --dry-run --only-binary=:all: sglang
python -m pip install --dry-run --only-binary=:all: "sglang[srt]==0.5.2"
```

pip 24.0 found no vLLM distribution. SGLang resolved to 0.5.2 for
the base package but the server extra failed on sgl-kernel==0.3.9.post2.
This finding covers the native interpreter only. WSL Ubuntu was listed
but no Linux build or serving stack was tested.

[Transformers 4.48.3 (Apache 2.0)](https://github.com/huggingface/transformers/blob/v4.48.3/LICENSE)
runs GPT-2 on [PyTorch 2.8.0 (BSD)](https://github.com/pytorch/pytorch/blob/v2.8.0/LICENSE)
with [NumPy 2.2.6 (BSD)](https://github.com/numpy/numpy/blob/v2.2.6/LICENSE.txt).
Weights are seeded, local and untrained. No third-party weights or
tokenizer are needed. Greedy tokens can repeat, so the oracle compares
all 128 logits at every step as well as token IDs.

## Reproduction

From a clean checkout with Zig 0.13.0 on PATH and Python 3.11.9,
use PowerShell. Keep the optional environment and library under the
ignored artifacts directory. Run only a locally built library.

```powershell
python -m venv artifacts/kv23
artifacts/kv23/Scripts/python -m pip install --only-binary=:all: torch==2.8.0 transformers==4.48.3 numpy==2.2.6
zig c++ -std=c++20 -O2 -shared -Iinclude experiments/cpu_kv/policy.cpp src/policy.cpp -o artifacts/kv_policy.dll
artifacts/kv23/Scripts/python experiments/cpu_kv/check_kv.py
artifacts/kv23/Scripts/python experiments/cpu_kv/measure.py
Get-FileHash artifacts/cpu-kv.json,artifacts/kv_policy.dll
```

The runner writes a new local report under artifacts. Compare IDs, weight
digest and counters across runs. The weights hash concatenates sorted
state dictionary names in UTF-8 and contiguous tensor values in native
byte order. Timings and binary hashes can vary between builds.

## What the cache controls

Each entry owns a clone of both K and V tensors from each layer.
The key is the complete prefix. SHA-256 binds those IDs to the stored
tensor shapes, dtypes and bytes. A mismatch discards the entry and runs
cold prefill. The cache lives for one model and pass only. It trusts
the in-process tensor structure and never deserializes external state.
Tests cover a redirected branch, a missing layer, NaN, finite corruption,
recovery, distinct victims and an intentionally wrong oracle input.

On a miss the model processes 32 tokens and then the one-token suffix.
A hit clones the saved state into past_key_values and runs only the suffix
before decode. The uncached arm retains no state across requests and
uses normal KV within a request. The separate oracle rebuilds the
full sequence at each generation step. Copying, checksums, native
policy construction and selection on eviction, bookkeeping and greedy
decoding are timed. Library loading is outside the request loop.
The policy receives exact next-use information and always drops a
resident when full. This is a two-slot experiment with mandatory
admission, no host tier and no scheduling or serving integration.

## Measured results

Protocol commit 88e6b8b. Torch identified itself as 2.8.0+cpu.
Each row summarizes nine measured passes of nine requests following
one warmup pass. Each pass also processed 27 decode inputs.

| Arm | Prompt inputs | Reused | Recomputed | Peak retained bytes | Median pass ms | Min to max ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| None | 297 | 0 | 192 | 0 | 73.673 | 58.783 to 90.547 |
| LRU | 265 | 32 | 160 | 65536 | 77.892 | 55.104 to 98.746 |
| Lifecycle | 201 | 96 | 96 | 65536 | 70.600 | 55.165 to 96.231 |

All 243 measured requests agreed with the full-context oracle.
At C's first admission LRU dropped A and lifecycle dropped B, saving
the next A prefill for lifecycle. All three arms still ran the suffix.
LRU's median exceeded the uncached median. Lifecycle took longer than
LRU in rounds 2, 4, 7 and 9 and longer than uncached in rounds 5 and 6.
The overlapping ranges on a shared laptop and tiny model give little
basis for a latency ranking. The experiment does not isolate copy cost
or test prediction errors, serving throughput or GPU performance.

SHA-256 values for this run (report stored with LF line endings)

| Input or output | Digest |
| --- | --- |
| Protocol | ed9cab6342830f94e44ebeefe5107ef6adc72169066859ac300d331f827beada |
| Model | a11ebf400bc722bc8bacc34cdd96e886efd444784c45592adb93eaaab90c4a10 |
| Policy DLL | 4188a2c166d228bd373cc1fbfb85b9a64c420426598a2daf2f9163b151a67221 |
| Report | 473b34f89e68edb7373ef11a9144e3db31c701f3c0365dd65261b757d18f0eeb |
