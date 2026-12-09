from hypothesis import given
from hypothesis import strategies as st

from forkcache.rng import SplitMix64


def test_same_seed_same_stream() -> None:
    first, second = SplitMix64(7), SplitMix64(7)
    assert [first.uniform() for _ in range(20)] == [second.uniform() for _ in range(20)]


def test_different_seeds_differ() -> None:
    assert SplitMix64(1).uniform() != SplitMix64(2).uniform()


def test_first_output_matches_reference_splitmix64() -> None:
    reference = 0xE220A8397B1DCDAF
    assert SplitMix64(0).uniform() == (reference >> 11) / float(1 << 53)


@given(st.integers(0, 2**63), st.integers(-50, 50), st.integers(0, 100))
def test_randint_stays_in_range(seed: int, low: int, span: int) -> None:
    rng = SplitMix64(seed)
    assert all(low <= rng.randint(low, low + span) <= low + span for _ in range(20))


@given(st.integers(0, 2**63))
def test_uniform_in_unit_interval_and_exponential_positive(seed: int) -> None:
    rng = SplitMix64(seed)
    assert all(0.0 <= rng.uniform() < 1.0 for _ in range(20))
    assert all(rng.exponential(5.0) >= 0.0 for _ in range(20))
