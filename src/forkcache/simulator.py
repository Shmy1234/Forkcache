import json
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Protocol

REQUIRED_KEYS = (
    "policy",
    "budget_blocks",
    "peak_resident_blocks",
    "makespan_us",
    "modeled_goodput_tokens_per_s",
)


class SimulatorError(RuntimeError):
    pass


@dataclass(frozen=True, slots=True)
class SimResult:
    policy: str
    metrics: Mapping[str, float]


class Simulator(Protocol):
    def run(self, trace_text: str, policy: str) -> SimResult: ...


def parse_result(text: str) -> SimResult:
    try:
        payload = json.loads(text)
    except json.JSONDecodeError as error:
        raise SimulatorError("simulator output is not JSON") from error
    if not isinstance(payload, dict):
        raise SimulatorError("simulator output is not an object")
    missing = [key for key in REQUIRED_KEYS if key not in payload]
    if missing:
        raise SimulatorError(f"simulator output lacks {', '.join(missing)}")
    metrics = {
        key: float(value)
        for key, value in payload.items()
        if isinstance(value, int | float) and not isinstance(value, bool)
    }
    if metrics["peak_resident_blocks"] > metrics["budget_blocks"]:
        raise SimulatorError("peak resident blocks exceed the budget")
    return SimResult(policy=str(payload["policy"]), metrics=metrics)
