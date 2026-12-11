export function resultTable(scenarios, policies) {
  const seeds = scenarios[0].report.seeds;
  const number = (value) => value.toFixed(2);
  const rows = scenarios.flatMap((item) =>
    policies.map((policy) => {
      const metrics = item.report.policies[policy];
      const goodput = metrics.modeled_goodput_tokens_per_s;
      return `| ${item.name} | ${policy} | ${number(goodput.mean)} +/- ${number(goodput.ci95_half_width)} | ${number(metrics.recomputed_tokens.mean)} | ${number(metrics.swap_bytes_total.mean / 1024 ** 2)} |`;
    }),
  );
  return [
    `All results **modeled**, not measured on hardware. ${seeds.length} paired seeds (${seeds[0]}-${seeds.at(-1)}), synthetic branching workloads. Goodput is mean +/- t-based 95% confidence interval half-width.`,
    "",
    "| Setup | Policy | Modeled goodput (tokens/s) | Modeled recompute (tokens) | Modeled swap (MiB) |",
    "|---|---|---:|---:|---:|",
    ...rows,
    "",
    "Reproduce with `npm run demo:data`. Cost inputs are in `configs/`; raw per-seed runs and paired differences are in `public/demo/*-report.json`.",
  ].join("\n");
}
