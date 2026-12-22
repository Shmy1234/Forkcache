import pytest
from hypothesis import given
from hypothesis import strategies as st

from forkcache.agent_replay import KV_BYTES, Arm, Cache, Config, Entry, Policy, replay
from forkcache.agent_trace import Call


def test_conservative_excludes_only_previous_decode() -> None:
    calls = [Call(0, 0, "m", 2, 4, None), Call(1, 0, "m", 6, 0, 5)]
    config = Config(6, 0, 1)
    assert replay(calls, config, Policy.LRU).hits == 5
    assert replay(calls, config, Policy.LRU, Arm.CONSERVATIVE).hits == 2


def test_decode_reaches_capacity_before_spill() -> None:
    calls = [Call(0, 0, "m", 3, 0, 0), Call(1, 1, "m", 1, 2, 0)]
    result = replay(calls, Config(5, 3, KV_BYTES), Policy.LRU, Arm.INCREMENTAL)
    assert result.peak_device == 5
    assert result.peak_host == 3
    assert result.elapsed_us == 4163
    assert result.p95_us == 4162


@given(st.lists(st.tuples(st.integers(1, 5), st.integers(0, 5)), min_size=1, max_size=20))
def test_incremental_peak_matches_token_occupancy(sizes: list[tuple[int, int]]) -> None:
    calls = [Call(i, i, "m", prompt, output, 0) for i, (prompt, output) in enumerate(sizes)]
    resident: list[int] = []
    peak = 0
    for prompt, output in sizes:
        for active in range(prompt, prompt + output + 1):
            while sum(resident) + active > 10:
                resident.pop(0)
            peak = max(peak, sum(resident) + active)
        resident.append(prompt + output)
    result = replay(calls, Config(10, 0, KV_BYTES), Policy.LRU, Arm.INCREMENTAL)
    assert result.peak_device == peak


def test_decode_spill_delays_queue() -> None:
    calls = [
        Call(0, 0, "m", 2, 0, 0),
        Call(1, 1, "m", 3, 0, 0),
        Call(2, 0, "m", 2, 1, 2),
        Call(3, 2, "m", 1, 0, 0),
    ]
    result = replay(calls, Config(5, 3, KV_BYTES), Policy.LRU, Arm.INCREMENTAL)
    assert result.swap_out_bytes == 3 * KV_BYTES
    assert result.elapsed_us == 2243
    assert result.p95_us == 2240


def test_decode_spill_clock_includes_read_prefill_prior_write_and_decode() -> None:
    cache = Cache(Config(6, 2, KV_BYTES), Policy.LIFECYCLE, Arm.INCREMENTAL)
    cache.host[0, "m"] = 2
    cache.history[0, "m"] = Entry(2, 0, 0, 0)
    cache.device[1, "m"] = Entry(1, 1, 0, 0)
    cache.device[2, "m"] = Entry(1, 2, 3041, 0)
    cache.device[3, "m"] = Entry(1, 3, 5000, 0)
    assert cache.serve(Call(900, 0, "m", 3, 2, 2), 1000) == 4044
    assert cache.metrics.peak_host == 2
    assert list(cache.host) == [(3, "m"), (1, "m")]
    assert cache.metrics.swap_in_bytes == 2 * KV_BYTES
    assert cache.metrics.peak_device == 6


def test_capacity_failure_only_on_growth() -> None:
    cache = Cache(Config(2, 2, KV_BYTES), Policy.LRU, Arm.INCREMENTAL)
    cache.serve(Call(0, 0, "m", 1, 0, 0), 0)
    with pytest.raises(ValueError, match="capacity"):
        cache.serve(Call(1, 1, "m", 1, 2, 0), 40)
    assert cache.metrics.swap_out_bytes == KV_BYTES
    assert cache.metrics.prefill == 2


@given(st.integers(6, 18), st.integers(0, 18), st.integers(1, KV_BYTES))
def test_incremental_conservation(device: int, host: int, rate: int) -> None:
    calls = [Call(i, s, "m", 4, 2, 4) for i, s in enumerate([0, 1, 2, 0, 1, 2])]
    config = Config(device, host, rate)
    for policy in Policy:
        m = replay(calls, config, policy, Arm.INCREMENTAL)
        reads = m.swap_in_bytes // (4 * KV_BYTES)
        writes = m.swap_out_bytes // (6 * KV_BYTES)
        assert m.peak_host <= host
        assert m.peak_device <= device
        assert m.prefill + m.hits + reads * 4 == 24
        assert m.recomputed + m.hits + reads * 4 == 12
        assert reads <= writes
        assert m.elapsed_us == (
            m.prefill * 40
            + 24000
            + reads * config.transfer(4 * KV_BYTES)
            + writes * config.transfer(6 * KV_BYTES)
        )
