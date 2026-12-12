import json
import sys
from pathlib import Path

import pytest

from forkcache.cli import main
from forkcache.trace_format import parse_trace

FAKE = (
    "import json, sys\n"
    "print(json.dumps({'policy': sys.argv[sys.argv.index('--policy') + 1], 'budget_blocks': 10,\n"
    "'peak_resident_blocks': 5, 'makespan_us': 1000, 'modeled_goodput_tokens_per_s': 1.0,\n"
    "'recomputed_tokens': 0, 'swap_bytes_total': 0, 'resume_stall_us': 0}))\n"
)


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


def test_bad_environment_returns_config_error(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("RANDOM_SEED", "1.5")
    assert main(["generate"]) == 2
    assert capsys.readouterr().err == "forkcache: RANDOM_SEED must be an integer\n"


@pytest.mark.parametrize("agents", ["0", "-1", "many"])
def test_generate_rejects_invalid_agent_counts(
    agents: str, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    out = tmp_path / "trace.txt"
    with pytest.raises(SystemExit) as result:
        main(["generate", "--agents", agents, "--out", str(out)])
    assert result.value.code == 2
    assert "--agents" in capsys.readouterr().err
    assert not out.exists()


def test_run_rejects_zero_seeds_before_launching_simulator(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    out = tmp_path / "report.json"
    with pytest.raises(SystemExit) as result:
        main(
            [
                "run",
                "--simulator",
                str(tmp_path / "missing"),
                "--config",
                str(tmp_path / "cost.conf"),
                "--seeds",
                "0",
                "--out",
                str(out),
            ]
        )
    assert result.value.code == 2
    assert "--seeds" in capsys.readouterr().err
    assert not out.exists()


@pytest.mark.parametrize(
    ("program", "message"),
    [
        ("import sys; sys.exit(7)", "simulator exited 7"),
        ("print('invalid')", "simulator output is not JSON"),
    ],
)
def test_simulator_failure_leaves_existing_report_intact(
    program: str, message: str, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    fake = tmp_path / "fake.py"
    fake.write_text(program, encoding="utf-8")
    out = tmp_path / "report.json"
    out.write_text("existing report", encoding="utf-8")
    assert (
        main(
            [
                "run",
                "--simulator",
                sys.executable,
                str(fake),
                "--config",
                str(tmp_path / "cost.conf"),
                "--seeds",
                "1",
                "--agents",
                "1",
                "--out",
                str(out),
            ]
        )
        == 1
    )
    assert message in capsys.readouterr().err
    assert out.read_text(encoding="utf-8") == "existing report"


def test_generate_reports_an_unwritable_output_path(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert main(["generate", "--out", str(tmp_path)]) == 1
    assert capsys.readouterr().err.startswith("forkcache:")


def test_replay_pair(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    fake = tmp_path / "fake.py"
    fake.write_text(
        FAKE.replace(
            "'recomputed_tokens': 0", "'recomputed_tokens': 16 if 'lru' in sys.argv else 32"
        )
    )
    args = [
        "replay",
        "--simulator",
        sys.executable,
        str(fake),
        "--config",
        "configs/demo-pressure.conf",
        "--trace",
        "examples/seed-1234.trace",
    ]
    assert main(args) == 0
    assert "Tokens saved vs LRU: -16" in capsys.readouterr().out
    assert main([*args, "--json"]) == 0
    report = json.loads(capsys.readouterr().out)
    assert report["saved_tokens"] == -16
    assert report["lru"]["recomputed_tokens"] == 16
    assert report["lifecycle"]["recomputed_tokens"] == 32
    fake.write_text(FAKE.replace("'budget_blocks': 10", "'budget_blocks': 1"))
    assert main(args) == 1
    output = capsys.readouterr()
    assert not output.out
    assert "budget" in output.err


def test_missing_simulator_gives_actionable_diagnostic(capsys: pytest.CaptureFixture[str]) -> None:
    code = main(
        [
            "replay",
            "--simulator",
            "definitely_missing_forkcache_sim_binary",
            "--config",
            "configs/demo-pressure.conf",
            "--trace",
            "examples/seed-1234.trace",
        ]
    )
    assert code == 1
    output = capsys.readouterr()
    assert not output.out
    assert "Copy-Item" in output.err
    assert "FORKCACHE_SIM" in output.err
