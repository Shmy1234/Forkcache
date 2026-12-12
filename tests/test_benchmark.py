import json
import sys
from pathlib import Path

import pytest

from forkcache.cli import main

FAKE_SIM = """
import json, sys
policy = sys.argv[sys.argv.index("--policy") + 1]
recomputed = 100 if policy == "lru" else 20
print(json.dumps({
    "policy": policy,
    "budget_blocks": 128,
    "modeled_goodput_tokens_per_s": 500.0,
    "makespan_us": 1000,
    "recomputed_tokens": recomputed,
    "swap_bytes_total": 0,
    "peak_resident_blocks": 64,
    "resume_stall_us": 0,
}))
"""


def test_cli_benchmark_text_json_and_out(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    fake = tmp_path / "fake_sim.py"
    fake.write_text(FAKE_SIM, encoding="utf-8")
    base_args = [
        "benchmark",
        "--simulator",
        sys.executable,
        str(fake),
        "--config",
        "configs/demo-pressure.conf",
        "--seeds",
        "3",
        "--seed-base",
        "100",
        "--agents",
        "2",
    ]
    assert main(base_args) == 0
    text_out = capsys.readouterr().out
    assert "Simulated KV benchmark (3 paired seeds: 100..102)" in text_out
    assert "Tokens saved vs LRU (mean +/- 95% CI): 80.0 +/- 0.0" in text_out
    assert "Measured host CPU runtime:" in text_out

    out_file = tmp_path / "bench.json"
    assert main([*base_args, "--json", "--out", str(out_file)]) == 0
    assert not capsys.readouterr().out
    payload = json.loads(out_file.read_text(encoding="utf-8"))
    assert payload["seeds"] == [100, 101, 102]
    assert len(payload["config_sha256"]) == 64
    assert sorted(payload["trace_digests"]) == ["100", "101", "102"]
    assert all(len(digest) == 64 for digest in payload["trace_digests"].values())
    assert payload["cpu_runtime_s"] >= 0.0
    assert "measured:" in payload["cpu_runtime_evidence"]
    assert payload["policies"]["lru"]["recomputed_tokens"]["mean"] == 100.0
    assert payload["policies"]["lifecycle"]["recomputed_tokens"]["mean"] == 20.0


def test_cli_benchmark_failure_returns_nonzero(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    missing = tmp_path / "missing.conf"
    code = main(
        [
            "benchmark",
            "--simulator",
            sys.executable,
            "--config",
            str(missing),
            "--seeds",
            "2",
        ]
    )
    assert code == 1
    captured = capsys.readouterr()
    assert not captured.out
    assert captured.err.startswith("forkcache:")

    json_code = main(
        [
            "benchmark",
            "--simulator",
            sys.executable,
            "--config",
            str(missing),
            "--seeds",
            "2",
            "--json",
        ]
    )
    assert json_code == 1
    json_captured = capsys.readouterr()
    assert not json_captured.out
    err_payload = json.loads(json_captured.err)
    assert err_payload["exit_code"] == 1
    assert err_payload["error_type"] == "FileNotFoundError"
    assert missing.name in err_payload["error"]
