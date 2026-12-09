from collections.abc import Mapping
from dataclasses import dataclass

DEFAULT_SEED = 1234


class SettingsError(ValueError):
    pass


@dataclass(frozen=True, slots=True)
class Settings:
    random_seed: int

    @classmethod
    def from_env(cls, environ: Mapping[str, str]) -> "Settings":
        raw = environ.get("RANDOM_SEED", str(DEFAULT_SEED))
        try:
            return cls(random_seed=int(raw))
        except ValueError as error:
            raise SettingsError("RANDOM_SEED must be an integer") from error
