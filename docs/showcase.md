# Showcase workflow and evidence contract

## Screen sequence

1. Open the seeded lab. The first view explains the retention problem and marks the evidence as modeled.
2. Choose a memory budget, retention policy, and trace seed. Cards describe that single run.
3. Scrub elapsed modeled time. Inspect resident and swapped memory, branch phases, and branch origin.
4. Compare policy means and confidence intervals across identical seeds. Inspect the paired lifecycle-minus-LRU difference before interpreting an improvement.
5. Open Model & evidence for assumptions, cost inputs, and reproduction commands. Export the complete bundle, or import a validated replacement.

Loading, missing results, empty datasets, malformed imports, HTTP errors, and recovery have explicit states. Deep links retain workload, policy, seed, and theme. The lab defaults to dark mode; light mode uses a darker violet for contrast. All controls have labels and keyboard paths. Phase patterns and labels supplement colors.

## Commands

- `npm run demo -- --bundled`: install frontend dependencies when needed and open the committed modeled results with Node alone. Add `--no-open` to serve headlessly. It does not rebuild or regenerate evidence.
- `npm run demo`: install frontend dependencies if needed, build C++, run CTest, generate data, serve the lab, and open the browser. Requires Node 22.12+, Python 3.11+, CMake 3.20+, Git, and a C++20 compiler. First build needs access to GoogleTest.
- `npm run demo -- --no-open`: same workflow without launching a browser.
- `npm ci && npm run dev`: open bundled results without Python or a compiler. Use the URL printed by Vite.
- `npm run demo:data`: regenerate all showcase evidence using an already built engine. Optional `-- --simulator PATH --python PATH --seeds N`; seeds must be from two through one hundred.
- `npm run build && npm run preview`: serve the production build locally.
- `npx playwright install chromium && npm test`: run schema and browser checks, including automated accessibility in both themes and mobile.

No hardware measurements are included. The bundled reports contain model outputs, not empirical device performance. CIs describe variation across synthetic seeds only. The memory budgets and device costs are modeled inputs, not fitted parameters.

On Windows PowerShell with script execution disabled, invoke `npm.cmd` instead of `npm`. Shared URLs retain workload, policy, seed, theme, time cursor, and selected result tab. Invalid cursor values fall back to the default or clamp to the available time range. Mobile memory charts and comparison tables support horizontal scrolling with keyboard focus.

## Dataset schema version 1

`public/demo/dataset.json` contains the evidence label, schema version, and scenarios. Each scenario has its cost config text, Python experiment report, and trace previews. Each preview has a seed, branch metadata, and the C++ JSON result for each policy. The experiment reports include raw per-seed metrics and paired differences. Original trace inputs live beside the bundle.

A phase is `(branch, start_us, end_us, state)`. States are `queued`, `prefill`, `restore`, `decode`, and `pause`. Memory points are `(time_us, resident_blocks, swapped_blocks, dropped_blocks)`. Times are modeled microseconds; blocks become bytes using the run's `block_bytes`. Charts convert to seconds and MiB. Resident blocks cannot exceed `budget_blocks`.

Data validation rejects unsupported versions, missing evidence labels, invalid metrics, unknown phase states, reversed phase intervals, invalid references, and impossible occupancy. Files larger than twenty MiB are rejected in the browser. Import errors preserve the last valid dataset.

The generator writes the dataset, per-scenario reports, source traces, `docs/results.md`, and the README results section. It adds no timestamps or ambient randomness. Byte identity can be checked by running it twice with the same executable and arguments and comparing hashes. Cross-platform floating-point math may produce small numeric differences.

## Remaining release work

The original research spec and acceptance tests still need owner approval. This showcase completes the base CLI workflow and visualization; it does not supply pybind11, Parquet, online simulation, per-block address histories, batching, fitted production workloads, or real GPU validation. Automated axe checks do not establish full manual WCAG conformance. Linux GCC, sanitizers, and clang-tidy require a Linux verification run.
