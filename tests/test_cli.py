import json
import sys
from pathlib import Path

import pytest

from forkcache.cli import main
from forkcache.settings import Settings, SettingsError
from forkcache.trace_format import parse_trace

FAKE = (
    "import json, sys\n"
    "print(json.dumps({'policy': sys.argv[sys.argv.index('--policy') + 1], 'budget_blocks': 10,\n"
    "'peak_resident_blocks': 5, 'makespan_us': 1000, 'modeled_goodput_tokens_per_s': 1.0,\n"
    "'recomputed_tokens': 0, 'swap_bytes_total': 0, 'resume_stall_us': 0}))\n"
)


def test_settings_read_the_seed_from_the_environment() -> None:
    assert Settings.from_env({"RANDOM_SEED": "99"}).random_seed == 99
    assert Settings.from_env({}).random_seed == 1234


def test_settings_reject_a_bad_seed() -> None:
    with pytest.raises(SettingsError):
        Settings.from_env({"RANDOM_SEED": "abc"})


def test_generate_writes_a_parseable_trace(tmp_path: Path) -> None:
    out = tmp_path / "trace.txt"
    code = main(["generate", "--seed", "3", "--agents", "2", "--out", str(out)])
    assert code == 0
    assert parse_trace(out.read_text(encoding="utf-8")).branches


def test_run_writes_a_report(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("RANDOM_SEED", raising=False)
    fake = tmp_path / "fake.py"
    fake.write_text(FAKE, encoding="utf-8")
    out = tmp_path / "report.json"
    argv = [
        "run",
        "--simulator",
        sys.executable,
        str(fake),
        "--config",
        str(tmp_path / "cost.conf"),
        "--seeds",
        "2",
        "--agents",
        "2",
        "--out",
        str(out),
    ]
    assert main(argv) == 0
    report = json.loads(out.read_text(encoding="utf-8"))
    assert report["seeds"] == [1234, 1235]
    assert set(report["policies"]) == {"lru", "prefix", "heuristic", "lifecycle"}
