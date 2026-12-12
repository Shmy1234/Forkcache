# Website test migration

This change retires the standalone browser interface. Browser-only layout, animation and DOM assertions no longer apply. The replacement tests below cover retained behavior on the supported platform. They do not establish one-for-one equivalence with every browser assertion.

The test-count exception requires owner approval, deletion of the exact original Git blob and a tracked replacement test. It never applies to an edited test or any other path. Run the regular test suite and the full guard before integration.

| Retired browser file | Required test | Behavior |
|---|---|---|
| `web/e2e/accessibility.spec.ts` | `tests/test_cli.py::test_missing_simulator_gives_actionable_diagnostic` | Plain-text CLI diagnostics replace visual navigation. Browser focus and DOM checks retire with the website. |
| `web/e2e/lab.spec.ts` | `tests/test_benchmark.py::test_cli_benchmark_text_json_and_out` | Exercise benchmark output on the terminal, as JSON and in saved reports. |
| `web/e2e/replay.spec.ts` | `tests/test_cli.py::test_replay_pair` | Replay the same trace under both cache policies and inspect the comparison. |
