import os
import shutil
import sys
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

DEFAULT_SEED = 1234
DEFAULT_SIMULATOR = "forkcache_sim"


def discover_simulator(executable: Path | None = None) -> str:
    name = "forkcache_sim.exe" if os.name == "nt" else DEFAULT_SIMULATOR
    python_dir = (executable or Path(sys.executable)).parent
    for candidate in (python_dir / name, Path(__file__).parent / "bin" / name):
        if candidate.is_file():
            return str(candidate)
    found = shutil.which(DEFAULT_SIMULATOR)
    return found if found else DEFAULT_SIMULATOR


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
        if "FORKCACHE_SIM" in environ:
            sim = environ["FORKCACHE_SIM"].strip()
            if not sim:
                raise SettingsError("FORKCACHE_SIM must not be empty")
        else:
            sim = discover_simulator()
        return cls(random_seed=seed, simulator=sim)
