"""The hosted demo's databases: shared starting data that nobody writes to, and a private copy
per visitor, made on their first change and deleted after an hour without one.

Lives in this one process's memory, so the demo runs a single uvicorn worker.
"""

import logging
import re
import secrets
import shutil
import sqlite3
import threading
import time
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.engine import Engine
from sqlalchemy.exc import OperationalError
from sqlalchemy.pool import NullPool

from app.config import DATA_DIR, DB_PATH
from app.db import Session, make_engine
from app.models import Attempt

COOKIE = "rodeo_demo"
VISITOR_ID = re.compile(r"^[A-Za-z0-9_-]{20,64}$")
VISITORS = DATA_DIR / "visitors"
IDLE_SEC = 3600  # a copy unused this long is deleted
MAX_COPIES = 100
# when full, a new visitor takes over the copy idle longest, if it's been idle this long
TAKEOVER_SEC = 600
MAX_GROWTH = 5 * 1024 * 1024  # bytes a copy may grow by before it stops taking changes
REBUILD_SEC = 24 * 3600  # starting data, so streaks and "due for review" stay current
SWEEP_SEC = 300
BUILT = DATA_DIR / "demo-built"  # app.demo.seed_demo marks the data dir as the demo's

log = logging.getLogger(__name__)
_lock = threading.Lock()
_copies: dict[str, dict] = {}  # visitor id -> {"engine", "path", "size", "used"}
_start: dict = {}  # "engine", "path", "built" of the current starting data
_thread: threading.Thread | None = None


class Busy(Exception):
    pass


def _open(path: Path, read_only: bool = False) -> Engine:
    # NullPool: no connection stays open between requests, so a copy's file can just be deleted
    url = f"sqlite:///file:{path}?mode=ro&uri=true" if read_only else f"sqlite:///{path}"
    return make_engine(url, poolclass=NullPool)


def new_visitor_id() -> str:
    return secrets.token_urlsafe(24)


def engine_for(visitor: str | None) -> Engine:
    """The visitor's copy, or the starting data (read-only) until they've changed something."""
    with _lock:
        copy = _copies.get(visitor) if visitor else None
        if copy:
            copy["used"] = time.monotonic()
            return copy["engine"]
        return _start["engine"]


def ensure_copy(visitor: str) -> None:
    """Give the visitor a copy of the starting data, if they have none. Raises Busy when every
    slot is taken by someone active."""
    with _lock:
        if visitor in _copies:
            _copies[visitor]["used"] = time.monotonic()
            return
        if len(_copies) >= MAX_COPIES:
            idlest = min(_copies, key=lambda v: _copies[v]["used"])
            if time.monotonic() - _copies[idlest]["used"] < TAKEOVER_SEC:
                raise Busy
            _drop(idlest)
        VISITORS.mkdir(parents=True, exist_ok=True)
        path = VISITORS / f"{visitor}.db"
        _backup(_start["path"], path)
        _copies[visitor] = {
            "engine": _open(path),
            "path": path,
            "size": path.stat().st_size,
            "used": time.monotonic(),
        }


def is_full(visitor: str) -> bool:
    """Whether the visitor's copy has grown past MAX_GROWTH."""
    with _lock:
        copy = _copies.get(visitor)
        return bool(copy) and copy["path"].stat().st_size - copy["size"] > MAX_GROWTH


def sweep() -> None:
    """Delete the copies no one has used for IDLE_SEC."""
    with _lock:
        now = time.monotonic()
        for visitor in [v for v, c in _copies.items() if now - c["used"] > IDLE_SEC]:
            _drop(visitor)


def _drop(visitor: str) -> None:
    copy = _copies.pop(visitor)
    copy["engine"].dispose()
    copy["path"].unlink(missing_ok=True)


def _backup(source: Path, target: Path) -> None:
    src, dst = sqlite3.connect(source), sqlite3.connect(target)
    try:
        src.backup(dst)
    finally:
        src.close()
        dst.close()


def rebuild() -> None:
    """Build fresh starting data and swap it in. Copies already handed out keep theirs."""
    from app.demo import seed_demo  # PyAV and NumPy, only in the demo

    seed_demo()
    path = DATA_DIR / f"demo-start-{time.time_ns()}.db"
    _backup(DB_PATH, path)
    with _lock:
        old = _start.get("path")
        _start.update(engine=_open(path, read_only=True), path=path, built=time.monotonic())
    if old:
        old.unlink(missing_ok=True)  # requests reading it hold their own handle


def _refuses_real_data() -> bool:
    """Demo startup rebuilds DB_PATH; never over someone's own attempts."""
    if BUILT.exists() or not DB_PATH.exists():
        return False
    with Session() as session:
        try:
            return session.scalar(select(Attempt.id).limit(1)) is not None
        except OperationalError:  # no tables yet
            return False


def start() -> None:
    """At startup: clear old copies, build the starting data, and keep both tidy from then on."""
    global _thread
    if _refuses_real_data():
        raise SystemExit(
            f"RODEO_DEMO=1 replaces the data in {DATA_DIR}, which has your attempts. "
            "Point RODEO_DATA_DIR at an empty folder."
        )
    with _lock:
        for visitor in list(_copies):
            _drop(visitor)
    shutil.rmtree(VISITORS, ignore_errors=True)
    for stale in DATA_DIR.glob("demo-start-*.db"):
        stale.unlink()
    rebuild()
    if _thread is None:
        _thread = threading.Thread(target=_run, name="demo", daemon=True)
        _thread.start()


def _run() -> None:
    while True:
        time.sleep(SWEEP_SEC)
        try:
            sweep()
            if time.monotonic() - _start["built"] >= REBUILD_SEC:
                rebuild()
        except Exception:  # a failed clean-up or rebuild must not stop later ones
            log.exception("Demo upkeep failed")
