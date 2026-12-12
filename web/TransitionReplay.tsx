import { useEffect, useRef, useState } from "react";
import { numeric } from "./data";
import type { recordedTransition } from "./transition";
import type { MemoryPoint } from "./types";

type Transition = NonNullable<ReturnType<typeof recordedTransition>>;
const frameDurationMs = 800;
const motionPreference = "(prefers-reduced-motion: reduce)";

function useReplayVisibility() {
  const region = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const [foreground, setForeground] = useState(!document.hidden);
  const [reduced, setReduced] = useState(
    () => window.matchMedia(motionPreference).matches,
  );
  useEffect(() => {
    const preference = window.matchMedia(motionPreference);
    const updateMotion = () => setReduced(preference.matches);
    const updateForeground = () => setForeground(!document.hidden);
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry.isIntersecting),
    );
    if (region.current) observer.observe(region.current);
    document.addEventListener("visibilitychange", updateForeground);
    preference.addEventListener("change", updateMotion);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", updateForeground);
      preference.removeEventListener("change", updateMotion);
    };
  }, []);
  const reveal = () => setVisible(true);
  return { region, visible: foreground && visible, reduced, reveal };
}

function MemoryStrip({
  frame,
  before,
  budget,
  highlight,
}: {
  frame: MemoryPoint;
  before: MemoryPoint;
  budget: number;
  highlight: boolean;
}) {
  const residentWidth = (100 * frame.resident_blocks) / budget;
  const previousWidth = (100 * before.resident_blocks) / budget;
  return (
    <svg
      className="replay-strip"
      viewBox="0 0 100 12"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <rect className="replay-capacity" x="0" y="0" width="100" height="12" />
      <rect
        className="replay-resident"
        x="0"
        y="0"
        width={residentWidth}
        height="12"
      />
      {highlight && (
        <rect
          className="replay-increase"
          x={previousWidth}
          y="0"
          width={residentWidth - previousWidth}
          height="12"
        />
      )}
    </svg>
  );
}

function ReplayFrame({
  transition,
  index,
  budget,
  playing,
}: {
  transition: Transition;
  index: number;
  budget: number;
  playing: boolean;
}) {
  const { phase, frames } = transition;
  const titles = [
    "Before prefill",
    `Branch ${phase.branch} starts prefill`,
    "Next memory sample",
  ];
  const frame = frames[index];
  const previous = frames[Math.max(0, index - 1)];
  const residentChange = frame.resident_blocks - previous.resident_blocks;
  const swappedChange = frame.swapped_blocks - previous.swapped_blocks;
  const droppedChange = frame.dropped_blocks - previous.dropped_blocks;
  return (
    <>
      <div className="replay-frame" aria-live={playing ? "off" : "polite"}>
        <div className="replay-frame-title">
          <strong>{titles[index]}</strong>
          <span>{numeric(frame.time_us / 1e6, 2)} s modeled</span>
        </div>
        <p>
          {numeric(frame.resident_blocks, 0)} / {numeric(budget, 0)} device
          blocks
          {" · "}
          {numeric(frame.swapped_blocks, 0)} host blocks
          {" · "}
          {numeric(frame.dropped_blocks, 0)} dropped blocks
        </p>
        {index === 1 && (
          <p className="replay-delta">
            +{numeric(residentChange, 0)} resident
            {swappedChange > 0 && ` · +${numeric(swappedChange, 0)} swapped`}
            {droppedChange > 0 && ` · +${numeric(droppedChange, 0)} dropped`}
          </p>
        )}
      </div>
      <div className="replay-strip-wrap" data-playing={playing} key={index}>
        <MemoryStrip
          frame={frame}
          before={previous}
          budget={budget}
          highlight={index === 1}
        />
      </div>
    </>
  );
}

export function TransitionReplay({
  transition,
  time,
  budget,
  onFrame,
  active,
}: {
  transition: Transition;
  time?: number;
  budget: number;
  onFrame: (time: number) => void;
  active: boolean;
}) {
  const { region, visible, reduced, reveal } = useReplayVisibility();
  const [playback, setPlayback] = useState<{
    transition: Transition;
    time: number;
  } | null>(null);
  const { frames } = transition;
  const index = Math.max(
    0,
    frames.findIndex((frame) => frame.time_us === time),
  );
  const atEnd = index === frames.length - 1;
  const playing =
    playback !== null &&
    playback.transition === transition &&
    playback.time === time &&
    !atEnd &&
    visible &&
    active &&
    !reduced;
  useEffect(() => {
    if (!playing) {
      if (playback) setPlayback(null);
      return;
    }
    const timer = window.setTimeout(() => {
      const next = frames[index + 1].time_us;
      setPlayback({ transition, time: next });
      onFrame(next);
    }, frameDurationMs);
    return () => window.clearTimeout(timer);
  }, [playing, playback, frames, index, transition, onFrame]);

  function togglePlay() {
    if (playing) {
      setPlayback(null);
      return;
    }
    const next = frames[atEnd ? 0 : index].time_us;
    reveal();
    setPlayback({ transition, time: next });
    onFrame(next);
  }

  function seek(index: number) {
    setPlayback(null);
    onFrame(frames[index].time_us);
  }

  return (
    <section className="replay" aria-labelledby="replay-heading" ref={region}>
      <div className="replay-heading">
        <h3 id="replay-heading">Branch transition</h3>
        <span className="tag">Recorded result · Modeled</span>
      </div>
      <ReplayFrame
        transition={transition}
        index={index}
        budget={budget}
        playing={playing}
      />
      <div className="replay-controls">
        <button type="button" disabled={reduced} onClick={togglePlay}>
          {playing ? "Pause" : "Play"}
        </button>
        <button
          type="button"
          aria-disabled={atEnd}
          onClick={() => !atEnd && seek(index + 1)}
        >
          Step
        </button>
        <button type="button" onClick={() => seek(0)}>
          Reset
        </button>
        {reduced && <span>Reduced motion: use Step.</span>}
      </div>
    </section>
  );
}
