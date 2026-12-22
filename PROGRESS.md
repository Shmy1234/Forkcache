# Forkcache progress

## 21 December 2026

Issue #21 reproduced 23/31 passes on Windows x64 MSVC 19.44 Debug at
7fa7290. Six tests exited 0xc0000409. Both CLI tests reached a 25-second
scratch cutoff. Routing CRT assertions to stderr exposed the same span
range assertion during replay. A three-element partial sort reproduced it
independently when the midpoint came from a shorter view.

Policy::rank now takes all three iterators from the candidate span.
BurstTest.RanksOnlyTheRequestedVictims failed before the fix. On
configs/demo-pressure.conf and examples/seed-1234.trace, all four fixed
MSVC Debug simulator outputs matched the original Zig 0.13 Debug bytes.

Keep the Ninja builds separate and use local GoogleTest 1.15.2 with
FETCHCONTENT_FULLY_DISCONNECTED=ON. Run ./verify --fast before commits
and ./verify --full before push. The [held-out evidence](docs/held-out.md)
and [protocol](docs/held-out-protocol.md) remain unchanged. Runtime
integration is separate.
