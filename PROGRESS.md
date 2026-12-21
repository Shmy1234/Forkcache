# Forkcache progress

## 21 December 2026

Issue #15 adds a CPU replay of 14,940 public Copilot calls. LRU had the
lowest simulated p95 and highest goodput in all nine budget and bandwidth
settings. See [method and replication](docs/agent-replay.md) and
[aggregate results](results/copilot.json). Two runs agreed except CPU timing.

The existing C++ block simulator and site still use synthetic branch traces.
The Python experiment models whole contexts because prefix identity and
fork edges are missing. Runtime parity covers usage fixtures only.

Run ./verify --fast before commits and ./verify --full before a PR.
Owner reviews and merges. Earlier work is in git log -p -- PROGRESS.md.
