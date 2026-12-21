import argparse
import json
from dataclasses import asdict
from pathlib import Path
from time import process_time_ns

from forkcache.agent_replay import DECODE_US, KV_BYTES, PREFILL_US, SLO_US, Config, Policy, replay
from forkcache.agent_trace import MEMBER, SHA256, read_archive


def benchmark(archive: Path) -> dict[str, object]:
    calls, coverage = read_archive(archive)
    rows = []
    for device in (655360, 1310720, 2621440):
        for rate in (4000, 8000, 32000):
            config = Config(device, 1310720, rate)
            for policy in Policy:
                start = process_time_ns()
                result = replay(calls, config, policy)
                elapsed = process_time_ns() - start
                rows.append(dict(policy=policy, **asdict(config), **asdict(result), cpu_ns=elapsed))
    return dict(
        sha256=SHA256,
        member=MEMBER,
        coverage=coverage,
        prompt_tokens=sum(c.prompt for c in calls),
        completion_tokens=sum(c.completion for c in calls),
        kv_bytes=KV_BYTES,
        prefill_us=PREFILL_US,
        decode_us=DECODE_US,
        slo_us=SLO_US,
        rows=rows,
    )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("archive", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    result = benchmark(args.archive)
    args.output.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
