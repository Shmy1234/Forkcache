export type Policy = "lru" | "prefix" | "heuristic" | "lifecycle";
export type Phase = {
  branch: number;
  start_us: number;
  end_us: number;
  state: string;
};
export type MemoryPoint = {
  time_us: number;
  resident_blocks: number;
  swapped_blocks: number;
  dropped_blocks: number;
};
export type Summary = {
  count: number;
  mean: number;
  stdev: number;
  ci95_half_width: number;
};
export type Metrics = {
  modeled_goodput_tokens_per_s: number;
  makespan_us: number;
  recomputed_tokens: number;
  swap_bytes_total: number;
  peak_resident_blocks: number;
  resume_stall_us: number;
};
export type Run = Metrics & {
  block_bytes: number;
  budget_blocks: number;
  phases: Phase[];
  memory: MemoryPoint[];
};
export type Trace = {
  seed: number;
  branches: { branch_id: number; parent_id: number; prompt_tokens: number }[];
  results: Partial<Record<Policy, Run>>;
};
export type Scenario = {
  id: string;
  name: string;
  description: string;
  config: string;
  config_text: string;
  report: {
    seeds: number[];
    params: { agents: number };
    policies: Partial<Record<Policy, Record<keyof Metrics, Summary>>>;
    paired_vs_lifecycle: Partial<
      Record<Policy, Record<keyof Metrics, Summary>>
    >;
  };
  traces: Trace[];
};
export type Dataset = {
  schema_version: 1;
  evidence: "modeled";
  scenarios: Scenario[];
};
