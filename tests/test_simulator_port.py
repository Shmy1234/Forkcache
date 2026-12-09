import json
import sys
from pathlib import Path

import pytest

from forkcache.simulator import SimResult, SimulatorError, parse_result
from forkcache.simulator_process import SubprocessSimulator

GOOD = {
    "policy": "lru",
    "evidence": "modeled",
    "budget_blocks": 100,
    "peak_resident_blocks": 90,
    "makespan_us": 2_000_000,
    "modeled_goodput_tokens_per_s": 12.5,
    "recomputed_tokens": 32,
    "swap_bytes_total": 4096,
    "resume_stall_us": 10,
}


def test_parse_result_reads_numeric_metrics() -> None:
    result = parse_result(json.dumps(GOOD))
    assert isinstance(result, SimResult)
    assert result.policy == "lru"
    assert result.metrics["recomputed_tokens"] == 32.0


def test_parse_result_rejects_budget_violation() -> None:
    bad = {**GOOD, "peak_resident_blocks": 101}
    with pytest.raises(SimulatorError, match="budget"):
        parse_result(json.dumps(bad))


@pytest.mark.parametrize("text", ["not json", "[]", json.dumps({"policy": "lru"})])
def test_parse_result_rejects_malformed_output(text: str) -> None:
    with pytest.raises(SimulatorError):
        parse_result(text)


def write_fake(path: Path, body: str) -> list[str]:
    path.write_text(body, encoding="utf-8")
    return [sys.executable, str(path)]


def test_subprocess_adapter_passes_arguments_and_parses_output(tmp_path: Path) -> None:
    script = (
        "import json, sys\n"
        "args = sys.argv[1:]\n"
        "trace = open(args[args.index('--trace') + 1]).read()\n"
        f"out = {GOOD!r}\n"
        "out['policy'] = args[args.index('--policy') + 1]\n"
        "out['trace_bytes'] = len(trace)\n"
        "print(json.dumps(out))\n"
    )
    command = write_fake(tmp_path / "fake.py", script)
    simulator = SubprocessSimulator(command, tmp_path / "cost.conf")
    result = simulator.run("forkcache-trace 1\n", "lifecycle")
    assert result.policy == "lifecycle"
    assert result.metrics["trace_bytes"] == 18.0


def test_subprocess_adapter_reports_failures(tmp_path: Path) -> None:
    command = write_fake(
        tmp_path / "fail.py", "import sys\nsys.stderr.write('boom')\nsys.exit(3)\n"
    )
    simulator = SubprocessSimulator(command, tmp_path / "cost.conf")
    with pytest.raises(SimulatorError, match="boom"):
        simulator.run("forkcache-trace 1\n", "lru")
