# Held-out replay protocol for #18

Freeze before scoring. Use the first three dates chronologically from
[Azure's release](https://github.com/Azure/AzurePublicDataset/releases/tag/ghcp-coding-agent-2026),
June 1, 2 and 3, 2026. Use only date=YYYY-MM-DD/shard-0000.jsonl.gz
from each date.YYYY-MM-DD.tar.gz, matching development's shard index.
Release asset SHA-256 in that order

```text
cacad69f23d3c87ac54d788fec3f8e9c84df82c0cc9638d693340423c14e68e9
95b0450041095dbe88181b88841c64b1e42f55a0127aa7abe91c1c9d3b424240
622a5b0742eeb196d69d9a5ee5f6457cf82d432ddc435b9eb76eb5bb4363f1d0
```

Use Microsoft Azure's GitHub Copilot Coding Agent Traces 2026 under
[CC BY 4.0](https://github.com/Azure/AzurePublicDataset/blob/77ed9f007086c68a9780a2091a1259523fef508d/LICENSE).
At that revision verify LICENSE and GitHubCopilotCodingAgentDataset2026.md
respectively against

```text
9bbc1ea9fe5c96df01b311a2ac864d5b18fc87b9948bfd14770e4b44db755ee9
13b99fc6c34d90f05d10a4c6f1c80c36e296bbe837a56c2ad05b07273cab000b
```

Apply [June 7 rules and credit](agent-replay.md) unchanged. First reproduce
all development rows exactly except CPU, keeping them outside the study.
Before scoring compare nonempty session IDs within and across all four raw
shards locally, report counts only. Stop on missing IDs, duplicates, overlap,
missing or mismatched inputs, empty traces or capacity failure. Report the
failure without substitutions. Keep cross-midnight calls, count by UTC day.
Exclude unsuccessful and invalid calls as in development. Missing cached
counts imply zero. Report coverage and prefix eligibility per shard.

Cold start each cell. Use all nine device/bandwidth pairs (80/160/320 GiB
by 4/8/32 GB/s), FIFO host 160 GiB, 128 KiB/token, serialized rounded
transfers, 40 us prefill and 2000 us decode per token. Keep FCFS, spill
threshold, tie breaks and policy ranks (oldest, smallest previous eligible
prefix, furthest predicted return) fixed. Run three separate arms on
identical ordered calls.

1. Frozen length proxy and full reservation.
2. Conservative proxy capped at previous prompt alone, full reservation.
3. Frozen proxy, prompt admission only. Restore and prefill then make room
   for one token immediately before each decode step. Rank at actual clock
   including prior transfers and compute. Release restore pin after read.
   Never expose remaining length to the cache. Fail at the first token
   that cannot fit even alone.

Publish all rows including peaks, traffic, hits, prefill, recomputation,
elapsed time, two-second successes, goodput and nearest-rank p95 latency.
Measure process CPU around each replay including aggregation. Pair prefix
and lifecycle minus LRU within date, setting and arm on p95 (primary),
goodput and recomputation. Report signs including ties and unweighted
means across dates, inspect ranges and reversals without tuning, pooling
calls or treating grid points as independent replicates. No significance
or runtime claims.
