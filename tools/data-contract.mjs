const metricNames = [
  "makespan_us",
  "modeled_goodput_tokens_per_s",
  "recomputed_tokens",
  "swap_bytes_total",
  "peak_resident_blocks",
  "resume_stall_us",
];
const states = new Set(["queued", "prefill", "restore", "decode", "pause"]);
const policies = new Set(["lru", "prefix", "heuristic", "lifecycle"]);

function requireValid(condition, name) {
  if (!condition) throw new Error(`Invalid ${name} in result file.`);
}

function number(value, name, minimum = 0) {
  requireValid(Number.isFinite(value) && value >= minimum, name);
}

function record(value, name) {
  requireValid(
    value && typeof value === "object" && !Array.isArray(value),
    name,
  );
  return value;
}

function integer(value, name, minimum = 0) {
  requireValid(Number.isSafeInteger(value) && value >= minimum, name);
}

function summaries(values, count, signed = false) {
  record(values, "policy summaries");
  for (const [policy, metrics] of Object.entries(values)) {
    requireValid(policies.has(policy), "policy");
    record(metrics, "policy metrics");
    for (const metric of metricNames) {
      const stats = record(metrics[metric], "metric summary");
      number(stats.mean, metric, signed ? -Infinity : 0);
      number(stats.stdev, "standard deviation");
      number(stats.ci95_half_width, "confidence interval");
      requireValid(stats.count === count, "sample count");
    }
  }
}

function validateRun(run, branchIds) {
  record(run, "run");
  for (const metric of metricNames) number(run[metric], metric);
  integer(run.block_bytes, "block bytes", 1);
  integer(run.budget_blocks, "budget blocks", 1);
  integer(run.peak_resident_blocks, "peak occupancy");
  requireValid(run.peak_resident_blocks <= run.budget_blocks, "peak occupancy");
  requireValid(
    Array.isArray(run.phases) && Array.isArray(run.memory),
    "timeline",
  );
  for (const phase of run.phases) {
    record(phase, "phase");
    number(phase.start_us, "phase start");
    number(phase.end_us, "phase end", phase.start_us);
    requireValid(phase.end_us <= run.makespan_us, "phase extent");
    requireValid(
      branchIds.has(phase.branch) && states.has(phase.state),
      "phase",
    );
  }
  for (const point of run.memory) {
    record(point, "memory point");
    number(point.time_us, "memory time");
    for (const key of ["resident_blocks", "swapped_blocks", "dropped_blocks"])
      integer(point[key], key);
    requireValid(point.resident_blocks <= run.budget_blocks, "occupancy");
    requireValid(point.time_us <= run.makespan_us, "memory extent");
  }
}

function validateTrace(trace, scenario) {
  record(trace, "trace");
  requireValid(scenario.report.seeds.includes(trace.seed), "trace seed");
  requireValid(
    Array.isArray(trace.branches) && trace.branches.length > 0,
    "branches",
  );
  const branchIds = new Set(
    trace.branches.map((branch) => record(branch, "branch").branch_id),
  );
  requireValid(branchIds.size === trace.branches.length, "branch IDs");
  for (const branch of trace.branches) {
    integer(branch.branch_id, "branch ID");
    integer(branch.prompt_tokens, "prompt tokens");
    requireValid(
      branch.parent_id === -1 ||
        (branchIds.has(branch.parent_id) &&
          branch.parent_id !== branch.branch_id),
      "parent reference",
    );
  }
  record(trace.results, "trace results");
  for (const [policy, run] of Object.entries(trace.results)) {
    requireValid(
      policies.has(policy) && Object.hasOwn(scenario.report.policies, policy),
      "trace policy",
    );
    validateRun(run, branchIds);
  }
  requireValid(Object.keys(trace.results).length > 0, "trace results");
}

function validateScenario(scenario) {
  record(scenario, "scenario");
  for (const key of ["id", "name", "description", "config", "config_text"])
    requireValid(
      typeof scenario[key] === "string" && scenario[key].trim().length > 0,
      key,
    );
  requireValid(Array.isArray(scenario.traces), "traces");
  record(scenario.report, "report");
  requireValid(
    Array.isArray(scenario.report.seeds) && scenario.report.seeds.length > 0,
    "seeds",
  );
  const seeds = scenario.report.seeds;
  for (const seed of seeds) integer(seed, "seed", Number.MIN_SAFE_INTEGER);
  requireValid(new Set(seeds).size === seeds.length, "unique seeds");
  summaries(scenario.report.policies, seeds.length);
  summaries(scenario.report.paired_vs_lifecycle, seeds.length, true);
  for (const baseline of Object.keys(scenario.report.paired_vs_lifecycle))
    requireValid(
      Object.hasOwn(scenario.report.policies, baseline),
      "paired policy",
    );
  for (const trace of scenario.traces) validateTrace(trace, scenario);
  requireValid(
    new Set(scenario.traces.map((trace) => trace.seed)).size ===
      scenario.traces.length,
    "unique trace seeds",
  );
}

export function parseDataset(value) {
  requireValid(value?.schema_version === 1, "schema version");
  requireValid(value.evidence === "modeled", "modeled evidence label");
  requireValid(Array.isArray(value.scenarios), "scenarios");
  for (const scenario of value.scenarios) validateScenario(scenario);
  requireValid(
    new Set(value.scenarios.map((scenario) => scenario.id)).size ===
      value.scenarios.length,
    "unique scenario IDs",
  );
  return value;
}
