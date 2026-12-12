# Video notes

Every number below is **modeled**: a C++ CPU simulation of synthetic branching agent
workloads with assumed device costs. Nothing is measured on a GPU. Say "modeled" on camera.

## Demo command

```sh
npm run demo -- --bundled
```

This installs frontend dependencies if needed and opens the lab with the bundled results.
To rebuild the engine and regenerate every number from scratch, run `npm run demo`
(needs CMake and a C++20 compiler). `npm run demo:data` regenerates the dataset with an
already-built engine; the bundled `public/demo/dataset.json` reproduces byte for byte
(SHA-256 `75478D3A...2847`).

Record at 1440 px wide in the dark theme.

## Click path

1. Lab opens on **Memory pressure**, **Lifecycle-aware**, seed 1234. Point at the
   "Modeled" and "Recorded CPU simulation" tags in the header.
2. Metric strip: modeled goodput, recomputed tokens, swap traffic, resume stall for this
   run (100.0 tokens/s, 0 recomputed tokens, 0.20 s stall). Switch the policy to **LRU**:
   57,104 recomputed tokens and a 5.86 s stall on the same seed. Switch back.
3. Under the memory chart, **Branch transition**: press **Play**. Branch 9 starts prefill,
   resident occupancy rises from 748 to 768 of 768 device blocks, and 8 blocks are
   dropped. Press **Reset** and **Step** to walk it again; the chart cursor and the
   branch 9 track follow each step.
4. Switch the policy to **Cost heuristic** and replay: the same moment swaps 8 blocks to
   host instead of dropping them.
5. Scroll to **Policy comparison** for the same workload: LRU against Lifecycle-aware
   over 10 paired seeds.
6. Switch the workload to **Low-pressure control**: all four policies tie. Retention
   logic adds nothing when memory is not scarce.
7. Open **Model & evidence** to show the assumptions and reproduction commands.

## Numbers to say

Source: `public/demo/pressure-report.json` and `public/demo/roomy-report.json`, written by
`npm run demo:data` (`tools/generate-demo.mjs`), mirrored in the README results table and
`docs/results.md`. Memory pressure setup, 10 paired seeds (1234-1243), means.

| Say | Value | Label |
|---|---|---|
| Goodput, LRU vs lifecycle-aware | 97.81 vs 103.30 tokens/s (+/- 8.8 CI half-width) | Modeled |
| Paired goodput gain of lifecycle over LRU | +5.48 tokens/s (95% CI +/- 0.84) | Modeled |
| Recomputed tokens, LRU vs lifecycle-aware | 116,064 vs 5,570 | Modeled |
| Resume stall, LRU vs lifecycle-aware | 11.88 s vs 1.03 s | Modeled |
| Low-pressure control | 103.81 tokens/s for every policy | Modeled |

The trade-off to mention: lifecycle-aware moves about 16,004 MiB over the modeled host
link to avoid that recomputation. LRU moves none.

## Design idea to highlight

The eviction policy uses the branch lifecycle, not recency. An agent branch waiting on a
tool call still holds KV blocks; LRU treats it as cold and drops it, so the branch pays
full recomputation when the tool returns. Lifecycle-aware eviction removes the blocks
with the longest expected wait first and keeps branches that resume soon. The low-pressure
control is the honest counterexample: with enough memory the policies are identical.
