# Forkcache progress

## 21 December 2026

Issue #20 corrects pre-spill device peaks in #18 under the unchanged
[frozen protocol](docs/held-out-protocol.md) at a8a9637. The capacity-five
regression failed at 9866cda with four tokens. The [replay evidence](docs/held-out.md)
records 72 increases of 1 to 17 tokens and 106.172 process CPU seconds.
All 243 rows matched on other deterministic fields. Independent occupancy
and queue checks passed for those rows and all 27 June 7 rows. LRU still
led p95 and goodput. Eight recomputation reversals remain.

Keep the verified Zig/Ninja build separate from the unresolved scratch
MSVC failures. Run ./verify --fast before commits and ./verify --full
before push. PR #19 awaits review. Runtime integration remains separate.
