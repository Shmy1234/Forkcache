# Forkcache progress

## 21 December 2026

Issue #25 on 90ec4a2 checks the [offline Windows ZIP](docs/offline.md).
Use a separate source export for the wheel. The bundler rejects static
libraries left by CMake. Both replay profiles matched native JSON and
recovered after bad traces and missing engines. All 12 benchmark rows
matched direct metrics. Use site/.env for migrations, seed and Next.js.
Both guest tests passed on disposable local PostgreSQL 18.

Keep [held-out simulation](docs/held-out.md), synthetic traces and
[optional CPU inference](docs/cpu-kv.md) separate. Lifecycle lost 4/9
published and 5/9 independent CPU timing pairs despite exact future use.
Use Ninja, Zig 0.13 and disconnected GoogleTest 1.15.2 for verification.
Run ./verify --fast before commits and ./verify --full before push.
