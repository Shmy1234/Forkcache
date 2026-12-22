import json
from itertools import product
from pathlib import Path

from forkcache.held_out import DATES


def test_complete_paired_evidence() -> None:
    data = json.loads(Path("results/held-out.json").read_bytes())
    assert list(data) == list(DATES)
    settings = list(
        product(
            ["frozen", "conservative", "incremental"],
            [655360, 1310720, 2621440],
            [4000, 8000, 32000],
            ["lru", "prefix", "lifecycle"],
        )
    )
    for index, (date, shard) in enumerate(data.items(), 2):
        assert shard["sha256"] == DATES[date]
        assert shard["cumulative_unique_sessions"] == index * 500
        coverage = shard["coverage"]
        assert (
            coverage["calls"]
            == coverage["accepted"] + coverage["invalid"] + coverage["unsuccessful"]
        )
        rows = shard["rows"]
        for i, (row, setting) in enumerate(zip(rows, settings, strict=True)):
            assert (row["arm"], row["device"], row["bytes_per_us"], row["policy"]) == setting
            assert row["peak_device"] <= row["device"]
            assert row["peak_host"] <= row["host"] == 1310720
            assert row["cpu_ns"] > 0
            restored = row["swap_in_bytes"] // 131072
            assert row["prefill"] + row["hits"] + restored == shard["prompt_tokens"]
            eligible = row["recomputed"] + row["hits"] + restored
            if row["arm"] == "conservative":
                assert eligible <= shard["prefix_coverage"]["eligible_tokens"]
            else:
                assert eligible == shard["prefix_coverage"]["eligible_tokens"]
            baseline = rows[i - i % 3]
            for metric in ("p95_us", "goodput", "recomputed"):
                assert row["delta_" + metric] == row[metric] - baseline[metric]
