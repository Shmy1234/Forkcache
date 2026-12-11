import { numeric, policyNames } from "./data";
import type { Policy, Scenario, Summary } from "./types";

function Interval({ value }: { value: Summary }) {
  return (
    <>
      <b>{numeric(value.mean)}</b>
      <small>+/- {numeric(value.ci95_half_width)}</small>
    </>
  );
}

export function Comparison({
  scenario,
  policy,
  onPolicy,
}: {
  scenario: Scenario;
  policy: Policy;
  onPolicy: (policy: Policy) => void;
}) {
  const rows = Object.entries(scenario.report.policies) as [
    Policy,
    NonNullable<Scenario["report"]["policies"][Policy]>,
  ][];
  const max = Math.max(
    ...rows.map(([, metrics]) => metrics.modeled_goodput_tokens_per_s.mean),
    1,
  );
  const paired =
    scenario.report.paired_vs_lifecycle.lru?.modeled_goodput_tokens_per_s;
  return (
    <section className="panel comparison" aria-labelledby="comparison-heading">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">PAIRED EXPERIMENT</span>
          <h2 id="comparison-heading">Same workload. Different decisions.</h2>
        </div>
        <span className="tag">
          {scenario.report.seeds.length} SEEDS / 95% CI
        </span>
      </div>
      <div
        className="table-scroll"
        role="region"
        aria-label="Modeled policy comparison"
        tabIndex={0}
      >
        <table>
          <caption className="sr-only">
            Modeled policy comparison, means and t-based 95% confidence interval
            half-widths over identical seeds.
          </caption>
          <thead>
            <tr>
              <th scope="col">Policy</th>
              <th scope="col">Goodput (tokens/s) ↑</th>
              <th scope="col">Recompute (tokens) ↓</th>
              <th scope="col">Swap (MiB) ↓</th>
              <th scope="col">Resume stall (s) ↓</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([name, metrics]) => (
              <tr key={name} className={policy === name ? "active-row" : ""}>
                <th scope="row">
                  <button
                    onClick={() => onPolicy(name)}
                    aria-pressed={policy === name}
                  >
                    <i
                      className={
                        name === "lifecycle"
                          ? "policy-dot accent"
                          : "policy-dot"
                      }
                    />
                    {policyNames[name]}
                    {name === "lifecycle" && (
                      <span className="mini-tag">SUBJECT</span>
                    )}
                  </button>
                </th>
                <td>
                  <div className="goodput-cell">
                    <Interval value={metrics.modeled_goodput_tokens_per_s} />
                    <div className="bar-track">
                      <i
                        className={name === "lifecycle" ? "accent" : ""}
                        style={{
                          width: `${(metrics.modeled_goodput_tokens_per_s.mean / max) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                </td>
                <td>
                  <Interval value={metrics.recomputed_tokens} />
                </td>
                <td>
                  <Interval
                    value={{
                      ...metrics.swap_bytes_total,
                      mean: metrics.swap_bytes_total.mean / 1024 ** 2,
                      ci95_half_width:
                        metrics.swap_bytes_total.ci95_half_width / 1024 ** 2,
                    }}
                  />
                </td>
                <td>
                  <Interval
                    value={{
                      ...metrics.resume_stall_us,
                      mean: metrics.resume_stall_us.mean / 1e6,
                      ci95_half_width:
                        metrics.resume_stall_us.ci95_half_width / 1e6,
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="table-scroll-hint">
        Scroll horizontally for recompute, swap, and stall metrics.
      </p>
      <p className="panel-note">
        All values modeled. Mean +/- 95% CI half-width; arrows indicate
        preferred direction.{" "}
        {paired
          ? `Paired lifecycle minus LRU goodput: ${numeric(paired.mean)} +/- ${numeric(paired.ci95_half_width)} tokens/s. ${Math.abs(paired.mean) <= paired.ci95_half_width ? "The interval includes zero; no clear improvement in this setup." : "The interval excludes zero for this synthetic setup only."}`
          : ""}
      </p>
    </section>
  );
}
