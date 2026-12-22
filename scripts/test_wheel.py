import shutil
import subprocess
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]


class WheelBuildTest(unittest.TestCase):
    def test_repeated_wheels_preserve_and_exclude_native_libraries(self) -> None:
        with TemporaryDirectory() as directory:
            project = Path(directory)
            for manifest in ("pyproject.toml", "setup.py", "LICENSE"):
                shutil.copy(ROOT / manifest, project)
            shutil.copytree(ROOT / "src/forkcache", project / "src/forkcache")
            native = project / "build/lib"
            native.mkdir(parents=True)
            libraries = [native / "libgtest.a", native / "gmock.lib"]
            for library in libraries:
                library.write_bytes(b"native")
            obsolete = project / "src/forkcache/obsolete.py"
            obsolete.touch()
            for output in ("first", "second"):
                if output == "second":
                    obsolete.unlink()
                subprocess.run(
                    [sys.executable, "-m", "pip", "wheel", ".", "--no-deps", "-w", output],
                    cwd=project,
                    check=True,
                )
                (wheel,) = (project / output).glob("*.whl")
                with ZipFile(wheel) as archive:
                    names = archive.namelist()
                    self.assertEqual("forkcache/obsolete.py" in names, output == "first")
                    self.assertIn("forkcache/cli.py", names)
                    self.assertIn("forkcache/py.typed", names)
                    self.assertEqual([n for n in names if n.lower().endswith((".a", ".lib"))], [])
                for library in libraries:
                    self.assertEqual(library.read_bytes(), b"native")


if __name__ == "__main__":
    unittest.main()
