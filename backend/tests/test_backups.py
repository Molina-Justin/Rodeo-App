import json
import zipfile
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app import backups
from app.audio import AUDIO_DIR
from app.backups import BACKUP_DIR, create_backup, ensure_daily, list_backups, restore
from app.db import Session
from app.main import app
from app.models import Attempt, AttemptStatus, Difficulty, Problem

client = TestClient(app)


def log_attempt(title: str) -> None:
    with Session() as session:
        problem = Problem(slug=title, title=title, url="", difficulty=Difficulty.easy)
        session.add(
            Attempt(
                problem=problem, status=AttemptStatus.logged, started_at=datetime.now(UTC), score=80
            )
        )
        session.commit()


def titles() -> list[str]:
    with Session() as session:
        return sorted(session.scalars(select(Problem.title)))


def write_audio(name: str, data: bytes) -> None:
    path = AUDIO_DIR / "1" / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)


def test_backup_holds_database_audio_and_manifest():
    log_attempt("two-sum")
    write_audio("a.webm", b"sound")
    path = create_backup("daily")
    with zipfile.ZipFile(path) as zf:
        assert sorted(zf.namelist()) == ["audio/1/a.webm", "manifest.json", "rodeo.db"]
        assert zf.read("audio/1/a.webm") == b"sound"
    [backup] = list_backups()
    assert (backup["kind"], backup["attempts"], backup["recordings"]) == ("daily", 1, 0)
    assert backup["name"] == path.name and backup["size_bytes"] > 0


def test_list_is_newest_first_and_skips_files_that_are_not_backups():
    older, newer = create_backup("daily"), create_backup("daily")
    (BACKUP_DIR / "notes.zip").write_text("not ours")
    (BACKUP_DIR / "20990101T000000.000Z-daily.zip").write_text("not a zip")
    assert [b["name"] for b in list_backups()] == [newer.name, older.name]


def test_restore_brings_back_the_backup_and_saves_what_it_replaced():
    log_attempt("two-sum")
    write_audio("a.webm", b"old")
    saved = create_backup("daily")
    log_attempt("lru-cache")
    write_audio("a.webm", b"new")
    write_audio("b.webm", b"extra")

    before = restore(saved.name)
    assert titles() == ["two-sum"]
    assert sorted(p.name for p in AUDIO_DIR.rglob("*.webm")) == ["a.webm"]
    assert (AUDIO_DIR / "1" / "a.webm").read_bytes() == b"old"
    assert (before["kind"], before["attempts"]) == ("before-restore", 2)

    restore(before["name"])  # and undo it
    assert titles() == ["lru-cache", "two-sum"]
    assert (AUDIO_DIR / "1" / "b.webm").read_bytes() == b"extra"


def test_an_interrupted_restore_finishes_on_the_next_start(monkeypatch):
    log_attempt("two-sum")
    write_audio("a.webm", b"old")
    saved = create_backup("daily")
    log_attempt("lru-cache")
    write_audio("a.webm", b"new")

    copy, copies = backups._copy_db, []

    def killed_at_the_swap(source, target):  # the before-restore backup's copy goes through
        if copies:
            raise OSError("killed")
        copies.append(target)
        copy(source, target)

    monkeypatch.setattr(backups, "_copy_db", killed_at_the_swap)
    with pytest.raises(OSError):
        restore(saved.name)
    monkeypatch.undo()
    assert titles() == ["lru-cache", "two-sum"]

    backups.resume_restore()
    assert titles() == ["two-sum"]
    assert (AUDIO_DIR / "1" / "a.webm").read_bytes() == b"old"
    assert not backups.PENDING.exists()
    backups.resume_restore()  # nothing left to finish
    assert len(list_backups()) == 3


def test_restore_endpoint():
    log_attempt("two-sum")
    name = create_backup("daily").name
    response = client.post(f"/api/backups/{name}/restore")
    assert response.status_code == 200
    assert response.json()["kind"] == "before-restore"
    assert [b["kind"] for b in client.get("/api/backups").json()] == ["before-restore", "daily"]


def test_restore_refuses_unknown_and_unreadable_backups():
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    (BACKUP_DIR / "20990101T000000.000Z-daily.zip").write_text("not a zip")
    assert client.post("/api/backups/missing.zip/restore").status_code == 404
    assert client.post("/api/backups/rodeo.db/restore").status_code == 404
    assert client.post("/api/backups/20990101T000000.000Z-daily.zip/restore").status_code == 422


def test_keeps_the_newest_ten(monkeypatch):
    assert backups.KEEP == 10
    monkeypatch.setattr(backups, "KEEP", 3)
    made = [create_backup("daily").name for _ in range(5)]
    assert [b["name"] for b in list_backups()] == made[:1:-1]


def test_daily_backup_only_once_a_day_and_only_when_something_changed():
    later = lambda days: datetime.now(UTC) + timedelta(days=days)  # noqa: E731
    assert ensure_daily() is not None
    assert ensure_daily() is None
    assert ensure_daily(later(2)) is None  # nothing changed
    log_attempt("two-sum")
    assert ensure_daily(later(2)) is not None
    write_audio("a.webm", b"sound")
    assert ensure_daily(later(4)) is not None


def test_a_backup_from_before_fingerprints_counts_as_changed():
    path = create_backup("daily")
    with zipfile.ZipFile(path) as zf:
        manifest, db = zf.read("manifest.json"), zf.read("rodeo.db")
    old = json.loads(manifest)
    del old["fingerprint"]
    with zipfile.ZipFile(path, "w") as zf:
        zf.writestr("manifest.json", json.dumps(old))
        zf.writestr("rodeo.db", db)
    assert ensure_daily(datetime.now(UTC) + timedelta(days=2)) is not None


def test_a_restore_always_saves_what_it_replaces():
    name = create_backup("daily").name
    assert restore(name)["kind"] == "before-restore"  # though nothing changed


def test_restoring_the_oldest_backup_keeps_it(monkeypatch):
    monkeypatch.setattr(backups, "KEEP", 2)
    oldest = create_backup("daily").name
    create_backup("daily")
    restore(oldest)
    assert oldest in [b["name"] for b in list_backups()]


def test_delete_backup_endpoint():
    name = create_backup("daily").name
    assert client.delete(f"/api/backups/{name}").status_code == 200
    assert list_backups() == []
    assert client.delete(f"/api/backups/{name}").status_code == 404
    assert client.delete("/api/backups/rodeo.db").status_code == 404


def test_reset_wipes_problems_audio_and_backups_and_leaves_a_working_app():
    log_attempt("two-sum")
    write_audio("a.webm", b"sound")
    create_backup("daily")
    assert client.post("/api/backups/reset").status_code == 200
    assert titles() == [] and list_backups() == []
    assert not AUDIO_DIR.exists() or not any(AUDIO_DIR.rglob("*.webm"))
    assert client.get("/api/categories").json()  # migrated and seeded again
    log_attempt("two-sum")
    with Session() as session:
        assert session.scalar(select(Attempt.id)) == 1
