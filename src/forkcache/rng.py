import math
from typing import Protocol

MASK = (1 << 64) - 1


class RandomSource(Protocol):
    def uniform(self) -> float: ...

    def randint(self, low: int, high: int) -> int: ...

    def normal(self) -> float: ...

    def exponential(self, mean: float) -> float: ...


class SplitMix64:
    def __init__(self, seed: int) -> None:
        self._state = seed & MASK

    def _next(self) -> int:
        self._state = (self._state + 0x9E3779B97F4A7C15) & MASK
        z = self._state
        z = ((z ^ (z >> 30)) * 0xBF58476D1CE4E5B9) & MASK
        z = ((z ^ (z >> 27)) * 0x94D049BB133111EB) & MASK
        return z ^ (z >> 31)

    def uniform(self) -> float:
        return (self._next() >> 11) / float(1 << 53)

    def randint(self, low: int, high: int) -> int:
        if high < low:
            raise ValueError("high must not be below low")
        return low + int(self.uniform() * (high - low + 1))

    def normal(self) -> float:
        first = 1.0 - self.uniform()
        second = self.uniform()
        return math.sqrt(-2.0 * math.log(first)) * math.cos(2.0 * math.pi * second)

    def exponential(self, mean: float) -> float:
        return -mean * math.log(1.0 - self.uniform())
