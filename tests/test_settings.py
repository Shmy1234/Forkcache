import os
from pathlib import Path

import pytest
from hypothesis import given
from hypothesis import strategies as st

from forkcache.settings import Settings, SettingsError, discover_simulator


def test_settings_use_the_default_seed_when_unset() -> None:
    assert Settings.from_env({}).random_seed == 1234


@pytest.mark.parametrize("raw", ["", "text", "12.5", "1e3", "NaN", "0x10"])
def test_settings_reject_malformed_seed_values(raw: str) -> None:
    with pytest.raises(SettingsError, match="RANDOM_SEED must be an integer"):
        Settings.from_env({"RANDOM_SEED": raw})


@given(st.integers(min_value=-(2**64), max_value=2**64))
def test_settings_round_trip_signed_decimal_seeds(seed: int) -> None:
    assert Settings.from_env({"RANDOM_SEED": f"  {seed:+d}  "}).random_seed == seed


def test_settings_simulator_env_and_empty_rejection() -> None:
    assert Settings.from_env({}).simulator == "forkcache_sim"
    assert (
        Settings.from_env({"FORKCACHE_SIM": "/opt/forkcache_sim"}).simulator == "/opt/forkcache_sim"
    )
    with pytest.raises(SettingsError, match="FORKCACHE_SIM must not be empty"):
        Settings.from_env({"FORKCACHE_SIM": "   "})


def test_discover_simulator_finds_sibling_binary(tmp_path: Path) -> None:
    name = "forkcache_sim.exe" if os.name == "nt" else "forkcache_sim"
    fake_python = tmp_path / "python"
    fake_sim = tmp_path / name
    fake_sim.write_text("", encoding="utf-8")
    assert discover_simulator(fake_python) == str(fake_sim)
