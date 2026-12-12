from collections.abc import Mapping
from dataclasses import dataclass

DEFAULT_SEED = 1234
DEFAULT_SIMULATOR = "forkcache_sim"


class SettingsError(ValueError):
    pass


@dataclass(frozen=True, slots=True)
class Settings:
    random_seed: int
    simulator: str = DEFAULT_SIMULATOR

    @classmethod
    def from_env(cls, environ: Mapping[str, str]) -> "Settings":
        raw = environ.get("RANDOM_SEED", str(DEFAULT_SEED))
        try:
            seed = int(raw)
        except ValueError as error:
            raise SettingsError("RANDOM_SEED must be an integer") from error
        sim = environ.get("FORKCACHE_SIM", DEFAULT_SIMULATOR).strip()
        if not sim:
            raise SettingsError("FORKCACHE_SIM must not be empty")
        return cls(random_seed=seed, simulator=sim)
