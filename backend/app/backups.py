"""Whole-app backups: one zip each, with a consistent database copy, the audio and a manifest.

Daily backups run in the background, when something changed. A restore saves the current state
first, so it can be undone.
"""

import hashlib
import json
import logging
import re
import shutil
import sqlite3
import tempfile
import threading
import time
import zipfile
from datetime import UTC, datetime, timedelta
from pathlib import Path

from app import audio, transcription
from app.config import DATA_DIR, DB_PATH
from app.db import Session, engine, migrate
from app.models import Base
from app.seed import seed_categories

BACKUP_DIR = DATA_DIR / "backups"
# names the backup while a restore is swapping it in, so a killed one can be finished
PENDING = DATA_DIR / "restore.pending"
KEEP = 10
DAILY = timedelta(days=1)
CHECK_EVERY_SEC = 3600
NAME = re.compile(r"(?P<stamp>\d{8}T\d{6}\.\d{3}Z)-(?P<kind>daily|before-restore)\.zip")

log = logging.getLogger(__name__)
# one backup or restore at a time
_lock = threading.Lock()


class BackupNotFound(Exception):
    pass


class BackupUnreadable(Exception):
    pass


def _copy_db(source: Path, target: Path) -> None:
    """SQLite's online backup: a consistent copy even while the app is reading and writing."""
    src, dst = sqlite3.connect(source), sqlite3.connect(target)
    try:
        src.backup(dst)
    finally:
        src.close()
        dst.close()


def _fingerprint(conn: sqlite3.Connection) -> str:
    """The rows and the audio files' names and sizes, not SQLite's page layout, which changes
    with writes that change nothing."""
    digest = hashlib.sha256()
    for line in conn.iterdump():
        digest.update(line.encode())
    if audio.AUDIO_DIR.exists():
        for file in sorted(audio.AUDIO_DIR.rglob("*")):
            if file.is_file():
                name = file.relative_to(audio.AUDIO_DIR)
                digest.update(f"{name}:{file.stat().st_size}".encode())
    return digest.hexdigest()


def _manifest(conn: sqlite3.Connection, kind: str, created_at: datetime, fingerprint: str) -> dict:
    count = lambda sql: conn.execute(sql).fetchone()[0]  # noqa: E731
    return {
        "kind": kind,
        "created_at": created_at.isoformat(),
        "attempts": count("SELECT count(*) FROM attempts WHERE status = 'logged'"),
        "recordings": count("SELECT count(*) FROM recordings"),
        "schema": count("SELECT version_num FROM alembic_version"),
        "fingerprint": fingerprint,
    }


def _create(kind: str, unless: str | None = None, keep: Path | None = None) -> Path | None:
    """Makes a backup, or none when its fingerprint is `unless` (nothing changed).
    `keep` is never pruned: the backup a restore is reading."""
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    now = datetime.now(UTC)
    path = BACKUP_DIR / f"{now:%Y%m%dT%H%M%S}.{now.microsecond // 1000:03d}Z-{kind}.zip"
    while path.exists():  # two in the same millisecond
        now += timedelta(milliseconds=1)
        path = BACKUP_DIR / f"{now:%Y%m%dT%H%M%S}.{now.microsecond // 1000:03d}Z-{kind}.zip"
    partial = path.with_suffix(".partial")
    with tempfile.TemporaryDirectory() as tmp:
        db = Path(tmp) / "rodeo.db"
        _copy_db(DB_PATH, db)
        conn = sqlite3.connect(db)
        try:
            fingerprint = _fingerprint(conn)
            if fingerprint == unless:
                return None
            manifest = _manifest(conn, kind, now, fingerprint)
        finally:
            conn.close()
        with zipfile.ZipFile(partial, "w") as zf:
            zf.writestr("manifest.json", json.dumps(manifest))
            zf.write(db, "rodeo.db", compress_type=zipfile.ZIP_DEFLATED)
            # audio is already compressed; store it as is
            if audio.AUDIO_DIR.exists():
                for file in sorted(audio.AUDIO_DIR.rglob("*")):
                    if file.is_file():
                        zf.write(file, f"audio/{file.relative_to(audio.AUDIO_DIR)}")
    # renamed only when complete, so a half-written backup never shows up
    partial.rename(path)
    for old in sorted(p for p in BACKUP_DIR.glob("*.zip") if p != keep)[:-KEEP]:
        old.unlink()
    return path


def create_backup(kind: str, unless: str | None = None) -> Path | None:
    with _lock:
        return _create(kind, unless)


