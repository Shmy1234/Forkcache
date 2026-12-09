import math
import statistics
from collections.abc import Sequence
from dataclasses import dataclass

T_CRITICAL_95 = {
    1: 12.706,
    2: 4.303,
    3: 3.182,
    4: 2.776,
    5: 2.571,
    6: 2.447,
    7: 2.365,
    8: 2.306,
    9: 2.262,
    10: 2.228,
    11: 2.201,
    12: 2.179,
    13: 2.160,
    14: 2.145,
    15: 2.131,
    16: 2.120,
    17: 2.110,
    18: 2.101,
    19: 2.093,
    20: 2.086,
    25: 2.060,
    30: 2.042,
}
NORMAL_95 = 1.96


@dataclass(frozen=True, slots=True)
class Summary:
    count: int
    mean: float
    stdev: float
    ci95_half_width: float


def t_critical(degrees_of_freedom: int) -> float:
    if degrees_of_freedom > max(T_CRITICAL_95):
        return NORMAL_95
    return T_CRITICAL_95[max(df for df in T_CRITICAL_95 if df <= degrees_of_freedom)]


def summarize(values: Sequence[float]) -> Summary:
    if not values:
        raise ValueError("need at least one value")
    mean = statistics.fmean(values)
    if len(values) == 1:
        return Summary(count=1, mean=mean, stdev=0.0, ci95_half_width=0.0)
    stdev = statistics.stdev(values)
    half_width = t_critical(len(values) - 1) * stdev / math.sqrt(len(values))
    return Summary(count=len(values), mean=mean, stdev=stdev, ci95_half_width=half_width)


def paired_differences(left: Sequence[float], right: Sequence[float]) -> list[float]:
    if len(left) != len(right):
        raise ValueError("paired samples must have the same length")
    return [a - b for a, b in zip(left, right, strict=True)]
