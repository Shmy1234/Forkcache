import hashlib
import json
from dataclasses import asdict, dataclass
from pathlib import Path

from forkcache.trace_format import Decode, Pause, format_trace, parse_trace


@dataclass(frozen=True, slots=True)
class ValidationReport:
    valid: bool
    branches: int
    decode_steps: int
    pause_steps: int
    prompt_tokens: int
    decode_tokens: int
    canonical: bool
    sha256: str


def validate_trace_text(text: str) -> ValidationReport:
    trace = parse_trace(text)
    canonical_text = format_trace(trace)
    digest = hashlib.sha256(canonical_text.encode("utf-8")).hexdigest()
    decode_steps = sum(
        1 for branch in trace.branches for step in branch.steps if isinstance(step, Decode)
    )
    pause_steps = sum(
        1 for branch in trace.branches for step in branch.steps if isinstance(step, Pause)
    )
    prompt_tokens = sum(branch.prompt_tokens for branch in trace.branches)
    decode_tokens = sum(
        step.tokens
        for branch in trace.branches
        for step in branch.steps
        if isinstance(step, Decode)
    )
    normalized_input = text.replace("\r\n", "\n")
    return ValidationReport(
        valid=True,
        branches=len(trace.branches),
        decode_steps=decode_steps,
        pause_steps=pause_steps,
        prompt_tokens=prompt_tokens,
        decode_tokens=decode_tokens,
        canonical=normalized_input == canonical_text,
        sha256=digest,
    )


def validate_trace_file(path: Path, as_json: bool) -> str:
    report = validate_trace_text(path.read_text(encoding="utf-8"))
    if as_json:
        return json.dumps(asdict(report))
    return "\n".join(
        [
            f"Valid trace: {path}",
            f"Branches: {report.branches}",
            f"Steps: {report.decode_steps} decode, {report.pause_steps} pause",
            f"Tokens: {report.prompt_tokens} prompt, {report.decode_tokens} decode",
            f"Canonical: {'yes' if report.canonical else 'no'}",
            f"SHA-256: {report.sha256}",
        ]
    )
