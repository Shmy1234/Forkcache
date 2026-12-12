import json
from collections.abc import Sequence
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Any

from forkcache.simulator import SimulatorError
from forkcache.simulator_process import SubprocessSimulator


def replay(command: Sequence[str], config: Path, trace: Path, as_json: bool) -> str:
    text = trace.read_text(encoding="utf-8")
    with TemporaryDirectory() as directory:
        snapshot = Path(directory) / "cost.conf"
        snapshot.write_bytes(config.read_bytes())
        simulator = SubprocessSimulator(command, snapshot)
        baseline = read_run(simulator, text, "lru")
        lifecycle = read_run(simulator, text, "lifecycle")
    if baseline["budget_blocks"] != lifecycle["budget_blocks"]:
        raise SimulatorError("policy budgets differ")
    saved = baseline["recomputed_tokens"] - lifecycle["recomputed_tokens"]
    if as_json:
        return json.dumps(
            {
                "evidence": "simulated",
                "saved_tokens": saved,
                "lru": baseline,
                "lifecycle": lifecycle,
            }
        )
    rows = ["Simulated KV replay", "Policy       Peak/budget (blocks)   Recomputed tokens"]
    for run in (baseline, lifecycle):
        memory = f"{run['peak_resident_blocks']}/{run['budget_blocks']}"
        rows.append(f"{run['policy']:<12} {memory:<22} {run['recomputed_tokens']}")
    rows.append(f"Tokens saved vs LRU: {saved}")
    return "\n".join(rows)


def read_run(simulator: SubprocessSimulator, text: str, policy: str) -> dict[str, Any]:
    try:
        run = json.loads(simulator.execute(text, policy))
    except json.JSONDecodeError as error:
        raise SimulatorError("invalid simulator JSON") from error
    if not isinstance(run, dict) or run.get("policy") != policy:
        raise SimulatorError(f"expected {policy} result")
    for key in ("budget_blocks", "peak_resident_blocks", "recomputed_tokens"):
        value = run.get(key)
        if not isinstance(value, int) or isinstance(value, bool) or value < 0:
            raise SimulatorError(f"invalid {key}")
    if not run["budget_blocks"] or run["peak_resident_blocks"] > run["budget_blocks"]:
        raise SimulatorError("invalid resident block budget")
    return run
