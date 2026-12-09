import subprocess
import tempfile
from collections.abc import Sequence
from pathlib import Path

from forkcache.simulator import SimResult, SimulatorError, parse_result


class SubprocessSimulator:
    def __init__(self, command: Sequence[str], config_path: Path) -> None:
        self._command = list(command)
        self._config_path = config_path

    def run(self, trace_text: str, policy: str) -> SimResult:
        with tempfile.TemporaryDirectory() as directory:
            trace_path = Path(directory) / "trace.txt"
            trace_path.write_text(trace_text, encoding="utf-8")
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
        if completed.returncode != 0:
            raise SimulatorError(f"simulator exited {completed.returncode}: {completed.stderr}")
        return parse_result(completed.stdout)
