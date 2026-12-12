import pytest

from forkcache.trace_format import (
    Branch,
    Decode,
    Pause,
    Trace,
    TraceFormatError,
    format_trace,
    parse_trace,
)

SAMPLE = Trace(
    (
        Branch(0, 0, -1, 0, 96, (Decode(16), Pause(1000, 900), Decode(16))),
        Branch(1, 500, 0, 64, 120, (Decode(8),)),
    )
)


def test_round_trip() -> None:
    assert parse_trace(format_trace(SAMPLE)) == SAMPLE


def test_format_is_stable_text() -> None:
    text = format_trace(SAMPLE)
    assert text.splitlines()[0] == "forkcache-trace 1"
    assert "pause 1000 900" in text


@pytest.mark.parametrize(
    "text",
    [
        "",
        "forkcache-trace 1\ndecode 4\n",
        "forkcache-trace 1\nbranch 1 0 -1 0 16\ndecode 4\n",
        "forkcache-trace 1\nbranch 0 0 -1 0 16\npause 1 1\n",
        "forkcache-trace 1\nbranch 0 0 -1 0 16\ndecode x\n",
        "forkcache-trace 1\nbranch 0 0 -1 32 16\ndecode 4\n",
        "forkcache-trace 1\nbranch 0 0 -1 8 16\ndecode 4\n",
        "forkcache-trace 1\nbranch 0 0 -1 0 16\nsleep 4\n",
        "forkcache-trace 1\nbranch 0 0 -1 0 16\ndecode 4\nbranch 1 0 5 0 16\ndecode 4\n",
        "forkcache-trace 1\nbranch 0 0 -1 0 1_000\ndecode 4\n",
        "forkcache-trace 1\nbranch 0 0 -1 0 16\ndecode +4\n",
        "forkcache-trace 1\nbranch 0 0 -1 0 16\ndecode \u0664\n",
        "forkcache-trace 1\nbranch 0 0 -1 0 16\ndecode 4\x00\n",
    ],
)
def test_malformed_traces_are_rejected(text: str) -> None:
    with pytest.raises(TraceFormatError):
        parse_trace(text)


def test_error_reports_accurate_line_number_after_blank_lines() -> None:
    text = "forkcache-trace 1\n\n\nbranch 0 0 -1 0 16\nbogus 1\n"
    with pytest.raises(TraceFormatError, match="line 5:"):
        parse_trace(text)


def test_parent_must_not_start_later() -> None:
    text = "forkcache-trace 1\nbranch 0 100 -1 0 16\ndecode 4\nbranch 1 50 0 16 16\ndecode 4\n"
    with pytest.raises(TraceFormatError):
        parse_trace(text)
