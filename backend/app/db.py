from pathlib import Path
from typing import Annotated

from alembic.config import Config
from fastapi import Depends
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session as OrmSession
from sqlalchemy.orm import sessionmaker

from alembic import command
from app.config import DATA_DIR, DB_PATH

DATA_DIR.mkdir(parents=True, exist_ok=True)
engine = create_engine(f"sqlite:///{DB_PATH}")
Session = sessionmaker(engine)


@event.listens_for(engine, "connect")
def _enable_foreign_keys(dbapi_conn, _):
    dbapi_conn.execute("PRAGMA foreign_keys = ON")


def get_session():
    with Session() as session:
        yield session


DbSession = Annotated[OrmSession, Depends(get_session)]


def migrate():
    command.upgrade(Config(Path(__file__).parents[1] / "alembic.ini"), "head")
