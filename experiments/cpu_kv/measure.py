import hashlib
import json
import platform
import statistics
from pathlib import Path
from time import perf_counter_ns

import numpy
import torch
import transformers
from inference import ORDER, Cache, build_model, check, generate, oracle

ARMS = ("none", "lru", "lifecycle")


def replay(model, expected, arm, clock):
    cache = Cache(arm)
    rows = []
    for index, reference in enumerate(expected):
        start = clock()
        logits, stats = generate(model, cache, index)
        elapsed = clock() - start
        check(logits, reference)
        rows.append({**stats, "ns": elapsed})
    return rows


def summarize(passes):
    totals = [sum(row["ns"] for row in rows) for rows in passes]
    return {
        "pass_ns": totals,
        "median_ns": statistics.median(totals),
        "range_ns": [min(totals), max(totals)],
        "peak_bytes": max(row["bytes"] for row in passes[0]),
        **{key: sum(row[key] for row in passes[0]) for key in ("prefill", "reuse", "recompute")},
    }


@torch.inference_mode()
def run():
    model = build_model()
    weights = hashlib.sha256()
    for name, tensor in sorted(model.state_dict().items()):
        weights.update(name.encode())
        weights.update(tensor.numpy().tobytes())
    expected = [oracle(model, index) for index in range(len(ORDER))]
    results = {arm: [] for arm in ARMS}
    for arm in ARMS:
        replay(model, expected, arm, perf_counter_ns)
    for turn in range(9):
        offset = turn % len(ARMS)
        for arm in ARMS[offset:] + ARMS[:offset]:
            results[arm].append(replay(model, expected, arm, perf_counter_ns))
    return {
        "python": platform.python_version(),
        "torch": torch.__version__,
        "transformers": transformers.__version__,
        "numpy": numpy.__version__,
        "weights_sha256": weights.hexdigest(),
        "order": ORDER,
        "oracle_ids": [scores.argmax(-1).tolist() for scores in expected],
        "summary": {arm: summarize(rows) for arm, rows in results.items()},
        "passes": results,
    }


if __name__ == "__main__":
    Path("artifacts/cpu-kv.json").write_text(json.dumps(run(), indent=2) + "\n", encoding="utf-8")
