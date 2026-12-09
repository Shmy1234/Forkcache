import math
from dataclasses import dataclass

from forkcache.rng import RandomSource
from forkcache.trace_format import Branch, Decode, Pause, Step, Trace


@dataclass(frozen=True, slots=True)
class WorkloadParams:
    agents: int = 8
    mean_arrival_gap_us: int = 15_000_000
    root_prompt_min: int = 1500
    root_prompt_max: int = 6000
    branches_min: int = 3
    branches_max: int = 5
    branch_extra_min: int = 200
    branch_extra_max: int = 600
    rounds_min: int = 3
    rounds_max: int = 6
    decode_min: int = 100
    decode_max: int = 400
    short_pause_probability: float = 0.7
    short_pause_min_us: int = 50_000
    short_pause_max_us: int = 500_000
    long_pause_min_us: int = 3_000_000
    long_pause_max_us: int = 15_000_000
    expected_noise_sigma: float = 0.3
    fork_delay_min_us: int = 500_000
    fork_delay_max_us: int = 2_000_000


def generate_trace(rng: RandomSource, params: WorkloadParams) -> Trace:
    branches: list[Branch] = []
    start_us = 0
    for _ in range(params.agents):
        start_us += round(rng.exponential(float(params.mean_arrival_gap_us)))
        _add_agent(rng, params, branches, start_us)
    return Trace(tuple(branches))


def _add_agent(
    rng: RandomSource, params: WorkloadParams, branches: list[Branch], start_us: int
) -> None:
    prompt = rng.randint(params.root_prompt_min, params.root_prompt_max)
    root_id = len(branches)
    root_steps = _steps(rng, params, rounds=1)
    branches.append(Branch(root_id, start_us, -1, 0, prompt, root_steps))
    for _ in range(rng.randint(params.branches_min, params.branches_max)):
        delay = rng.randint(params.fork_delay_min_us, params.fork_delay_max_us)
        extra = rng.randint(params.branch_extra_min, params.branch_extra_max)
        rounds = rng.randint(params.rounds_min, params.rounds_max)
        steps = _steps(rng, params, rounds)
        branches.append(
            Branch(len(branches), start_us + delay, root_id, prompt, prompt + extra, steps)
        )


def _steps(rng: RandomSource, params: WorkloadParams, rounds: int) -> tuple[Step, ...]:
    steps: list[Step] = []
    for _ in range(rounds):
        steps.append(Decode(rng.randint(params.decode_min, params.decode_max)))
        steps.append(_pause(rng, params))
    steps.append(Decode(rng.randint(params.decode_min, params.decode_max)))
    return tuple(steps)


def _pause(rng: RandomSource, params: WorkloadParams) -> Pause:
    if rng.uniform() < params.short_pause_probability:
        actual = rng.randint(params.short_pause_min_us, params.short_pause_max_us)
    else:
        actual = rng.randint(params.long_pause_min_us, params.long_pause_max_us)
    expected = max(1, round(actual * math.exp(params.expected_noise_sigma * rng.normal())))
    return Pause(actual, expected)
