from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect

from app.db import Session, engine
from app.models import Difficulty, Problem


def test_migrations_create_schema_matching_models():
    assert set(inspect(engine).get_table_names()) >= {
        "categories",
        "tags",
        "category_tags",
        "problems",
        "problem_tags",
        "attempts",
        "recordings",
        "transcript_segments",
        "plans",
        "plan_items",
    }
    # raises if models have drifted from the migrations
    command.check(Config(Path(__file__).parents[1] / "alembic.ini"))


def test_short_notes_fold_into_notes():
    config = Config(Path(__file__).parents[1] / "alembic.ini")
    command.downgrade(config, "3b7e1c9d4a20")
    with Session() as session:
        session.add(Problem(slug="two-sum", title="Two Sum", url="", difficulty=Difficulty.easy))
        session.commit()
    with engine.begin() as conn:
        for note, notes in [("short", "long"), ("short", None), (None, "long")]:
            conn.exec_driver_sql(
                "INSERT INTO attempts (problem_id, status, started_at, note, notes_md)"
                " VALUES (1, 'logged', '2026-10-01 09:00:00', ?, ?)",
                (note, notes),
            )
    command.upgrade(config, "head")
    with engine.connect() as conn:
        rows = conn.exec_driver_sql("SELECT notes_md FROM attempts ORDER BY id").scalars().all()
    assert rows == ["short\n\nlong", "short", "long"]
