import os
import tempfile
import time

# must run before app.config is imported so tests never touch the real data dir
os.environ["RODEO_DATA_DIR"] = tempfile.mkdtemp(prefix="rodeo-test-")
# stats use the local time zone for days and weeks; pin it so tests agree on every machine
os.environ["TZ"] = "UTC"
time.tzset()

import shutil  # noqa: E402

import pytest  # noqa: E402

from app.audio import AUDIO_DIR  # noqa: E402
from app.backups import BACKUP_DIR  # noqa: E402
from app.db import engine, migrate  # noqa: E402
from app.models import Base  # noqa: E402


@pytest.fixture(autouse=True)
def fresh_db():
    Base.metadata.drop_all(engine)
    with engine.begin() as conn:
        conn.exec_driver_sql("DROP TABLE IF EXISTS alembic_version")
    migrate()
    shutil.rmtree(AUDIO_DIR, ignore_errors=True)
    shutil.rmtree(BACKUP_DIR, ignore_errors=True)
