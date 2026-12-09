import argparse
import json
import os
import sys
from collections.abc import Sequence
from pathlib import Path

from forkcache.experiment import run_experiment
from forkcache.generator import WorkloadParams, generate_trace
from forkcache.rng import SplitMix64
from forkcache.settings import Settings
from forkcache.simulator_process import SubprocessSimulator
from forkcache.trace_format import format_trace


def build_parser(default_seed: int) -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="forkcache")
    commands = parser.add_subparsers(dest="command", required=True)
    generate = commands.add_parser("generate", help="write a seeded trace")
    generate.add_argument("--seed", type=int, default=default_seed)
    generate.add_argument("--agents", type=int, default=WorkloadParams().agents)
    generate.add_argument("--out", type=Path, required=True)
    run = commands.add_parser("run", help="compare policies over seeds")
    run.add_argument("--simulator", nargs="+", required=True)
    run.add_argument("--config", type=Path, required=True)
    run.add_argument("--seeds", type=int, default=10)
    run.add_argument("--seed-base", type=int, default=default_seed)
    run.add_argument("--agents", type=int, default=WorkloadParams().agents)
    run.add_argument("--out", type=Path, required=True)
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    settings = Settings.from_env(os.environ)
    args = build_parser(settings.random_seed).parse_args(argv)
    if args.command == "generate":
        trace = generate_trace(SplitMix64(args.seed), WorkloadParams(agents=args.agents))
        args.out.write_text(format_trace(trace), encoding="utf-8")
        return 0
    simulator = SubprocessSimulator(args.simulator, args.config)
    seeds = [args.seed_base + offset for offset in range(args.seeds)]
    report = run_experiment(simulator, WorkloadParams(agents=args.agents), seeds)
    args.out.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
