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
