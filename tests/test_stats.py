import math

import pytest
from hypothesis import given
from hypothesis import strategies as st

from forkcache.stats import Summary, paired_differences, summarize, t_critical

FLOATS = st.floats(min_value=-1e6, max_value=1e6, allow_nan=False)


def test_summary_of_known_values() -> None:
    summary = summarize([1.0, 2.0, 3.0, 4.0, 5.0])
    assert summary.count == 5
    assert summary.mean == 3.0
    assert math.isclose(summary.stdev, math.sqrt(2.5))
    assert math.isclose(
        summary.ci95_half_width, 2.776 * math.sqrt(2.5) / math.sqrt(5), rel_tol=1e-3
    )


def test_single_sample_has_no_interval() -> None:
    assert summarize([4.0]) == Summary(count=1, mean=4.0, stdev=0.0, ci95_half_width=0.0)


def test_empty_input_is_rejected() -> None:
    with pytest.raises(ValueError, match="at least one"):
        summarize([])


def test_paired_differences_are_elementwise() -> None:
    assert paired_differences([3.0, 5.0], [1.0, 2.0]) == [2.0, 3.0]


def test_paired_differences_need_equal_lengths() -> None:
    with pytest.raises(ValueError, match="same length"):
        paired_differences([1.0], [1.0, 2.0])


@given(st.lists(FLOATS, min_size=2, max_size=40))
def test_interval_contains_the_mean_and_is_nonnegative(values: list[float]) -> None:
    summary = summarize(values)
    assert summary.ci95_half_width >= 0.0
    assert min(values) - 1e-6 <= summary.mean <= max(values) + 1e-6


def test_t_critical_uses_table_then_conservative_neighbour_then_normal() -> None:
    assert t_critical(9) == 2.262
    assert t_critical(22) == 2.086
    assert t_critical(500) == 1.96


def test_paired_interval_uses_within_seed_differences() -> None:
    baseline = [100.0, 1_000.0, 100_000.0]
    subject = [98.0, 1_001.0, 100_004.0]
    summary = summarize(paired_differences(subject, baseline))
    assert summary.count == 3
    assert summary.mean == 1.0
    assert summary.stdev == 3.0
    assert summary.ci95_half_width == pytest.approx(4.303 * 3 / math.sqrt(3))


@given(st.lists(st.tuples(st.integers(-(10**8), 10**8), st.integers(-100, 100)), min_size=2))
def test_paired_interval_is_invariant_to_shared_seed_effects(
    pairs: list[tuple[int, int]],
) -> None:
    baseline = [float(seed_effect) for seed_effect, _ in pairs]
    subject = [float(seed_effect + delta) for seed_effect, delta in pairs]
    expected = summarize([float(delta) for _, delta in pairs])
    forward = summarize(paired_differences(subject, baseline))
    reverse = summarize(paired_differences(baseline, subject))
    assert forward == expected
    assert reverse.mean == -forward.mean
    assert reverse.ci95_half_width == forward.ci95_half_width
