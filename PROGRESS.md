# Forkcache progress

## 21 December 2026

Issue #23 adds an opt-in [CPU KV experiment](docs/cpu-kv.md) on top of
59f481a. Protocol 88e6b8b fixes the branch schedule, model and oracle.
Four focused checks exercise actual model inputs, native policy victims,
invalid state, recovery and wrong-prefix detection. All 243 measured
requests matched uncached logits within tolerance and exact greedy IDs.
Lifecycle reused 96 tokens versus LRU's 32 per pass but lost four of
nine timing pairs. The model is untrained and assumes known resumes.

Use the isolated Windows commands in the report. Keep the default
environment, [held-out evidence](docs/held-out.md) and simulator separate.
Use Zig 0.13, Ninja and local GoogleTest 1.15.2 in disconnected mode.
Run ./verify --fast before commits and ./verify --full before push.
