import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { parseDataset } from "./data-contract.mjs";
import { findPython, findSimulator, run } from "./process.mjs";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const { values } = parseArgs({
  options: {
    simulator: { type: "string" },
    python: { type: "string" },
    seeds: { type: "string", default: "10" },
    out: { type: "string", default: "public/demo/dataset.json" },
  },
});
const count = Number(values.seeds);
if (!Number.isSafeInteger(count) || count < 2 || count > 100)
  throw new Error("--seeds must be an integer from 2 to 100.");
const python = findPython(values.python);
const simulator = findSimulator(values.simulator);
const output = resolve(values.out);
const directory = dirname(output);
mkdirSync(directory, { recursive: true });
const environment = { ...process.env, PYTHONPATH: resolve("src") };
const policies = ["lru", "prefix", "heuristic", "lifecycle"];
const definitions = [
  [
    "pressure",
    "Memory pressure",
    "1536 MiB KV / 2048 MiB host",
    "configs/demo-pressure.conf",
  ],
  [
    "balanced",
    "Balanced budget",
    "4096 MiB KV / 2048 MiB host",
    "configs/a100_8b.conf",
  ],
  [
    "roomy",
    "Low-pressure control",
    "16384 MiB KV / 2048 MiB host",
    "configs/demo-roomy.conf",
  ],
];

function preview(config, seed) {
  const tracePath = resolve(directory, `seed-${seed}.trace`);
  run(
    python,
    [
      "-m",
      "forkcache",
      "generate",
      "--agents",
      "3",
      "--seed",
      String(seed),
      "--out",
      tracePath,
    ],
    { env: environment },
  );
  const branches = readFileSync(tracePath, "utf8")
    .split("\n")
    .filter((line) => line.startsWith("branch "))
    .map((line) => {
      const [, id, start, parent, fork, prompt] = line.split(" ");
      return {
        branch_id: Number(id),
        start_us: Number(start),
        parent_id: Number(parent),
        fork_tokens: Number(fork),
        prompt_tokens: Number(prompt),
      };
    });
  const results = Object.fromEntries(
    policies.map((policy) => {
      const result = JSON.parse(
        run(simulator, [
          "--config",
          resolve(config),
          "--trace",
          tracePath,
          "--policy",
          policy,
        ]),
      );
      result.memory = [
        ...new Map(
          result.memory.map((point) => [point.time_us, point]),
        ).values(),
      ].sort((a, b) => a.time_us - b.time_us);
      return [policy, result];
    }),
  );
  return { seed, branches, results };
}

function scenario([id, name, description, config]) {
  console.log(`Simulating ${name}: ${count} paired seeds, four policies...`);
  const reportPath = resolve(directory, `${id}-report.json`);
  run(
    python,
    [
      "-m",
      "forkcache",
      "run",
      "--agents",
      "3",
      "--simulator",
      simulator,
      "--config",
      resolve(config),
      "--seeds",
      String(count),
      "--seed-base",
      "1234",
      "--out",
      reportPath,
    ],
    { env: environment },
  );
  const report = JSON.parse(readFileSync(reportPath, "utf8"));
  return {
    id,
    name,
    description,
    config,
    config_text: readFileSync(config, "utf8"),
    report,
    traces: report.seeds.slice(0, 2).map((seed) => preview(config, seed)),
  };
}

function resultTable(scenarios) {
  const number = (value) => value.toFixed(2);
  const rows = scenarios.flatMap((item) =>
    policies.map((policy) => {
      const metrics = item.report.policies[policy];
      const goodput = metrics.modeled_goodput_tokens_per_s;
      return `| ${item.name} | ${policy} | ${number(goodput.mean)} +/- ${number(goodput.ci95_half_width)} | ${number(metrics.recomputed_tokens.mean)} | ${number(metrics.swap_bytes_total.mean / 1024 ** 2)} |`;
    }),
  );
  return [
    `All results **modeled**, not measured on hardware. ${count} paired seeds (1234-${1233 + count}), synthetic branching workloads. Goodput is mean +/- t-based 95% confidence interval half-width.`,
    "",
    "| Setup | Policy | Modeled goodput (tokens/s) | Modeled recompute (tokens) | Modeled swap (MiB) |",
    "|---|---|---:|---:|---:|",
    ...rows,
    "",
    "Reproduce with `npm run demo:data`. Cost inputs are in `configs/`; raw per-seed runs and paired differences are in `public/demo/*-report.json`.",
  ].join("\n");
}

const scenarios = definitions.map(scenario);
const dataset = parseDataset({
  schema_version: 1,
  evidence: "modeled",
  scenarios,
});
writeFileSync(output, `${JSON.stringify(dataset)}\n`);
const table = resultTable(scenarios);
writeFileSync(
  "docs/results.md",
  `# Reproducible modeled results\n\n${table}\n`,
);
const readme = readFileSync("README.md", "utf8");
if (readme.includes("## Modeled results\n"))
  writeFileSync(
    "README.md",
    readme.replace(
      /## Modeled results\n[\s\S]*?(?=\n## |$)/,
      `## Modeled results\n\n${table}\n`,
    ),
  );
console.log(`Wrote ${output} and docs/results.md. No hardware measurements.`);
