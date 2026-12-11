import { useState } from "react";
import { numeric } from "./data";
import type { MemoryPoint, Run, Trace } from "./types";

const width = 900;
const height = 180;
const phaseNames: Record<string, string> = {
  decode: "Decode",
  pause: "Tool wait",
  queued: "Queued",
  prefill: "Prefill",
  restore: "Restore",
};

function memoryScale(run: Run) {
  return run.memory.reduce(
    (maximum, point) => Math.max(maximum, point.swapped_blocks),
    Math.max(run.budget_blocks, 1),
  );
}

function stepPath(
  points: MemoryPoint[],
  run: Run,
  key: "resident_blocks" | "swapped_blocks",
) {
  const x = (time: number) => 48 + (time / Math.max(run.makespan_us, 1)) * 826;
  const scale = memoryScale(run);
  const y = (blocks: number) => 146 - (blocks / scale) * 120;
  const steps = points
    .map((point) => `H${x(point.time_us)}V${y(point[key])}`)
    .join(" ");
  return `M48,146 ${steps} H874`;
}

export function MemoryChart({
  run,
  cursor,
  onCursor,
}: {
  run: Run;
  cursor: number;
  onCursor: (cursor: number) => void;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const inspected = hover ?? cursor;
  const points = [...run.memory].sort((a, b) => a.time_us - b.time_us);
  const budgetMiB = (run.budget_blocks * run.block_bytes) / 1024 ** 2;
  const scaleMiB = (memoryScale(run) * run.block_bytes) / 1024 ** 2;
  const plotY = (blocks: number) => 146 - (blocks / memoryScale(run)) * 120;
  const budgetY = plotY(run.budget_blocks);
  const point = [...points]
    .reverse()
    .find((sample) => sample.time_us <= inspected * run.makespan_us);
  const cursorX = 48 + inspected * 826;
  const mib = (blocks: number) =>
    numeric((blocks * run.block_bytes) / 1024 ** 2, 0);
  return (
    <section className="panel memory-panel" aria-labelledby="memory-heading">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">RESIDENCY</span>
          <h2 id="memory-heading">Memory over time</h2>
        </div>
        <span className="tag">MODELED MiB</span>
      </div>
      {points.length > 0 && (
        <dl
          className="chart-summary"
          aria-label="Modeled memory at inspected time"
        >
          <div>
            <dt>{hover === null ? "Time cursor" : "Preview time"}</dt>
            <dd>{numeric((inspected * run.makespan_us) / 1e6, 2)} s</dd>
          </div>
          <div>
            <dt>Device resident</dt>
            <dd>{mib(point?.resident_blocks ?? 0)} MiB</dd>
          </div>
          <div>
            <dt>Host swapped</dt>
            <dd>{mib(point?.swapped_blocks ?? 0)} MiB</dd>
          </div>
          <div>
            <dt>Device budget</dt>
            <dd>{mib(run.budget_blocks)} MiB</dd>
          </div>
        </dl>
      )}
      {points.length ? (
        <div
          className="chart-scroll"
          role="region"
          aria-label="Modeled memory chart"
          tabIndex={0}
        >
          <svg
            className="memory-chart"
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={`Modeled resident and swapped memory over ${numeric(run.makespan_us / 1e6)} seconds. KV budget ${budgetMiB} MiB.`}
          >
            {[0, 0.5, 1].map((part) => (
              <g key={part}>
                <line
                  x1="48"
                  x2="874"
                  y1={146 - part * 120}
                  y2={146 - part * 120}
                  className="grid-line"
                />
                <text x="38" y={150 - part * 120} textAnchor="end">
                  {numeric(part * scaleMiB, 0)}
                </text>
              </g>
            ))}
            <line
              x1="48"
              x2="874"
              y1={budgetY}
              y2={budgetY}
              className="budget-line"
            />
            <path
              d={`${stepPath(points, run, "resident_blocks")} L874,146 L48,146 Z`}
              className="resident-fill"
            />
            <path
              d={stepPath(points, run, "resident_blocks")}
              className="resident-line"
            />
            <path
              d={stepPath(points, run, "swapped_blocks")}
              className="swap-line"
            />
            <line
              x1={cursorX}
              x2={cursorX}
              y1="18"
              y2="146"
              className="cursor-line"
            />
            <circle
              cx={cursorX}
              cy={plotY(point?.resident_blocks ?? 0)}
              r="3"
              className="resident-point"
            />
            <circle
              cx={cursorX}
              cy={plotY(point?.swapped_blocks ?? 0)}
              r="3"
              className="swap-point"
            />
            <rect
              className="plot-target"
              x="48"
              y="18"
              width="826"
              height="128"
              onPointerMove={(event) => {
                if (event.pointerType === "mouse") {
                  const bounds = event.currentTarget.getBoundingClientRect();
                  setHover(
                    Math.min(
                      1,
                      Math.max(0, (event.clientX - bounds.left) / bounds.width),
                    ),
                  );
                }
              }}
              onPointerLeave={() => setHover(null)}
              onClick={(event) => {
                const bounds = event.currentTarget.getBoundingClientRect();
                const fraction = Math.min(
                  1,
                  Math.max(0, (event.clientX - bounds.left) / bounds.width),
                );
                onCursor(Math.round(fraction * 1000) / 1000);
                setHover(null);
              }}
            />
            {[0, 0.25, 0.5, 0.75, 1].map((part) => (
              <text key={part} x={48 + part * 826} y="170" textAnchor="middle">
                {numeric((part * run.makespan_us) / 1e6, 0)} s
              </text>
            ))}
          </svg>
        </div>
      ) : (
        <p className="muted">No memory samples in this run.</p>
      )}
      <div className="legend">
        <span>
          <i className="swatch resident" />
          Device resident
        </span>
        <span>
          <i className="swatch swapped" />
          Host swapped
        </span>
        <span>
          <i className="swatch budget" />
          KV budget
        </span>
        <span className="legend-end">Elapsed modeled time (s)</span>
      </div>
      <p className="chart-scroll-hint">
        Scroll the chart horizontally to inspect the full time range.
      </p>
    </section>
  );
}

export function Timeline({
  run,
  trace,
  cursor,
}: {
  run: Run;
  trace: Trace;
  cursor: number;
}) {
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  const branches = trace.branches.filter((branch) =>
    String(branch.branch_id).includes(filter.trim()),
  );
  const chosen = trace.branches.find((branch) => branch.branch_id === selected);
  return (
    <section
      className="panel timeline-panel"
      aria-labelledby="timeline-heading"
    >
      <div className="panel-heading">
        <div>
          <span className="eyebrow">EXECUTION TRACE</span>
          <h2 id="timeline-heading">Branch lifecycle</h2>
        </div>
        <label className="search-label">
          Find branch
          <input
            aria-label="Find branch"
            type="search"
            placeholder="e.g. 12"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
        </label>
      </div>
      <div className="legend phase-legend">
        {Object.entries(phaseNames).map(([state, name]) => (
          <span key={state}>
            <i className={`swatch ${state}`} />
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
        {branches.map((branch) => (
          <button
            type="button"
            className={`branch-row ${selected === branch.branch_id ? "selected" : ""}`}
            key={branch.branch_id}
            onClick={() => setSelected(branch.branch_id)}
            aria-label={`Inspect branch ${branch.branch_id}`}
            aria-pressed={selected === branch.branch_id}
          >
            <span className="branch-name">
              <span>{branch.parent_id < 0 ? "R" : "B"}</span>
              {String(branch.branch_id).padStart(2, "0")}
            </span>
            <span className="branch-track">
              <i
                className="timeline-cursor"
                style={{ left: `${cursor * 100}%` }}
              />
              {run.phases
                .filter(
                  (phase) =>
                    phase.branch === branch.branch_id &&
                    phase.end_us > phase.start_us,
                )
                .map((phase, index) => (
                  <span
                    key={index}
                    className={`phase ${phase.state}`}
                    style={{
                      left: `${(phase.start_us / run.makespan_us) * 100}%`,
                      width: `${((phase.end_us - phase.start_us) / run.makespan_us) * 100}%`,
                    }}
                    title={`${phaseNames[phase.state]}: ${numeric(phase.start_us / 1e6, 2)}-${numeric(phase.end_us / 1e6, 2)} s`}
                  />
                ))}
            </span>
          </button>
        ))}
        {!branches.length && (
          <p className="empty-inline">No branches match this ID.</p>
        )}
      </div>
      <p className="panel-note">
        {chosen
          ? `Branch ${chosen.branch_id} / ${chosen.parent_id < 0 ? "root" : `parent ${chosen.parent_id}`} / ${numeric(chosen.prompt_tokens, 0)} prompt tokens. `
          : `${trace.branches.length} simulated branches. Select a row to inspect its origin. `}
        Restore includes recomputation and swap-in; queued time is compute
        contention.
      </p>
    </section>
  );
}
