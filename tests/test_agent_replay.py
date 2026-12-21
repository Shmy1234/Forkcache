import pytest
from hypothesis import given
from hypothesis import strategies as st

from forkcache.agent_replay import KV_BYTES, Cache, Config, Policy, replay
from forkcache.agent_trace import Call, runtime_call


def calls() -> list[Call]:
    return [Call(0, 0, "m", 10, 0, 0), Call(100, 1, "m", 10, 0, 0), Call(200, 0, "m", 10, 0, 8)]


def test_serial_link_and_queue() -> None:
    result = replay(calls(), Config(10, 20, KV_BYTES), Policy.LRU)
    assert result.swap_out_bytes == 20 * KV_BYTES
    assert result.swap_in_bytes == 8 * KV_BYTES
    assert result.recomputed == 0
    assert result.elapsed_us == 22 * 40 + 28
    assert result.p95_us == 20 * 40 + 10 - 100
    assert result.goodput == pytest.approx(3000000 / 908)


def test_cost_cliff_and_identity() -> None:
    result = replay(calls(), Config(10, 20, KV_BYTES // 20), Policy.LIFECYCLE)
    assert result.swap_out_bytes == 0
    assert result.recomputed == 8
    a, b, _ = calls()
    other = Call(200, 0, "other", 10, 0, 10)
    assert replay([a, b, other], Config(30, 0, 1), Policy.PREFIX).prefill == 30


def test_runtime_replay_parity() -> None:
    live = [
        runtime_call(
            c.session,
            c.at_us,
            dict(
                model="m",
                usage=dict(
                    prompt_tokens=10,
                    completion_tokens=0,
                    prompt_tokens_details=dict(cached_tokens=c.cached),
                ),
            ),
        )
        for c in calls()
    ]
    for policy in Policy:
        assert replay(live, Config(10, 20, KV_BYTES), policy) == replay(
            calls(), Config(10, 20, KV_BYTES), policy
        )


@given(st.integers(10, 30), st.integers(0, 20), st.integers(1, KV_BYTES))
def test_conservation(device: int, host: int, rate: int) -> None:
    for policy in Policy:
        r = replay(calls(), Config(device, host, rate), policy)
        assert r.peak_device <= device
        assert r.peak_host <= host
        assert r.swap_in_bytes <= r.swap_out_bytes
        assert r.prefill + r.hits + r.swap_in_bytes // KV_BYTES == 30
        assert r.recomputed <= 8


def test_capacity_failure() -> None:
    with pytest.raises(ValueError, match="capacity"):
        replay(calls(), Config(9, 0, 1), Policy.LRU)


def test_policy_ranks_only_observed_history() -> None:
    trace = [
        Call(t, s, "m", 10, 0, 10) for t, s in [(0, 0), (100, 0), (101, 1), (102, 2), (103, 0)]
    ]
    config = Config(20, 0, 1)
    assert replay(trace, config, Policy.LRU).recomputed == 10
    assert replay(trace, config, Policy.PREFIX).recomputed == 0
    assert replay(trace, config, Policy.LIFECYCLE).recomputed == 10


def test_slow_call_misses_slo() -> None:
    r = replay([Call(0, 0, "m", 1, 1000, None)], Config(1001, 0, 1), Policy.LRU)
    assert r.goodput == 0


def test_lifecycle_preserves_nearer_predicted_return() -> None:
    trace = [
        Call(t * 1000, s, "m", 10, 0, 10)
        for t, s in [(0, 1), (90, 0), (100, 0), (101, 1), (102, 2), (103, 0)]
    ]
    config = Config(20, 0, 1)
    assert replay(trace, config, Policy.LRU).recomputed == 10
    assert replay(trace, config, Policy.LIFECYCLE).recomputed == 0


@pytest.mark.parametrize(("arrival", "finish"), [(301, 1200), (3000, 3400)])
def test_overdue_predictions_use_service_clock(arrival: int, finish: int) -> None:
    trace = [
        Call(t, s, "m", 10, 0, 10)
        for t, s in [(0, 0), (100, 1), (200, 0), (300, 1), (arrival, 2), (arrival + 1, 1)]
    ]
    result = replay(trace, Config(20, 0, 1), Policy.LIFECYCLE)
    assert result.hits == 30
    assert result.elapsed_us == finish
    assert result.p95_us == max(700, finish - arrival)


def test_second_spill_crosses_arrival_prediction() -> None:
    trace = [
        Call(t, s, "m", 10, 0, 10) for t, s in [(0, 0), (1000, 2), (1995, 1), (2000, 0), (2500, 1)]
    ]
    trace.extend([Call(3000, 3, "m", 20, 0, 0), Call(3001, 1, "m", 10, 0, 10)])
    config = Config(30, 30, KV_BYTES)
    cache = Cache(config, Policy.LIFECYCLE)
    starts = [0, 1000, 1995, 2395, 2500, 3000, 3820]
    assert [cache.serve(c, t) for c, t in zip(trace, starts, strict=True)] == [
        400,
        400,
        400,
        0,
        0,
        820,
        0,
    ]
    assert cache.history[0, "m"].gap == 2000
    assert list(cache.host) == [(0, "m"), (2, "m")]
    result = replay(trace, config, Policy.LIFECYCLE)
    assert result.hits == 30
    assert result.swap_out_bytes == 20 * KV_BYTES
    assert result.swap_in_bytes == 0
    assert result.elapsed_us == 3820
    assert result.p95_us == 820


def test_idle_time_expires_predictions() -> None:
    trace = [
        Call(t, s, "m", 10, 0, 10)
        for t, s in [(0, 1), (1000, 0), (1500, 0), (1600, 1), (4000, 2), (4001, 1)]
    ]
    result = replay(trace, Config(20, 0, 1), Policy.LIFECYCLE)
    assert result.hits == 30
    assert result.elapsed_us == 4400
