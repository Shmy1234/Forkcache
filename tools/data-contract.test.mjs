import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseDataset } from "./data-contract.mjs";
import { resultTable } from "./results-table.mjs";

function fixture() {
  const metrics = {
    makespan_us: 100,
    modeled_goodput_tokens_per_s: 10,
    recomputed_tokens: 16,
    swap_bytes_total: 0,
    peak_resident_blocks: 2,
    resume_stall_us: 5,
  };
  const summary = Object.fromEntries(
    Object.entries(metrics).map(([key, mean]) => [
      key,
      { mean, count: 2, ci95_half_width: 1, stdev: 1 },
    ]),
  );
  return {
    schema_version: 1,
    evidence: "modeled",
    scenarios: [
      {
        id: "pressure",
        name: "Memory pressure",
        description: "Test memory budget",
        config: "test.conf",
        config_text: "test",
        report: {
          seeds: [1, 2],
          policies: { lru: summary },
          paired_vs_lifecycle: {},
          params: { agents: 1 },
        },
        traces: [
          {
            seed: 1,
            branches: [{ branch_id: 0, parent_id: -1, prompt_tokens: 16 }],
            results: {
              lru: {
                ...metrics,
                block_bytes: 1024,
                budget_blocks: 4,
                phases: [
                  { branch: 0, start_us: 0, end_us: 100, state: "decode" },
                ],
                memory: [
                  {
                    time_us: 0,
                    resident_blocks: 2,
                    swapped_blocks: 0,
                    dropped_blocks: 0,
                  },
                ],
              },
            },
          },
        ],
      },
    ],
  };
}

test("accepts simulator data without changing numeric evidence", () => {
  const input = fixture();
  assert.equal(parseDataset(input), input);
});

test("accepts an empty dataset for the empty state", () => {
  assert.deepEqual(
    parseDataset({ schema_version: 1, evidence: "modeled", scenarios: [] })
      .scenarios,
    [],
  );
});

test("rejects hardware claims and unsupported schema versions", () => {
  assert.throws(
    () => parseDataset({ ...fixture(), evidence: "measured GPU" }),
    /modeled/,
  );
  assert.throws(
    () => parseDataset({ ...fixture(), schema_version: 9 }),
    /schema/,
  );
});

test("rejects impossible occupancy, non-finite metrics, and reversed phases", () => {
  for (const mutate of [
    (run) => {
      run.memory[0].resident_blocks = 5;
    },
    (run) => {
      run.makespan_us = Infinity;
    },
    (run) => {
      run.phases[0].end_us = -1;
    },
  ]) {
    const input = fixture();
    mutate(input.scenarios[0].traces[0].results.lru);
    assert.throws(() => parseDataset(input), /Invalid/);
  }
});

test("rejects malformed metadata, references, and paired evidence before rendering", () => {
  for (const mutate of [
    (scenario) => {
      scenario.report.paired_vs_lifecycle = null;
    },
    (scenario) => {
      scenario.report.paired_vs_lifecycle.lru = {};
    },
    (scenario) => {
      scenario.report.policies.lru.makespan_us.count = 1;
    },
    (scenario) => {
      scenario.report.seeds = [1, 1];
    },
    (scenario) => {
      scenario.traces[0].branches[0].parent_id = 99;
    },
    (scenario) => {
      scenario.traces[0].branches[0].prompt_tokens = "many";
    },
    (scenario) => {
      scenario.traces[0].results.constructor = scenario.traces[0].results.lru;
    },
    (scenario) => {
      scenario.traces[0].results.lru.memory[0].resident_blocks = 1.5;
    },
    (scenario) => {
      scenario.traces[0].seed = "1";
    },
    (scenario) => {
      scenario.traces.push(structuredClone(scenario.traces[0]));
    },
    (scenario) => {
      scenario.description = {};
    },
  ]) {
    const input = fixture();
    mutate(input.scenarios[0]);
    assert.throws(() => parseDataset(input), /Invalid/);
  }
});

test("accepts signed paired differences and rejects non-finite paired intervals", () => {
  const input = fixture();
  const scenario = input.scenarios[0];
  scenario.report.paired_vs_lifecycle.lru = structuredClone(
    scenario.report.policies.lru,
  );
  scenario.report.paired_vs_lifecycle.lru.makespan_us.mean = -2;
  assert.equal(parseDataset(input), input);
  scenario.report.paired_vs_lifecycle.lru.makespan_us.ci95_half_width =
    Infinity;
  assert.throws(() => parseDataset(input), /Invalid/);
});

const bundled = () =>
  parseDataset(JSON.parse(readFileSync("public/demo/dataset.json", "utf8")));
const policies = ["lru", "prefix", "heuristic", "lifecycle"];

test("bundles every budget, seed, and policy with its source report and config", () => {
  const { scenarios } = bundled();
  assert.deepEqual(
    scenarios.map(({ id }) => id),
    ["pressure", "balanced", "roomy"],
  );
  for (const scenario of scenarios) {
    const report = JSON.parse(
      readFileSync(`public/demo/${scenario.id}-report.json`, "utf8"),
    );
    const config = readFileSync(scenario.config, "utf8").replaceAll(
      "\r\n",
      "\n",
    );
    assert.deepEqual(scenario.report, report);
    assert.equal(scenario.config_text.replaceAll("\r\n", "\n"), config);
    const budgetMiB = Number(config.match(/^kv_budget_mib=(\d+)$/m)[1]);
    assert.deepEqual(Object.keys(report.policies), policies);
    assert.deepEqual(
      report.runs.map(({ seed, policy }) => [seed, policy]),
      report.seeds.flatMap((seed) => policies.map((policy) => [seed, policy])),
    );
    assert.deepEqual(
      scenario.traces.map(({ seed }) => seed),
      report.seeds.slice(0, 2),
    );
    for (const trace of scenario.traces) {
      assert.deepEqual(Object.keys(trace.results), policies);
      for (const policy of policies) {
        const run = trace.results[policy];
        assert.equal(
          (run.block_bytes * run.budget_blocks) / 1024 ** 2,
          budgetMiB,
        );
        const modeled = report.runs.find(
          (row) => row.seed === trace.seed && row.policy === policy,
        );
        for (const [metric, value] of Object.entries(modeled.metrics)) {
          assert.equal(run[metric], value);
        }
      }
    }
  }
});

test("published modeled tables exactly match the bundled reports", () => {
  const table = resultTable(bundled().scenarios, policies);
  const docs = readFileSync("docs/results.md", "utf8").replaceAll("\r\n", "\n");
  const readme = readFileSync("README.md", "utf8").replaceAll("\r\n", "\n");
  assert.equal(docs.trim(), `# Reproducible modeled results\n\n${table}`);
  assert.equal(
    readme.split("## Modeled results\n")[1].split("\n## ")[0].trim(),
    table,
  );
});
