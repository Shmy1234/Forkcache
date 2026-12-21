from pathlib import Path

import pytest

from forkcache.agent_benchmark import prefix_coverage
from forkcache.agent_trace import Call, convert, read_archive, runtime_call


def test_usage_parity_and_privacy() -> None:
    call = dict(
        timestamp="1970-01-01T00:00:01Z",
        model="m",
        result="Success",
        tokens=dict(prompt=10, completion=2, cached=6),
        content="secret",
    )
    turn = dict(llm_calls=[call, dict(call, result="Failure")], tool_batches=[dict(duration_ms=3)])
    calls, counts = convert([dict(turns=[turn])])
    usage = dict(prompt_tokens=10, completion_tokens=2, prompt_tokens_details=dict(cached_tokens=6))
    assert calls == [runtime_call(0, 1000000, dict(model="m", usage=usage))]
    assert calls == [Call(1000000, 0, "m", 10, 2, 6)]
    assert counts["calls"] == 2
    assert counts["tool_batches"] == 1
    assert "secret" not in repr((calls, counts))


def test_reject_wrong_archive(tmp_path: Path) -> None:
    path = tmp_path / "archive"
    path.write_bytes(b"wrong")
    with pytest.raises(ValueError, match="SHA"):
        read_archive(path)


def test_missing_cache_is_unknown() -> None:
    usage = dict(prompt_tokens=3, completion_tokens=1)
    assert runtime_call(1, 0, dict(model="m", usage=usage)).cached is None
    with pytest.raises(ValueError, match="invalid"):
        runtime_call(1, 0, dict(model="m", usage=dict(usage, prompt_tokens=-1)))


def test_prefix_coverage_separates_cold_and_excess_tokens() -> None:
    calls = [
        Call(0, 0, "m", 5, 2, 3),
        Call(1, 0, "n", 8, 0, 2),
        Call(2, 0, "m", 10, 0, 9),
        Call(3, 0, "m", 10, 0, 10),
        Call(4, 1, "m", 10, 0, None),
    ]
    assert prefix_coverage(calls) == {
        "streams": 3,
        "reported_tokens": 24,
        "eligible_tokens": 17,
        "cold_positive_calls": 2,
        "cold_tokens": 5,
        "above_previous_calls": 1,
        "excess_tokens": 2,
    }