def _read(path: Path) -> dict:
    with zipfile.ZipFile(path) as zf:
        manifest = json.loads(zf.read("manifest.json"))
    return {**manifest, "name": path.name, "size_bytes": path.stat().st_size}


def list_backups() -> list[dict]:
    """Newest first; files that aren't readable backups are skipped."""
    found = []
    for path in sorted(BACKUP_DIR.glob("*.zip"), reverse=True):
        if not NAME.fullmatch(path.name):
            continue
        try:
            found.append(_read(path))
        except (zipfile.BadZipFile, KeyError, ValueError):
            log.warning("Skipping unreadable backup %s", path.name)
    return found


def delete_backup(name: str) -> None:
    """Delete a single backup zip."""
    with _lock:  # never under a restore that is reading it
        if not NAME.fullmatch(name) or not (BACKUP_DIR / name).is_file():
            raise BackupNotFound(name)
        (BACKUP_DIR / name).unlink()


def reset_all() -> None:
    """Wipe everything: database tables, audio files, and backups."""
    with _lock, transcription.JOB_LOCK:
        # dropped, not unlinked: a request mid-flight would keep writing to a deleted file
        Base.metadata.drop_all(engine)
        with engine.begin() as conn:
            conn.exec_driver_sql("DROP TABLE IF EXISTS alembic_version")
        shutil.rmtree(audio.AUDIO_DIR, ignore_errors=True)
        shutil.rmtree(BACKUP_DIR, ignore_errors=True)
        migrate()
        with Session() as session:
            seed_categories(session)
        with engine.connect() as conn:
            conn.exec_driver_sql("VACUUM")  # dropped rows stay in the file until then


def restore(name: str) -> dict:
    """Swap in a backup's database and audio, after saving the current state as a backup."""
    if not NAME.fullmatch(name) or not (BACKUP_DIR / name).is_file():
        raise BackupNotFound(name)
    source = BACKUP_DIR / name
    # a transcription mid-way would write into the restored database; let it finish first
    with _lock, transcription.JOB_LOCK, tempfile.TemporaryDirectory() as tmp:
        try:
            with zipfile.ZipFile(source) as zf:
                zf.extract("rodeo.db", tmp)
                staged = DATA_DIR / "audio.restoring"
                shutil.rmtree(staged, ignore_errors=True)
                for member in zf.namelist():
                    if member.startswith("audio/") and not member.endswith("/"):
                        zf.extract(member, staged)
        except (zipfile.BadZipFile, KeyError, FileNotFoundError) as error:
            raise BackupUnreadable(name) from error
        saved = _read(_create("before-restore", keep=source))

        PENDING.write_text(name)
        engine.dispose()
        _copy_db(Path(tmp) / "rodeo.db", DB_PATH)
        engine.dispose()
        previous = DATA_DIR / "audio.previous"
        shutil.rmtree(previous, ignore_errors=True)
        if audio.AUDIO_DIR.exists():
            audio.AUDIO_DIR.rename(previous)
        if (staged / "audio").exists():
            (staged / "audio").rename(audio.AUDIO_DIR)
        else:
            audio.AUDIO_DIR.mkdir(parents=True)
        shutil.rmtree(staged, ignore_errors=True)
        shutil.rmtree(previous, ignore_errors=True)

        # an older backup may predate migrations or categories
        migrate()
        with Session() as session:
            seed_categories(session)
        transcription.requeue_interrupted()
        PENDING.unlink()
    transcription.notify()
    return saved


def resume_restore() -> None:
    """Redo a restore the last run died in the middle of: it may have left the new database
    beside the old audio."""
    if not PENDING.exists():
        return
    try:
        restore(PENDING.read_text())
    except BackupNotFound:
        log.error("The backup an interrupted restore was reading is gone")
        PENDING.unlink()
    except Exception:  # the app must still start; the next start tries again
        log.exception("Couldn't finish the interrupted restore")


def ensure_daily(now: datetime | None = None) -> Path | None:
    """Back up if the newest backup of any kind is a day old, or there is none, and something
    changed since it. One made before fingerprints has none, so it counts as changed."""
    now = now or datetime.now(UTC)
    newest = next(iter(list_backups()), None)
    if newest and now - datetime.fromisoformat(newest["created_at"]) < DAILY:
        return None
    return create_backup("daily", unless=newest and newest.get("fingerprint"))


def _run() -> None:
    while True:
        try:
            ensure_daily()
        except Exception:  # a failed backup must not stop later ones
            log.exception("Daily backup failed")
        time.sleep(CHECK_EVERY_SEC)


def start_scheduler() -> None:
    threading.Thread(target=_run, name="backups", daemon=True).start()
