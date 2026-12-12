import subprocess
import tempfile
from collections.abc import Sequence
from pathlib import Path

from forkcache.simulator import SimResult, SimulatorError, parse_result


class SubprocessSimulator:
    def __init__(self, command: Sequence[str], config_path: Path) -> None:
        self._command = list(command)
        if "/" in self._command[0]:
            self._command[0] = str(Path(self._command[0]).absolute())
        self._config_path = config_path

    def run(self, trace_text: str, policy: str) -> SimResult:
        return parse_result(self.execute(trace_text, policy))

    def execute(self, trace_text: str, policy: str) -> str:
        with tempfile.TemporaryDirectory() as directory:
            trace_path = Path(directory) / "trace.txt"
            trace_path.write_text(trace_text, encoding="utf-8")
            try:
                completed = subprocess.run(
                    [
                        *self._command,
                        "--config",
                        str(self._config_path),
                        "--trace",
                        str(trace_path),
                        "--policy",
                        policy,
                    ],
                    capture_output=True,
                    text=True,
                    check=False,
                )
            except FileNotFoundError as error:
                exe = self._command[0]
                raise SimulatorError(
                    f"simulator not found: {exe!r}. Copy forkcache_sim into your venv "
                    "Scripts/bin directory (e.g. Copy-Item bin\\forkcache_sim.exe "
                    ".venv\\Scripts\\), set FORKCACHE_SIM, or pass --simulator PATH."
                ) from error
        if completed.returncode != 0:
            raise SimulatorError(f"simulator exited {completed.returncode}: {completed.stderr}")
        return completed.stdout
