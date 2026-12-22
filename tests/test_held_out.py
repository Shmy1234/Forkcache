from pathlib import Path

import pytest

from forkcache.held_out import audited, compare_development, verify_sources


def test_no_session_leakage() -> None:
    seen: set[str] = set()
    row = dict(session_id="a", turns=[])
    assert list(audited([row], seen)) == [row]
    with pytest.raises(ValueError, match="overlap"):
        list(audited([row], seen))
    with pytest.raises(ValueError, match="missing"):
        list(audited([dict(turns=[])], seen))


def test_reject_license_mismatch(tmp_path: Path) -> None:
    (tmp_path / "LICENSE").write_bytes(b"bad")
    with pytest.raises(ValueError, match="LICENSE"):
        verify_sources(tmp_path)


def test_development_comparison_excludes_only_cpu() -> None:
    compare_development(dict(rows=[1], cpu_ns=[1]), dict(rows=[1], cpu_ns=[2]))
    with pytest.raises(ValueError, match="development"):
        compare_development(dict(rows=[1]), dict(rows=[2]))
