# Forkcache progress

## 21 December 2026

Issue #18 follows the [frozen protocol](docs/held-out-protocol.md) at a8a9637.
[Evidence and commands](docs/held-out.md) cover three held-out Azure shards.
Two runs matched all [243 rows](results/held-out.json) excluding CPU.
June 7 reproduced all 27 development rows. LRU led p95 and goodput
throughout, with eight exceptions to its recomputation lead. Off-date
arrivals distort goodput. Prefix identity remains uncertain.

Request review after clean full verification. Runtime integration remains
separate. Run ./verify --fast before commits and ./verify --full before push.
