import { useMemo, useState } from "react";
import { MemoryChart } from "./Charts";
import { numeric } from "./data";
import { BranchInspector, Timeline } from "./Timeline";
import { TransitionReplay } from "./TransitionReplay";
import { recordedTransition } from "./transition";
import type { Run, Trace } from "./types";

const cursorKeySteps: Record<string, number> = {
  ArrowLeft: -1,
  ArrowDown: -1,
  ArrowRight: 1,
  ArrowUp: 1,
  PageDown: -10,
  PageUp: 10,
};

function TimeScrubber({
  cursor,
  time,
  onScrub,
}: {
  cursor: number;
  time: number;
  onScrub: (cursor: number) => void;
}) {
  const seconds = numeric(time / 1e6, 2);
  return (
    <div className="scrubber">
      <label htmlFor="time-cursor">Inspect modeled time</label>
      <output htmlFor="time-cursor" aria-live="off">
        {seconds} s
      </output>
      <input
        id="time-cursor"
        type="range"
        min="0"
        max="100"
        step="0.1"
        value={cursor * 100}
        aria-describedby="scrubber-keys"
        aria-valuetext={`${seconds} seconds modeled`}
        onKeyDown={(event) => {
          if (!Object.hasOwn(cursorKeySteps, event.key)) return;
          event.preventDefault();
          const tenths =
            Math.round(cursor * 1000) + cursorKeySteps[event.key] * 10;
          onScrub(Math.min(1000, Math.max(0, tenths)) / 1000);
        }}
        onChange={(event) => onScrub(Number(event.target.value) / 100)}
      />
      <span className="sr-only" id="scrubber-keys">
        Use arrow keys for one percent, Page Up or Down for ten percent, and
        Home or End to jump to the start or end.
      </span>
    </div>
  );
}

export function TraceScope({
  run,
  trace,
  time,
  exactTime,
  cursor,
  onScrub,
  onFrame,
  active,
}: {
  run: Run;
  trace: Trace;
  time: number;
  exactTime?: number;
  cursor: number;
  onScrub: (cursor: number) => void;
  onFrame: (time: number) => void;
  active: boolean;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const [preview, setPreview] = useState<{
    run: Run;
    baseTime: number;
    fraction: number;
  } | null>(null);
  const hovering = active && preview?.run === run && preview.baseTime === time;
  const inspectedTime = hovering ? preview.fraction * run.makespan_us : time;
  const transition = useMemo(() => recordedTransition(run), [run]);
  const replayBranch =
    exactTime !== undefined ? transition?.phase.branch : undefined;

  return (
    <div className="trace-panels">
      <MemoryChart
        run={run}
        time={inspectedTime}
        previewing={hovering}
        onPreview={(fraction) =>
          setPreview(
            fraction === null ? null : { run, baseTime: time, fraction },
          )
        }
        onCursor={onScrub}
      />
      <Timeline
        run={run}
        trace={trace}
        time={inspectedTime}
        selected={selected}
        onSelect={setSelected}
        replayBranch={replayBranch}
      />
      <TimeScrubber cursor={cursor} time={time} onScrub={onScrub} />
      <div className="scope-inspectors">
        {transition && (
          <TransitionReplay
            transition={transition}
            time={exactTime}
            budget={run.budget_blocks}
            onFrame={onFrame}
            active={active}
          />
        )}
        <BranchInspector
          run={run}
          trace={trace}
          time={inspectedTime}
          selected={selected}
        />
      </div>
    </div>
  );
}
