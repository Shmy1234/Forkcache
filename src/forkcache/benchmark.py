import hashlib
import json
import time
from collections.abc import Sequence
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Any

from forkcache.experiment import POLICIES, run_experiment
from forkcache.generator import WorkloadParams
from forkcache.simulator_process import SubprocessSimulator


def run_benchmark(
    command: Sequence[str],
    config: Path,
    params: WorkloadParams,
    seeds: Sequence[int],
    policies: Sequence[str] = POLICIES,
) -> dict[str, Any]:
    config_bytes = config.read_bytes()
    config_sha256 = hashlib.sha256(config_bytes).hexdigest()
    with TemporaryDirectory() as directory:
        snapshot = Path(directory) / "cost.conf"
        snapshot.write_bytes(config_bytes)
        simulator = SubprocessSimulator(command, snapshot)
        started = time.perf_counter()
        report = run_experiment(simulator, params, seeds, policies=policies)
        elapsed_s = round(time.perf_counter() - started, 6)
    return {
        **report,
        "config_sha256": config_sha256,
        "cpu_runtime_s": elapsed_s,
        "cpu_runtime_evidence": (
            "measured: wall-clock host CPU time for trace generation and simulator runs"
        ),
    }


def format_benchmark(report: dict[str, Any], as_json: bool) -> str:
    if as_json:
        return json.dumps(report, indent=2)
    seeds = report["seeds"]
    lines = [
        f"Simulated KV benchmark ({len(seeds)} paired seeds: {seeds[0]}..{seeds[-1]})",
        "Policy       Mean recomputed (stdev)    Mean peak blocks",
    ]
    for policy, metrics in report["policies"].items():
        recomp = metrics["recomputed_tokens"]
        peak = metrics["peak_resident_blocks"]
        recomp_col = f"{recomp['mean']:.1f} ({recomp['stdev']:.1f})"
        lines.append(f"{policy:<12} {recomp_col:<26} {peak['mean']:.1f}")
    paired = report.get("paired_vs_lifecycle", {}).get("lru", {}).get("recomputed_tokens")
    if paired is not None:
        saved_mean = -paired["mean"]
        ci95 = paired["ci95_half_width"]
        lines.append(f"Tokens saved vs LRU (mean +/- 95% CI): {saved_mean:.1f} +/- {ci95:.1f}")
    lines.append(f"Measured host CPU runtime: {report['cpu_runtime_s']:.3f}s")
    lines.append(f"Note: {report['evidence']}")
    return "\n".join(lines)
