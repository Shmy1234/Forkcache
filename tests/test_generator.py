from hypothesis import given, settings
from hypothesis import strategies as st

from forkcache.generator import WorkloadParams, generate_trace
from forkcache.rng import SplitMix64
from forkcache.trace_format import Decode, Pause, format_trace, parse_trace

SMALL = WorkloadParams(agents=3)


def make(seed: int, params: WorkloadParams = SMALL) -> str:
    return format_trace(generate_trace(SplitMix64(seed), params))


def test_same_seed_is_byte_identical() -> None:
    assert make(11) == make(11)


def test_different_seeds_give_different_traces() -> None:
    assert make(11) != make(12)


def test_generated_trace_parses() -> None:
    trace = generate_trace(SplitMix64(5), SMALL)
    assert parse_trace(format_trace(trace)) == trace


def test_children_share_the_root_prompt() -> None:
    trace = generate_trace(SplitMix64(5), SMALL)
    roots = [branch for branch in trace.branches if branch.parent_id < 0]
    children = [branch for branch in trace.branches if branch.parent_id >= 0]
    assert len(roots) == SMALL.agents
    assert children
    for child in children:
        parent = trace.branches[child.parent_id]
        assert child.fork_tokens == parent.prompt_tokens
        assert child.prompt_tokens > child.fork_tokens


def test_pauses_carry_noisy_expected_durations() -> None:
    trace = generate_trace(SplitMix64(5), WorkloadParams(agents=6))
    pauses = [s for b in trace.branches for s in b.steps if isinstance(s, Pause)]
    assert pauses
    assert any(p.actual_us != p.expected_us for p in pauses)
    assert all(p.actual_us > 0 and p.expected_us > 0 for p in pauses)


def test_decode_lengths_respect_bounds() -> None:
    trace = generate_trace(SplitMix64(9), SMALL)
    tokens = [s.tokens for b in trace.branches for s in b.steps if isinstance(s, Decode)]
    assert all(SMALL.decode_min <= t <= SMALL.decode_max for t in tokens)


@settings(max_examples=25, deadline=None)
@given(st.integers(0, 2**32), st.integers(1, 6))
def test_any_seed_yields_a_valid_trace(seed: int, agents: int) -> None:
    text = make(seed, WorkloadParams(agents=agents))
    assert format_trace(parse_trace(text)) == text


@settings(max_examples=30, deadline=None)
@given(st.integers(-(2**63), 2**64 - 1), st.integers(1, 4), st.booleans())
def test_fixed_workload_preserves_fork_geometry_and_pause_classes(
    seed: int, agents: int, short_pause: bool
) -> None:
    params = WorkloadParams(
        agents=agents,
        branches_min=2,
        branches_max=2,
        rounds_min=2,
        rounds_max=2,
        fork_delay_min_us=900,
        fork_delay_max_us=900,
        branch_extra_min=12,
        branch_extra_max=12,
        short_pause_probability=float(short_pause),
        expected_noise_sigma=0.0,
    )
    branches = generate_trace(SplitMix64(seed), params).branches
    low, high = (
        (params.short_pause_min_us, params.short_pause_max_us)
        if short_pause
        else (params.long_pause_min_us, params.long_pause_max_us)
    )
    assert len(branches) == 3 * agents
    assert [branch.branch_id for branch in branches] == list(range(len(branches)))
    assert [root.start_us for root in branches[::3]] == sorted(
        root.start_us for root in branches[::3]
    )
    for root, first, second in zip(branches[::3], branches[1::3], branches[2::3], strict=True):
        assert root.parent_id == -1
        for child in (first, second):
            assert child.parent_id == root.branch_id
            assert child.start_us == root.start_us + 900
            assert child.fork_tokens == root.prompt_tokens
            assert child.prompt_tokens == root.prompt_tokens + 12
            assert tuple(type(step) for step in child.steps) == (
                Decode,
                Pause,
                Decode,
                Pause,
                Decode,
            )
            for pause in (step for step in child.steps if isinstance(step, Pause)):
                assert low <= pause.actual_us <= high
                assert pause.expected_us == pause.actual_us
