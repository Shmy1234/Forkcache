import pytest
from hypothesis import given
from hypothesis import strategies as st

from forkcache.settings import Settings, SettingsError


def test_settings_use_the_default_seed_when_unset() -> None:
    assert Settings.from_env({}).random_seed == 1234


@pytest.mark.parametrize("raw", ["", "text", "12.5", "1e3", "NaN", "0x10"])
def test_settings_reject_malformed_seed_values(raw: str) -> None:
    with pytest.raises(SettingsError, match="RANDOM_SEED must be an integer"):
        Settings.from_env({"RANDOM_SEED": raw})


@given(st.integers(min_value=-(2**64), max_value=2**64))
def test_settings_round_trip_signed_decimal_seeds(seed: int) -> None:
    assert Settings.from_env({"RANDOM_SEED": f"  {seed:+d}  "}).random_seed == seed
