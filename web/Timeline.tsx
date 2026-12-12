import { useMemo, useState } from "react";
import { numeric } from "./data";
import type { Phase, Run, Trace } from "./types";

const phaseNames: Record<string, string> = {
  decode: "Decode",
  pause: "Tool wait",
  queued: "Queued",
  prefill: "Prefill",
  restore: "Restore",
};

export function Timeline({
  run,
  trace,
  time,
  replayBranch,
}: {
  run: Run;
  trace: Trace;
  time: number;
  replayBranch?: number;
}) {
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  const branches = trace.branches.filter((branch) =>
    String(branch.branch_id).includes(filter.trim()),
  );
  const chosen = trace.branches.find((branch) => branch.branch_id === selected);
  const phasesByBranch = useMemo(() => {
    const grouped = new Map<number, Phase[]>();
    for (const phase of run.phases) {
      if (phase.end_us <= phase.start_us) continue;
      const phases = grouped.get(phase.branch);
      if (phases) phases.push(phase);
      else grouped.set(phase.branch, [phase]);
    }
    return grouped;
  }, [run]);
  const duration = Math.max(run.makespan_us, 1);
  const activePhase = (branch: number) =>
    phasesByBranch
      .get(branch)
      ?.find((phase) => phase.start_us <= time && time < phase.end_us);
  const chosenPhase = chosen && activePhase(chosen.branch_id);

  return (
    <section className="timeline-panel" aria-labelledby="timeline-heading">
      <div className="panel-heading">
        <h2 id="timeline-heading">Branch lifecycle</h2>
        <label className="search-label">
          Find branch
          <input
            aria-label="Find branch"
            type="search"
            placeholder="ID"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
        </label>
      </div>
      <div className="legend phase-legend">
        {Object.entries(phaseNames).map(([state, name]) => (
          <span key={state}>
            <i className={`swatch ${state}`} aria-hidden="true" />
            {name}
          </span>
        ))}
      </div>
      <div className="timeline-axis">
        <span>Branch ID</span>
        <span>0 s</span>
        <span>{numeric(run.makespan_us / 1e6)} s modeled</span>
      </div>
      <div className="timeline-scroll">
        {branches.map((branch) => {
          const active = activePhase(branch.branch_id);
          return (
            <button
              type="button"
              className="branch-row"
              key={branch.branch_id}
              onClick={() => setSelected(branch.branch_id)}
              aria-label={`Inspect branch ${branch.branch_id}`}
              aria-pressed={selected === branch.branch_id}
              data-replay-branch={
                replayBranch === branch.branch_id || undefined
              }
              aria-describedby={
                selected === branch.branch_id ? "branch-inspector" : undefined
              }
            >
              <span className="branch-name">{branch.branch_id}</span>
              <span className="branch-track" aria-hidden="true">
                <i
                  className="timeline-cursor"
                  style={{ left: `${(time / duration) * 100}%` }}
                />
                {phasesByBranch.get(branch.branch_id)?.map((phase, index) => (
                  <span
                    key={index}
                    className={`phase ${phase.state}${phase === active ? " at-cursor" : ""}`}
                    style={{
                      left: `${(phase.start_us / duration) * 100}%`,
                      width: `${((phase.end_us - phase.start_us) / duration) * 100}%`,
                    }}
                    title={`${phaseNames[phase.state]}: ${numeric(phase.start_us / 1e6, 2)}-${numeric(phase.end_us / 1e6, 2)} s`}
                  />
                ))}
              </span>
            </button>
          );
        })}
        {!branches.length && (
          <p className="empty-inline">
            {trace.branches.length
              ? "No branches match this ID."
              : "No branches in this trace."}
          </p>
        )}
      </div>
      <div className="branch-inspector" id="branch-inspector">
        {chosen ? (
          <>
            <p className="branch-origin">
              {`Branch ${chosen.branch_id} / ${chosen.parent_id < 0 ? "root" : `parent ${chosen.parent_id}`} / ${numeric(chosen.prompt_tokens, 0)} prompt tokens`}
            </p>
            <p>
              {chosenPhase
                ? `${phaseNames[chosenPhase.state]} at cursor · ${numeric(chosenPhase.start_us / 1e6, 2)} to ${numeric(chosenPhase.end_us / 1e6, 2)} s`
                : "No recorded phase at the time cursor."}
            </p>
          </>
        ) : (
          <p>Select a branch to see its origin and phase at the time cursor.</p>
        )}
        <p>
          Restore includes recomputation and swap-in. Queued time is compute
          contention.
        </p>
      </div>
    </section>
  );
}
