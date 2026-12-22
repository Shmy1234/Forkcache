import gzip
import hashlib
import json
import tarfile
from collections import Counter
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

SHA256 = "8b6da125b486aea3eb37c752adf6be14d61dd1e6a584f5967bca7077fafe8c3c"
MEMBER = "date=2026-06-07/shard-0000.jsonl.gz"
START = datetime(1970, 1, 1, tzinfo=UTC)
Record = dict[str, Any]


@dataclass(frozen=True, slots=True)
class Call:
    at_us: int
    session: int
    model: str
    prompt: int
    completion: int
    cached: int | None

    def __post_init__(self) -> None:
        values = (
            self.at_us,
            self.session,
            self.prompt,
            self.completion,
            0 if self.cached is None else self.cached,
        )
        if any(type(n) is not int or n < 0 for n in values):
            raise ValueError("invalid timing or token count")
        if (
            not isinstance(self.model, str)
            or not self.model
            or not self.prompt
            or (0 if self.cached is None else self.cached) > self.prompt
        ):
            raise ValueError("invalid model or usage")


def runtime_call(session: int, at_us: int, response: Record) -> Call:
    usage = response["usage"]
    details = usage.get("prompt_tokens_details") or {}
    return Call(
        at_us,
        session,
        response["model"],
        usage["prompt_tokens"],
        usage["completion_tokens"],
        details.get("cached_tokens"),
    )


def observed(session: int, row: Record) -> Call:
    delta = datetime.fromisoformat(row["timestamp"]) - START
    tokens = row["tokens"]
    return Call(
        round(delta.total_seconds() * 1000000),
        session,
        row["model"],
        tokens["prompt"],
        tokens["completion"],
        tokens.get("cached"),
    )


def collect(session: int, turn: Record, counts: Counter[str]) -> Iterable[Call]:
    for batch in turn["tool_batches"]:
        counts["tool_batches"] += 1
        counts["timed_batches"] += int(
            batch.get("duration_ms") is not None and bool(batch.get("timestamp"))
        )
    for row in turn["llm_calls"]:
        counts["calls"] += 1
        if row["result"] != "Success":
            counts["unsuccessful"] += 1
            continue
        try:
            call = observed(session, row)
        except (ValueError, KeyError, TypeError):
            counts["invalid"] += 1
            continue
        counts["cache_known"] += int(call.cached is not None)
        counts["cache_positive"] += int(bool(call.cached))
        yield call


def convert(records: Iterable[Record]) -> tuple[list[Call], Counter[str]]:
    counts: Counter[str] = Counter()
    calls: list[Call] = []
    for session, record in enumerate(records):
        counts["sessions"] += 1
        for turn in record["turns"]:
            counts["turns"] += 1
            calls.extend(collect(session, turn, counts))
    counts["accepted"] = len(calls)
    counts["accepted_sessions"] = len({c.session for c in calls})
    return sorted(calls, key=lambda c: c.at_us), counts


def read_archive(path: Path) -> tuple[list[Call], Counter[str]]:
    return convert(archive_records(path, SHA256, MEMBER))


def archive_records(path: Path, digest: str, name: str) -> Iterable[Record]:
    with path.open("rb") as source:
        if hashlib.file_digest(source, "sha256").hexdigest() != digest:
            raise ValueError(f"{path.name} SHA-256 mismatch")
        source.seek(0)
        with tarfile.open(fileobj=source, mode="r|gz") as archive:
            for member in archive:
                if member.name == name and member.isfile():
                    stream = archive.extractfile(member)
                    if stream is not None:
                        with gzip.GzipFile(fileobj=stream) as lines:
                            yield from (json.loads(line) for line in lines)
                            return
    raise ValueError(f"missing Copilot shard {name}")
