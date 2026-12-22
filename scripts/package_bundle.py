import argparse
import sys
import tarfile
import zipfile
from pathlib import Path

BUNDLE_README = """Forkcache Portable Bundle
=========================

This archive contains:
- wheel/       Offline Python wheel for the forkcache CLI
- bin/         Native CPU simulator (forkcache_sim)
- configs/     Demo memory profiles (demo-pressure.conf, demo-roomy.conf)
- examples/    Seeded branching trace fixture (seed-1234.trace)
- LICENSE      Project license

Quick install and run (Windows PowerShell):
  cd forkcache-portable
  python -m venv .venv
  .venv\\Scripts\\python -m pip install --no-index wheel\\forkcache-0.1.0-py3-none-any.whl
  Copy-Item bin\\forkcache_sim.exe .venv\\Scripts\\
  .venv\\Scripts\\forkcache validate --trace examples\\seed-1234.trace
  .venv\\Scripts\\forkcache replay --config configs\\demo-pressure.conf --trace examples\\seed-1234.trace
  .venv\\Scripts\\forkcache benchmark --config configs\\demo-pressure.conf --seeds 3 --seed-base 1234 --agents 3

Quick install and run (Linux / macOS):
  cd forkcache-portable
  python3 -m venv .venv
  .venv/bin/python -m pip install --no-index wheel/forkcache-0.1.0-py3-none-any.whl
  cp bin/forkcache_sim .venv/bin/
  .venv/bin/forkcache validate --trace examples/seed-1234.trace
  .venv/bin/forkcache replay --config configs/demo-pressure.conf --trace examples/seed-1234.trace
  .venv/bin/forkcache benchmark --config configs/demo-pressure.conf --seeds 3 --seed-base 1234 --agents 3

All simulation timings and token counts are modeled CPU outputs.
"""


def build_bundle(repo_root: Path, simulator: Path, wheel: Path, out: Path) -> Path:
    required: list[tuple[Path, str]] = [
        (wheel, f"wheel/{wheel.name}"),
        (simulator, f"bin/{simulator.name}"),
        (repo_root / "LICENSE", "LICENSE"),
        (repo_root / "configs/demo-pressure.conf", "configs/demo-pressure.conf"),
        (repo_root / "configs/demo-roomy.conf", "configs/demo-roomy.conf"),
        (repo_root / "examples/seed-1234.trace", "examples/seed-1234.trace"),
    ]
    for src, _ in required:
        if not src.is_file():
            raise FileNotFoundError(f"missing bundle input: {src}")

    with zipfile.ZipFile(wheel) as package:
        if any(name.lower().endswith((".a", ".lib")) for name in package.namelist()):
            raise ValueError("static library in wheel, rebuild from a clean source directory")

    out.parent.mkdir(parents=True, exist_ok=True)
    prefix = "forkcache-portable"
    if out.suffix == ".zip":
        with zipfile.ZipFile(out, "w", compression=zipfile.ZIP_DEFLATED) as archive:
            for src, rel in required:
                archive.write(src, f"{prefix}/{rel}")
            archive.writestr(f"{prefix}/README.txt", BUNDLE_README)
    else:
        with tarfile.open(out, "w:gz") as archive:
            for src, rel in required:
                archive.add(src, arcname=f"{prefix}/{rel}")
            info = tarfile.TarInfo(f"{prefix}/README.txt")
            data = BUNDLE_README.encode("utf-8")
            info.size = len(data)
            import io

            archive.addfile(info, io.BytesIO(data))
    return out


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build portable Forkcache archive")
    parser.add_argument("--simulator", type=Path, required=True)
    parser.add_argument("--wheel", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args(argv)
    repo_root = Path(__file__).resolve().parent.parent
    result = build_bundle(repo_root, args.simulator, args.wheel, args.out)
    print(f"Wrote portable bundle: {result}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
