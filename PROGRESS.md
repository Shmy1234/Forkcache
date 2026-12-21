# Forkcache progress

## 21 December 2026

Issue #17 corrects the eviction clock in the #15 Copilot replay on PR #16.
Rank at service start plus elapsed writes. Keep arrival history for predictions.
[Protocol and replication](docs/agent-replay.md) are frozen on June 7.
Two runs matched across [27 cells](results/copilot.json) excluding CPU time.
A separate timeline calculation matched latency, goodput, transfers and token
accounting for every cell. LRU still won all nine settings. At 80 GiB and
8 GB/s p95 was 35.09 s for LRU and 38.02 s for lifecycle.

Completion lengths are a shared oracle. Lengths cannot prove prefix identity.
No other dates or live runtimes tested. The C++ simulator remains synthetic.
Request independent verification of the pushed head before owner review.
Run ./verify --fast before commits and ./verify --full before pushing.
