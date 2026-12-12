import re
from dataclasses import dataclass

HEADER = "forkcache-trace 1"
_ASCII_INT = re.compile(r"^-?[0-9]+$")


class TraceFormatError(ValueError):
    pass


@dataclass(frozen=True, slots=True)
class Decode:
    tokens: int


@dataclass(frozen=True, slots=True)
class Pause:
    actual_us: int
    expected_us: int


Step = Decode | Pause


@dataclass(frozen=True, slots=True)
class Branch:
    branch_id: int
    start_us: int
    parent_id: int
    fork_tokens: int
    prompt_tokens: int
    steps: tuple[Step, ...]


@dataclass(frozen=True, slots=True)
class Trace:
    branches: tuple[Branch, ...]


def format_trace(trace: Trace) -> str:
    lines = [HEADER]
    for branch in trace.branches:
        lines.append(
            f"branch {branch.branch_id} {branch.start_us} {branch.parent_id} "
            f"{branch.fork_tokens} {branch.prompt_tokens}"
        )
        lines.extend(_format_step(step) for step in branch.steps)
    return "\n".join(lines) + "\n"


def _format_step(step: Step) -> str:
    if isinstance(step, Decode):
        return f"decode {step.tokens}"
    return f"pause {step.actual_us} {step.expected_us}"


def parse_trace(text: str) -> Trace:
    if "\x00" in text:
        raise TraceFormatError("trace contains NUL byte")
    numbered = [(i, line) for i, line in enumerate(text.splitlines(), start=1) if line.strip()]
    if not numbered or numbered[0][1] != HEADER:
        raise TraceFormatError("missing trace header")
    heads: list[tuple[int, int, int, int, int]] = []
    steps: list[list[Step]] = []
    for number, line in numbered[1:]:
        parts = line.split()
        if parts[0] == "branch":
            heads.append(_parse_head(parts, number))
            steps.append([])
        elif not steps:
            raise TraceFormatError(f"line {number}: step before any branch")
        else:
            steps[-1].append(_parse_step(parts, number))
    branches = tuple(Branch(*head, tuple(own)) for head, own in zip(heads, steps, strict=True))
    _validate(branches)
    return Trace(branches)


def _numbers(parts: list[str], count: int, number: int) -> list[int]:
    if len(parts) != count + 1:
        raise TraceFormatError(f"line {number}: expected {count} fields")
    values: list[int] = []
    for part in parts[1:]:
        if not _ASCII_INT.match(part):
            raise TraceFormatError(f"line {number}: not an integer")
        values.append(int(part))
    return values


def _parse_head(parts: list[str], number: int) -> tuple[int, int, int, int, int]:
    values = _numbers(parts, 5, number)
    return values[0], values[1], values[2], values[3], values[4]


def _parse_step(parts: list[str], number: int) -> Step:
    if parts[0] == "decode":
        return Decode(_numbers(parts, 1, number)[0])
    if parts[0] == "pause":
        values = _numbers(parts, 2, number)
        return Pause(values[0], values[1])
    raise TraceFormatError(f"line {number}: unknown record {parts[0]}")


def _validate(branches: tuple[Branch, ...]) -> None:
    if not branches:
        raise TraceFormatError("trace is empty")
    for index, branch in enumerate(branches):
        if branch.branch_id != index:
            raise TraceFormatError("branch ids must be 0..n-1 in order")
        _validate_branch(branch, branches)


def _validate_branch(branch: Branch, branches: tuple[Branch, ...]) -> None:
    if branch.prompt_tokens <= 0 or branch.start_us < 0:
        raise TraceFormatError(f"branch {branch.branch_id}: invalid prompt or start")
    if not 0 <= branch.fork_tokens <= branch.prompt_tokens:
        raise TraceFormatError(f"branch {branch.branch_id}: invalid fork tokens")
    if branch.parent_id < -1 or branch.parent_id >= branch.branch_id:
        raise TraceFormatError(f"branch {branch.branch_id}: invalid parent id")
    if branch.parent_id == -1 and branch.fork_tokens != 0:
        raise TraceFormatError(f"branch {branch.branch_id}: root branch cannot have fork tokens")
    if branch.parent_id >= 0 and branches[branch.parent_id].start_us > branch.start_us:
        raise TraceFormatError(f"branch {branch.branch_id}: parent starts later")
    if not branch.steps or not isinstance(branch.steps[-1], Decode):
        raise TraceFormatError(f"branch {branch.branch_id}: last step must be a decode")
    for step in branch.steps:
        if isinstance(step, Decode) and step.tokens <= 0:
            raise TraceFormatError(f"branch {branch.branch_id}: decode tokens must be positive")
        if isinstance(step, Pause) and (step.actual_us <= 0 or step.expected_us <= 0):
            raise TraceFormatError(f"branch {branch.branch_id}: pause durations must be positive")
