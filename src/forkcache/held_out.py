import argparse
import hashlib
import json
from collections import Counter
from collections.abc import Iterable, Iterator
from dataclasses import asdict
from datetime import UTC, datetime
from pathlib import Path
from time import process_time_ns

from forkcache.agent_benchmark import benchmark, prefix_coverage
from forkcache.agent_replay import Arm, Config, Policy, replay
from forkcache.agent_trace import MEMBER, SHA256, Call, Record, archive_records, convert

DATES = {
    "2026-06-01": "cacad69f23d3c87ac54d788fec3f8e9c84df82c0cc9638d693340423c14e68e9",
    "2026-06-02": "95b0450041095dbe88181b88841c64b1e42f55a0127aa7abe91c1c9d3b424240",
    "2026-06-03": "622a5b0742eeb196d69d9a5ee5f6457cf82d432ddc435b9eb76eb5bb4363f1d0",
}
SOURCES = {
    "LICENSE": "9bbc1ea9fe5c96df01b311a2ac864d5b18fc87b9948bfd14770e4b44db755ee9",
    "GitHubCopilotCodingAgentDataset2026.md": (
        "13b99fc6c34d90f05d10a4c6f1c80c36e296bbe837a56c2ad05b07273cab000b"
    ),
}


def verify_sources(root: Path) -> None:
    for name, digest in SOURCES.items():
        if hashlib.sha256((root / name).read_bytes()).hexdigest() != digest:
            raise ValueError(f"{name} SHA-256 mismatch")


def compare_development(actual: Record, expected: Record) -> None:
    if {k: v for k, v in actual.items() if k != "cpu_ns"} != {
        k: v for k, v in expected.items() if k != "cpu_ns"
    }:
        raise ValueError("development mismatch")


def audited(records: Iterable[Record], seen: set[str]) -> Iterator[Record]:
    for record in records:
        key = record.get("session_id")
        if not isinstance(key, str) or not key.strip():
            raise ValueError("missing session ID")
        if key in seen:
            raise ValueError("session overlap")
        seen.add(key)
        yield record


def prepare(root: Path) -> dict[str, tuple[list[Call], Record]]:
    verify_sources(root)
    dev = root.parent / "copilot.tar.gz"
    compare_development(benchmark(dev), json.loads(Path("results/copilot.json").read_bytes()))
    seen: set[str] = set()
    for _ in audited(archive_records(dev, SHA256, MEMBER), seen):
        pass
    shards = {}
    for date, digest in DATES.items():
        member = f"date={date}/shard-0000.jsonl.gz"
        records = archive_records(root / f"date.{date}.tar.gz", digest, member)
        calls, coverage = convert(audited(records, seen))
        if not calls:
            raise ValueError(f"empty shard {date}")
        report: Record = dict(
            member=member,
            sha256=digest,
            coverage=coverage,
            cumulative_unique_sessions=len(seen),
            arrival_days=Counter(
                datetime.fromtimestamp(c.at_us / 1000000, UTC).date().isoformat() for c in calls
            ),
            prefix_coverage=prefix_coverage(calls),
            prompt_tokens=sum(c.prompt for c in calls),
            completion_tokens=sum(c.completion for c in calls),
        )
        shards[date] = (calls, report)
    return shards


def paired(calls: list[Call], config: Config, arm: Arm) -> Iterator[Record]:
    baseline = None
    for policy in Policy:
        start = process_time_ns()
        result = replay(calls, config, policy, arm)
        elapsed = process_time_ns() - start
        if policy == Policy.LRU:
            baseline = result
        if baseline is None:
            raise ValueError("LRU must run first")
        yield dict(
            arm=arm,
            policy=policy,
            **asdict(config),
            **asdict(result),
            cpu_ns=elapsed,
            delta_p95_us=result.p95_us - baseline.p95_us,
            delta_goodput=result.goodput - baseline.goodput,
            delta_recomputed=result.recomputed - baseline.recomputed,
        )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("root", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    reports = {}
    for date, (calls, report) in prepare(args.root).items():
        report["rows"] = [
            row
            for arm in Arm
            for device in (655360, 1310720, 2621440)
            for rate in (4000, 8000, 32000)
            for row in paired(calls, Config(device, 1310720, rate), arm)
        ]
        reports[date] = report
    args.output.write_text(json.dumps(reports, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
