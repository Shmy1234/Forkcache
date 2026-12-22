import runpy
from pathlib import Path
from zipfile import ZipFile

import pytest

ROOT = Path(__file__).resolve().parents[1]
build_bundle = runpy.run_path(str(ROOT / "scripts/package_bundle.py"))["build_bundle"]


@pytest.mark.parametrize("library", ["libgtest.a", "gmock.lib"])
def test_rejects_cmake_output_in_python_wheel(tmp_path: Path, library: str) -> None:
    wheel = tmp_path / "forkcache-0.1.0-py3-none-any.whl"
    with ZipFile(wheel, "w") as archive:
        archive.writestr(library, b"static library")
    output = tmp_path / "portable.zip"
    with pytest.raises(ValueError, match="clean"):
        build_bundle(ROOT, Path(__file__), wheel, output)
    assert not output.exists()


def test_clean_wheel_and_sibling_install_instructions(tmp_path: Path) -> None:
    wheel = tmp_path / "forkcache-0.1.0-py3-none-any.whl"
    with ZipFile(wheel, "w") as archive:
        archive.writestr("forkcache/__init__.py", "")
    engine = tmp_path / "forkcache_sim.exe"
    engine.write_bytes(b"engine")
    output = build_bundle(ROOT, engine, wheel, tmp_path / "offline bundle.zip")
    with ZipFile(output) as bundle:
        assert bundle.read("forkcache-portable/bin/forkcache_sim.exe") == engine.read_bytes()
        assert bundle.read(f"forkcache-portable/wheel/{wheel.name}") == wheel.read_bytes()
        instructions = bundle.read("forkcache-portable/README.txt").decode()
        assert f"--no-index wheel\\{wheel.name}" in instructions
        assert "Copy-Item bin\\forkcache_sim.exe .venv\\Scripts\\" in instructions
