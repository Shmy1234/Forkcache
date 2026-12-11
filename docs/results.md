# Reproducible modeled results

All results **modeled**, not measured on hardware. 10 paired seeds (1234-1243), synthetic branching workloads. Goodput is mean +/- t-based 95% confidence interval half-width.

| Setup | Policy | Modeled goodput (tokens/s) | Modeled recompute (tokens) | Modeled swap (MiB) |
|---|---|---:|---:|---:|
| Memory pressure | lru | 97.81 +/- 8.80 | 116064.00 | 0.00 |
| Memory pressure | prefix | 99.83 +/- 8.72 | 76782.40 | 0.00 |
| Memory pressure | heuristic | 102.00 +/- 8.90 | 29195.20 | 22356.00 |
| Memory pressure | lifecycle | 103.30 +/- 8.82 | 5569.60 | 16003.60 |
| Balanced budget | lru | 103.81 +/- 8.68 | 0.00 | 0.00 |
| Balanced budget | prefix | 103.81 +/- 8.68 | 0.00 | 0.00 |
| Balanced budget | heuristic | 103.81 +/- 8.68 | 0.00 | 402.00 |
| Balanced budget | lifecycle | 103.81 +/- 8.68 | 0.00 | 0.00 |
| Low-pressure control | lru | 103.81 +/- 8.68 | 0.00 | 0.00 |
| Low-pressure control | prefix | 103.81 +/- 8.68 | 0.00 | 0.00 |
| Low-pressure control | heuristic | 103.81 +/- 8.68 | 0.00 | 0.00 |
| Low-pressure control | lifecycle | 103.81 +/- 8.68 | 0.00 | 0.00 |

Reproduce with `npm run demo:data`. Cost inputs are in `configs/`; raw per-seed runs and paired differences are in `public/demo/*-report.json`.
