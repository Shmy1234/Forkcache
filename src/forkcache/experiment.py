import hashlib
from collections.abc import Sequence
from dataclasses import asdict
from typing import Any

from forkcache.generator import WorkloadParams, generate_trace
from forkcache.rng import SplitMix64
from forkcache.simulator import Simulator
from forkcache.stats import paired_differences, summarize
from forkcache.trace_format import format_trace

POLICIES = ("lru", "prefix", "heuristic", "lifecycle")
SUBJECT_POLICY = "lifecycle"
METRICS = (
    "modeled_goodput_tokens_per_s",
    "makespan_us",
    "recomputed_tokens",
    "swap_bytes_total",
    "peak_resident_blocks",
    "resume_stall_us",
)
EVIDENCE = (
    "modeled: every time, token rate and byte count comes from a cost model and a "
    "synthetic trace; nothing here is a GPU measurement"
)


def run_experiment(
    simulator: Simulator,
    params: WorkloadParams,
    seeds: Sequence[int],
    policies: Sequence[str] = POLICIES,
) -> dict[str, Any]:
    if not seeds:
        raise ValueError("need at least one seed")
    samples: dict[str, dict[str, list[float]]] = {
        policy: {metric: [] for metric in METRICS} for policy in policies
    }
    runs: list[dict[str, Any]] = []
    trace_digests: dict[str, str] = {}
    for seed in seeds:
        trace_text = format_trace(generate_trace(SplitMix64(seed), params))
        trace_digests[str(seed)] = hashlib.sha256(trace_text.encode("utf-8")).hexdigest()
        for policy in policies:
            result = simulator.run(trace_text, policy)
            row = {metric: result.metrics[metric] for metric in METRICS}
            for metric, value in row.items():
                samples[policy][metric].append(value)
            runs.append({"seed": seed, "policy": policy, "metrics": row})
    return {
        "evidence": EVIDENCE,
        "seeds": list(seeds),
        "trace_digests": trace_digests,
        "params": asdict(params),
        "policies": _summaries(samples),
        "paired_vs_lifecycle": _paired(samples),
        "runs": runs,
    }


def _summaries(samples: dict[str, dict[str, list[float]]]) -> dict[str, Any]:
    return {
        policy: {metric: asdict(summarize(values)) for metric, values in metrics.items()}
        for policy, metrics in samples.items()
    }


def _paired(samples: dict[str, dict[str, list[float]]]) -> dict[str, Any]:
    if SUBJECT_POLICY not in samples:
        return {}
    subject = samples[SUBJECT_POLICY]
    return {
        policy: {
            metric: asdict(summarize(paired_differences(subject[metric], values)))
            for metric, values in metrics.items()
        }
        for policy, metrics in samples.items()
        if policy != SUBJECT_POLICY
    }
