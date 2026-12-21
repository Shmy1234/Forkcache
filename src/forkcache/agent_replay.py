from dataclasses import dataclass
from enum import StrEnum
from math import ceil

from forkcache.agent_trace import Call

KV_BYTES = 131072
PREFILL_US = 40
DECODE_US = 2000
SLO_US = 2000000
Key = tuple[int, str]


class Policy(StrEnum):
    LRU = "lru"
    PREFIX = "prefix"
    LIFECYCLE = "lifecycle"


@dataclass(frozen=True, slots=True)
class Config:
    device: int
    host: int
    bytes_per_us: int

    def __post_init__(self) -> None:
        if min(self.device, self.bytes_per_us) <= 0 or self.host < 0:
            raise ValueError("invalid capacity or bandwidth")

    def transfer(self, size: int) -> int:
        return (size + self.bytes_per_us - 1) // self.bytes_per_us


@dataclass(frozen=True, slots=True)
class Entry:
    size: int
    when: int
    gap: int
    prefix: int

    def rank(self, policy: Policy, now: int) -> tuple[int, int]:
        if policy == Policy.PREFIX:
            return self.prefix, self.when
        if policy == Policy.LIFECYCLE:
            return -max(0, self.when + self.gap - now), self.when
        return 0, self.when


@dataclass(slots=True)
class Metrics:
    peak_device: int = 0
    peak_host: int = 0
    hits: int = 0
    prefill: int = 0
    recomputed: int = 0
    swap_in_bytes: int = 0
    swap_out_bytes: int = 0
    elapsed_us: int = 0
    p95_us: int = 0
    goodput: float = 0
    within_slo: int = 0


class Cache:
    def __init__(self, config: Config, policy: Policy) -> None:
        self.config = config
        self.policy = policy
        self.device: dict[Key, Entry] = {}
        self.host: dict[Key, int] = {}
        self.history: dict[Key, Entry] = {}
        self.metrics = Metrics()

    def spill(self, now: int, reserved: int) -> int:
        victim = min(self.device, key=lambda k: self.device[k].rank(self.policy, now))
        size = self.device.pop(victim).size
        cost = self.config.transfer(size * KV_BYTES)
        if size + reserved > self.config.host or 2 * cost >= size * PREFILL_US:
            return 0
        while sum(self.host.values()) + size + reserved > self.config.host:
            del self.host[next(iter(self.host))]
        self.host[victim] = size
        self.metrics.peak_host = max(self.metrics.peak_host, sum(self.host.values()) + reserved)
        self.metrics.swap_out_bytes += size * KV_BYTES
        return cost

    def serve(self, c: Call, start_us: int) -> int:
        key = (c.session, c.model)
        old = self.history.get(key)
        prefix = min(c.cached or 0, old.size if old else 0)
        entry = Entry(c.prompt + c.completion, c.at_us, c.at_us - old.when if old else 0, prefix)
        if entry.size > self.config.device:
            raise ValueError("call exceeds device capacity")
        self.history[key] = entry
        hits = prefix if self.device.pop(key, None) else 0
        restored = prefix if self.host.pop(key, 0) else 0
        occupied = sum(x.size for x in self.device.values()) + entry.size
        delay = 0
        while occupied > self.config.device:
            delay += self.spill(start_us + delay, restored)
            occupied = sum(x.size for x in self.device.values()) + entry.size
        self.device[key] = entry
        m = self.metrics
        m.peak_device = max(m.peak_device, occupied)
        m.hits += hits
        m.swap_in_bytes += restored * KV_BYTES
        m.recomputed += prefix - hits - restored
        missing = c.prompt - hits - restored
        m.prefill += missing
        return (
            delay
            + self.config.transfer(restored * KV_BYTES)
            + missing * PREFILL_US
            + c.completion * DECODE_US
        )


def replay(calls: list[Call], config: Config, policy: Policy) -> Metrics:
    if not calls or any(a.at_us > b.at_us for a, b in zip(calls, calls[1:], strict=False)):
        raise ValueError("expected nonempty ordered trace")
    cache = Cache(config, policy)
    finish = calls[0].at_us
    latency = []
    for call in calls:
        start = max(finish, call.at_us)
        finish = start + cache.serve(call, start)
        latency.append(finish - call.at_us)
    m = cache.metrics
    m.elapsed_us = finish - calls[0].at_us
    m.p95_us = sorted(latency)[ceil(0.95 * len(latency)) - 1]
    m.within_slo = sum(t <= SLO_US for t in latency)
    m.goodput = m.within_slo * 1000000 / m.elapsed_us
    return m
