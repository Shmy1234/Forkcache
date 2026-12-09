import json
from collections.abc import Mapping

import pytest

from forkcache.experiment import METRICS, run_experiment
from forkcache.generator import WorkloadParams
from forkcache.simulator import SimResult
from forkcache.trace_format import parse_trace


class FakeSimulator:
    def __init__(self, goodput: Mapping[str, float]) -> None:
        self._goodput = goodput
        self.traces: list[str] = []

    def run(self, trace_text: str, policy: str) -> SimResult:
        self.traces.append(trace_text)
        assert parse_trace(trace_text).branches
        metrics = {name: 1.0 for name in METRICS}
        metrics["modeled_goodput_tokens_per_s"] = self._goodput[policy]
        return SimResult(policy=policy, metrics=metrics)


GOODPUT = {"lru": 10.0, "prefix": 11.0, "heuristic": 12.0, "lifecycle": 15.0}
PARAMS = WorkloadParams(agents=2)


def test_runs_every_policy_on_every_seed_with_identical_traces() -> None:
    simulator = FakeSimulator(GOODPUT)
    report = run_experiment(simulator, PARAMS, seeds=[1, 2, 3], policies=tuple(GOODPUT))
    assert len(report["runs"]) == 12
    assert len(simulator.traces) == 12
    assert simulator.traces[0] == simulator.traces[1] == simulator.traces[2] == simulator.traces[3]
    assert simulator.traces[0] != simulator.traces[4]


def test_summaries_and_paired_differences() -> None:
    report = run_experiment(
        FakeSimulator(GOODPUT), PARAMS, seeds=[1, 2, 3], policies=tuple(GOODPUT)
    )
    lru = report["policies"]["lru"]["modeled_goodput_tokens_per_s"]
    assert lru["mean"] == 10.0
    paired = report["paired_vs_lifecycle"]["lru"]["modeled_goodput_tokens_per_s"]
    assert paired["mean"] == 5.0
    assert paired["ci95_half_width"] == 0.0


def test_report_is_json_serializable_and_labelled_modeled() -> None:
    report = run_experiment(FakeSimulator(GOODPUT), PARAMS, seeds=[1, 2], policies=tuple(GOODPUT))
    assert "modeled" in json.loads(json.dumps(report))["evidence"]


def test_no_seeds_is_rejected() -> None:
    with pytest.raises(ValueError, match="seed"):
        run_experiment(FakeSimulator(GOODPUT), PARAMS, seeds=[], policies=tuple(GOODPUT))
