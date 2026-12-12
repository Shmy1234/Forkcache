import type { MemoryPoint, Run } from "./types";

export function orderedMemory(points: MemoryPoint[]) {
  return [
    ...new Map(points.map((point) => [point.time_us, point])).values(),
  ].sort((a, b) => a.time_us - b.time_us);
}

export function recordedTransition(run: Run) {
  const points = orderedMemory(run.memory);
  const prefills = new Map(
    run.phases
      .filter(
        (phase) => phase.state === "prefill" && phase.end_us > phase.start_us,
      )
      .map((phase) => [phase.start_us, phase]),
  );
  for (let index = 1; index < points.length - 1; index += 1) {
    const before = points[index - 1];
    const transition = points[index];
    const phase = prefills.get(transition.time_us);
    const underPressure =
      transition.swapped_blocks > before.swapped_blocks ||
      transition.dropped_blocks > before.dropped_blocks;
    if (
      phase &&
      underPressure &&
      transition.resident_blocks > before.resident_blocks
    ) {
      return { phase, frames: [before, transition, points[index + 1]] };
    }
  }
}
