import argparse
import json
import os
import sys
from collections.abc import Sequence
from pathlib import Path

from forkcache.benchmark import format_benchmark, run_benchmark
from forkcache.experiment import run_experiment
from forkcache.generator import WorkloadParams, generate_trace
from forkcache.replay import replay
from forkcache.rng import SplitMix64
from forkcache.settings import Settings, SettingsError
from forkcache.simulator import SimulatorError
from forkcache.simulator_process import SubprocessSimulator
from forkcache.trace_format import TraceFormatError, format_trace
from forkcache.validate import validate_trace_file


def positive_count(value: str) -> int:
    count = int(value)
    if count <= 0:
        raise argparse.ArgumentTypeError("must be a positive integer")
    return count


def build_parser(
    default_seed: int, default_simulator: str = "forkcache_sim"
) -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="forkcache")
    commands = parser.add_subparsers(dest="command", required=True)
    generate = commands.add_parser("generate", help="write a seeded trace")
    generate.add_argument("--seed", type=int, default=default_seed)
    generate.add_argument("--agents", type=positive_count, default=WorkloadParams().agents)
    generate.add_argument("--out", type=Path, required=True)
    run = commands.add_parser("run", help="compare policies over seeds")
    run.add_argument("--simulator", nargs="+", required=True)
    run.add_argument("--config", type=Path, required=True)
    run.add_argument("--seeds", type=positive_count, default=10)
    run.add_argument("--seed-base", type=int, default=default_seed)
    run.add_argument("--agents", type=positive_count, default=WorkloadParams().agents)
    run.add_argument("--out", type=Path, required=True)
    compare = commands.add_parser("replay", help="compare lifecycle and LRU on one trace")
    compare.add_argument("--simulator", nargs="+", default=[default_simulator])
    compare.add_argument("--config", type=Path, required=True)
    compare.add_argument("--trace", type=Path, required=True)
    compare.add_argument("--json", action="store_true", help="include branch and memory timelines")
    validate = commands.add_parser("validate", help="validate trace format and determinism")
    validate.add_argument("--trace", type=Path, required=True)
    validate.add_argument("--json", action="store_true", help="emit JSON validation report")
    bench = commands.add_parser("benchmark", help="run reproducible paired CPU benchmark")
    bench.add_argument("--simulator", nargs="+", default=[default_simulator])
    bench.add_argument("--config", type=Path, required=True)
    bench.add_argument("--seeds", type=positive_count, default=5)
    bench.add_argument("--seed-base", type=int, default=default_seed)
    bench.add_argument("--agents", type=positive_count, default=WorkloadParams().agents)
    bench.add_argument("--json", action="store_true", help="emit JSON benchmark report")
    bench.add_argument("--out", type=Path, default=None, help="optional file path for output")
    return parser


def _format_error(problem: Exception, exit_code: int, as_json: bool) -> str:
    if as_json:
        return json.dumps(
            {
                "error": str(problem),
                "error_type": type(problem).__name__,
                "exit_code": exit_code,
            }
        )
    return f"forkcache: {problem}"


def main(argv: Sequence[str] | None = None) -> int:
    raw_args = list(sys.argv[1:] if argv is None else argv)
    try:
        settings = Settings.from_env(os.environ)
    except SettingsError as problem:
        print(_format_error(problem, 2, "--json" in raw_args), file=sys.stderr)
        return 2
    args = build_parser(settings.random_seed, settings.simulator).parse_args(argv)
    try:
        write_results(args)
    except (OSError, UnicodeError, SimulatorError, TraceFormatError) as problem:
        print(_format_error(problem, 1, bool(getattr(args, "json", False))), file=sys.stderr)
        return 1
    return 0


def write_results(args: argparse.Namespace) -> None:
    if args.command == "validate":
        print(validate_trace_file(args.trace, args.json))
        return
    if args.command == "replay":
        print(replay(args.simulator, args.config, args.trace, args.json))
        return
    params = WorkloadParams(agents=args.agents)
    if args.command == "benchmark":
        seeds = [args.seed_base + offset for offset in range(args.seeds)]
        bench_report = run_benchmark(args.simulator, args.config, params, seeds)
        rendered = format_benchmark(bench_report, args.json)
        if args.out is not None:
            args.out.write_text(rendered + "\n", encoding="utf-8")
        else:
            print(rendered)
        return
    if args.command == "generate":
        trace = generate_trace(SplitMix64(args.seed), params)
        args.out.write_text(format_trace(trace), encoding="utf-8")
        return
    simulator = SubprocessSimulator(args.simulator, args.config)
    seeds = [args.seed_base + offset for offset in range(args.seeds)]
    report = run_experiment(simulator, params, seeds)
    args.out.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    sys.exit(main())
