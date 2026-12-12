import { useMemo, useState } from "react";
import { numeric } from "./data";
import { orderedMemory } from "./transition";
import type { MemoryPoint, Run } from "./types";

const width = 800;
const height = 160;
const timeTicks = [0, 0.25, 0.5, 0.75, 1];
const memoryTicks = [1, 0.75, 0.5, 0.25, 0];

function stepPath(
  points: MemoryPoint[],
  key: "resident_blocks" | "swapped_blocks",
  duration: number,
  scale: number,
) {
  const steps = points
    .map(({ time_us, [key]: blocks }) => {
      const x = (time_us / duration) * width;
      const y = height - (blocks / scale) * height;
      return `H${x}V${y}`;
    })
    .join(" ");
  return `M0,${height} ${steps} H${width}`;
}

function sampleAt(points: MemoryPoint[], time: number) {
  let low = 0;
  let high = points.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (points[middle].time_us <= time) low = middle + 1;
    else high = middle;
  }
  return points[low - 1];
}

function pointerFraction(target: SVGRectElement, clientX: number) {
  const bounds = target.getBoundingClientRect();
  return Math.min(1, Math.max(0, (clientX - bounds.left) / bounds.width));
}

export function MemoryChart({
  run,
  time,
  onCursor,
}: {
  run: Run;
  time: number;
  onCursor: (cursor: number) => void;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const inspectedTime = hover === null ? time : hover * run.makespan_us;
  const duration = Math.max(run.makespan_us, 1);
  const { points, scale, resident, swapped } = useMemo(() => {
    const points = orderedMemory(run.memory);
    const scale = points.reduce(
      (maximum, point) =>
        Math.max(maximum, point.resident_blocks, point.swapped_blocks),
      Math.max(run.budget_blocks, 1),
    );
    return {
      points,
      scale,
      resident: stepPath(points, "resident_blocks", duration, scale),
      swapped: stepPath(points, "swapped_blocks", duration, scale),
    };
  }, [run, duration]);
  const point = sampleAt(points, inspectedTime);
  const cursorX = run.makespan_us
    ? (inspectedTime / run.makespan_us) * width
    : 0;
  const plotY = (blocks: number) => height - (blocks / scale) * height;
  const mib = (blocks: number) =>
    numeric((blocks * run.block_bytes) / 1024 ** 2, 0);

  return (
    <section className="memory-panel" aria-labelledby="memory-heading">
      <div className="panel-heading">
        <h2 id="memory-heading">Memory over time</h2>
        <span className="tag">Modeled MiB</span>
      </div>
      {points.length ? (
        <>
          <dl
            className="chart-summary"
            aria-label="Modeled memory at inspected time"
          >
            <div className="time-reading">
              <dt>{hover === null ? "Time cursor" : "Preview time"}</dt>
              <dd>{numeric(inspectedTime / 1e6, 2)} s</dd>
            </div>
            <div className="resident-reading">
              <dt>
                <i className="swatch resident" aria-hidden="true" />
                Device resident
              </dt>
              <dd>{mib(point?.resident_blocks ?? 0)} MiB</dd>
            </div>
            <div className="swapped-reading">
              <dt>
                <i className="swatch swapped" aria-hidden="true" />
                Host swapped
              </dt>
              <dd>{mib(point?.swapped_blocks ?? 0)} MiB</dd>
            </div>
            <div className="budget-reading">
              <dt>
                <i className="swatch budget" aria-hidden="true" />
                Device budget
              </dt>
              <dd>{mib(run.budget_blocks)} MiB</dd>
            </div>
          </dl>
          <div className="chart-frame">
            <div className="memory-axis" aria-hidden="true">
              {memoryTicks.map((tick) => (
                <span key={tick}>{mib(tick * scale)}</span>
              ))}
            </div>
            <svg
              className="memory-chart"
              viewBox={`0 0 ${width} ${height}`}
              preserveAspectRatio="none"
              role="img"
              aria-label={`Modeled resident and swapped memory over ${numeric(run.makespan_us / 1e6)} seconds. KV budget ${mib(run.budget_blocks)} MiB. Use the time slider to read values.`}
            >
              {timeTicks.map((tick) => (
                <line
                  key={tick}
                  x1={width * tick}
                  x2={width * tick}
                  y1="0"
                  y2={height}
                  className="grid-line"
                />
              ))}
              {memoryTicks.map((tick) => (
                <line
                  key={tick}
                  x1="0"
                  x2={width}
                  y1={height * tick}
                  y2={height * tick}
                  className="grid-line"
                />
              ))}
              <path
                d={`${resident} L${width},${height} L0,${height} Z`}
                className="resident-fill"
              />
              <path d={resident} className="resident-line" />
              <path d={swapped} className="swap-line" />
              <line
                x1="0"
                x2={width}
                y1={plotY(run.budget_blocks)}
                y2={plotY(run.budget_blocks)}
                className="budget-line"
              />
              <line
                x1={cursorX}
                x2={cursorX}
                y1="0"
                y2={height}
                className="cursor-line"
              />
              <path
                d={`M${cursorX},${plotY(point?.resident_blocks ?? 0)}h0.01`}
                className="resident-point"
              />
              <path
                d={`M${cursorX},${plotY(point?.swapped_blocks ?? 0)}h0.01`}
                className="swap-point"
              />
              <rect
                className="plot-target"
                x="0"
                y="0"
                width={width}
                height={height}
                onPointerMove={(event) => {
                  if (event.pointerType === "mouse")
                    setHover(
                      pointerFraction(event.currentTarget, event.clientX),
                    );
                }}
                onPointerLeave={() => setHover(null)}
                onClick={(event) => {
                  const fraction = pointerFraction(
                    event.currentTarget,
                    event.clientX,
                  );
                  onCursor(Math.round(fraction * 1000) / 1000);
                  setHover(null);
                }}
              />
            </svg>
            <div className="time-axis" aria-hidden="true">
              {timeTicks.map((tick) => (
                <span key={tick}>
                  {numeric(
                    (tick * run.makespan_us) / 1e6,
                    run.makespan_us < 10e6 ? 1 : 0,
                  )}{" "}
                  s
                </span>
              ))}
            </div>
          </div>
          <p className="sample-note">
            {point
              ? `Sample at ${numeric(point.time_us / 1e6, 2)} s · ${numeric(point.dropped_blocks, 0)} dropped KV blocks`
              : "The time cursor is before the first memory sample."}
          </p>
        </>
      ) : (
        <p className="empty-inline">No memory samples in this run.</p>
      )}
    </section>
  );
}
