from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect

from app.db import engine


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
    }
    # raises if models have drifted from the migrations
    command.check(Config(Path(__file__).parents[1] / "alembic.ini"))
