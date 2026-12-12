import json
from pathlib import Path

import pytest

from forkcache.cli import main
from forkcache.trace_format import TraceFormatError
from forkcache.validate import validate_trace_text


def test_validate_example_trace_is_deterministic() -> None:
    text = Path("examples/seed-1234.trace").read_text(encoding="utf-8")
    first = validate_trace_text(text)
    second = validate_trace_text(text)
    assert first == second
    assert first.valid is True
    assert first.canonical is True
    assert first.branches > 0
    assert first.decode_steps > 0
    assert len(first.sha256) == 64


def test_validate_detects_non_canonical_whitespace() -> None:
    text = "forkcache-trace 1\n\nbranch 0 0 -1 0 16\ndecode 8\n"
    report = validate_trace_text(text)
    assert report.valid is True
    assert report.canonical is False
    assert report.branches == 1
    assert report.decode_tokens == 8


@pytest.mark.parametrize(
    ("text", "match"),
    [
        ("forkcache-trace 1\n", "empty"),
        ("bad-header\nbranch 0 0 -1 0 16\ndecode 8\n", "header"),
        ("forkcache-trace 1\nbranch 0 0 -2 0 16\ndecode 8\n", "parent"),
        ("forkcache-trace 1\nbranch 0 0 -1 0 16\ndecode 0\n", "decode tokens"),
        ("forkcache-trace 1\nbranch 0 0 -1 0 16\npause 0 10\ndecode 8\n", "pause"),
    ],
)
def test_validate_rejects_malformed_traces(text: str, match: str) -> None:
    with pytest.raises(TraceFormatError, match=match):
        validate_trace_text(text)


def test_cli_validate_text_json_and_failure(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert main(["validate", "--trace", "examples/seed-1234.trace"]) == 0
    text_out = capsys.readouterr().out
    assert "Valid trace:" in text_out
    assert "SHA-256:" in text_out

    assert main(["validate", "--trace", "examples/seed-1234.trace", "--json"]) == 0
    payload = json.loads(capsys.readouterr().out)
    assert payload["valid"] is True
    assert payload["canonical"] is True

    bad = tmp_path / "empty.trace"
    bad.write_text("forkcache-trace 1\n", encoding="utf-8")
    assert main(["validate", "--trace", str(bad), "--json"]) == 1
    captured = capsys.readouterr()
    assert not captured.out
    assert "empty" in captured.err
    err_payload = json.loads(captured.err)
    assert err_payload["error_type"] == "TraceFormatError"
    assert err_payload["exit_code"] == 1
    assert "empty" in err_payload["error"]
