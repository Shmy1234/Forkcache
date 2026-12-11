import { numeric, policyNames } from "./data";
import type { Policy, Run, Scenario, Trace } from "./types";

export function StatCards({ run }: { run: Run }) {
  const cards = [
    [
      "Modeled goodput",
      numeric(run.modeled_goodput_tokens_per_s),
      "tokens / second",
      "Decoded tokens divided by total elapsed modeled time.",
    ],
    [
      "Recomputed tokens",
      numeric(run.recomputed_tokens, 0),
      "tokens rebuilt after eviction",
      "Dropped KV blocks must be recomputed before reuse.",
    ],
    [
      "Swap traffic",
      numeric(run.swap_bytes_total / 1024 ** 2),
      "MiB transferred in + out",
      "Traffic on the modeled serial host link.",
    ],
    [
      "Resume stall",
      numeric(run.resume_stall_us / 1e6, 2),
      "seconds restoring KV",
      "Sum of restore delays across resumed branches; excludes queue time.",
    ],
  ];
  return (
    <div className="stat-grid">
      {cards.map(([label, value, unit, hint], index) => (
        <section
          className={`stat-card ${index === 0 ? "primary-stat" : ""}`}
          key={label}
          title={hint}
        >
          <span>
            {label}
            <span className="info-mark" aria-hidden="true">
              ↗
            </span>
          </span>
          <strong>{value}</strong>
          <small>{unit}</small>
        </section>
      ))}
    </div>
  );
}

export function Methodology({ scenario }: { scenario: Scenario }) {
  return (
    <section className="panel methodology">
      <span className="eyebrow">READ THE MODEL</span>
      <h2>Evidence, with its boundaries.</h2>
      <div className="method-grid">
        <div>
          <h3>What you are looking at</h3>
          <p>
            Deterministic C++ event simulation of branching agents. Python
            generates seeded traces and computes t-based confidence intervals.
            Every policy runs the same seeds.
          </p>
          <h3>What the model simplifies</h3>
          <p>
            One serial compute server and one swap link. No batching, GPU
            kernels, network overhead, or hardware validation. Swap-out frees
            device blocks immediately; decode allocates its blocks up front.
          </p>
          <h3>How to reproduce</h3>
          <pre>npm run demo</pre>
          <p>
            Or regenerate only the bundled evidence with{" "}
            <code>npm run demo:data</code>. Seeds:{" "}
            {scenario.report.seeds.join(", ")}. Config:{" "}
            <code>{scenario.config}</code>.
          </p>
        </div>
        <div>
          <h3>Cost-model inputs</h3>
          <pre className="config-code">{scenario.config_text}</pre>
          <p>
            These are assumptions for an 8B-class model and an A100-class
            device, not device measurements. A confidence interval describes
            seed variability, not model accuracy.
          </p>
        </div>
      </div>
    </section>
  );
}

export function ExperimentControls(props: {
  scenario: Scenario;
  scenarios: Scenario[];
  trace: Trace;
  policy: Policy;
  onScenario: (value: string) => void;
  onPolicy: (value: Policy) => void;
  onSeed: (value: number) => void;
}) {
  return (
    <section className="experiment-controls" aria-label="Experiment settings">
      <div className="control-caption">
        <span className="status-dot" />
        <span>LOCAL EXPERIMENT</span>
      </div>
      <label>
        Workload
        <select
          value={props.scenario.id}
          onChange={(event) => props.onScenario(event.target.value)}
        >
          {props.scenarios.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Retention policy
        <select
          value={props.policy}
          onChange={(event) => props.onPolicy(event.target.value as Policy)}
        >
          {Object.keys(props.trace.results).map((policy) => (
            <option key={policy} value={policy}>
              {policyNames[policy as Policy]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Trace seed
        <select
          value={props.trace.seed}
          onChange={(event) => props.onSeed(Number(event.target.value))}
        >
          {props.scenario.traces.map((trace) => (
            <option key={trace.seed} value={trace.seed}>
              {trace.seed}
            </option>
          ))}
        </select>
      </label>
      <div className="config-summary">
        <span>{props.scenario.report.seeds.length} paired seeds</span>
        <span>{props.scenario.description}</span>
      </div>
    </section>
  );
}
