from contextvars import ContextVar
from pathlib import Path
from typing import Annotated

from alembic import command
from alembic.config import Config
from fastapi import Depends
from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session as OrmSession
from sqlalchemy.orm import sessionmaker

from app import config
from app.config import DATA_DIR, DB_PATH


def _enable_foreign_keys(dbapi_conn, _):
    dbapi_conn.execute("PRAGMA foreign_keys = ON")


def make_engine(url: str, **kwargs) -> Engine:
    engine = create_engine(url, **kwargs)
    event.listen(engine, "connect", _enable_foreign_keys)
    return engine


DATA_DIR.mkdir(parents=True, exist_ok=True)
engine = make_engine(f"sqlite:///{DB_PATH}")
Session = sessionmaker(engine)

# the demo visitor this request is for, set by main's demo middleware
visitor: ContextVar[str | None] = ContextVar("visitor", default=None)


def get_session():
    if config.DEMO:
        from app import demo_store

        with OrmSession(demo_store.engine_for(visitor.get())) as session:
            yield session
        return
    with Session() as session:
        yield session


DbSession = Annotated[OrmSession, Depends(get_session)]


def migrate():
    command.upgrade(Config(Path(__file__).parents[1] / "alembic.ini"), "head")
