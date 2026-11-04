"""attempt questions: outcome, confidence, tripped and note replace result, help, feel, struggle

Revision ID: 3b7e1c9d4a20
Revises: ec81a4475157
Create Date: 2026-10-12 16:30:00

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "3b7e1c9d4a20"
down_revision: str | Sequence[str] | None = "ec81a4475157"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

COMMON = ["id", "problem_id", "status", "started_at", "ended_at", "duration_sec"]
TAIL = ["code", "language", "notes_md", "score"]


def _enum(name: str, *values: str) -> sa.Enum:
    return sa.Enum(*values, name=name, native_enum=False, create_constraint=True)


def _rebuild(answers: list[sa.Column], select_answers: str) -> None:
    """SQLite's table rebuild: create the new shape, copy rows across, swap it in."""
    op.create_table(
        "attempts_new",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("problem_id", sa.Integer(), nullable=False),
        sa.Column("status", _enum("attemptstatus", "in_progress", "logged"), nullable=False),
        sa.Column("started_at", sa.DateTime(), nullable=False),
        sa.Column("ended_at", sa.DateTime(), nullable=True),
        sa.Column("duration_sec", sa.Integer(), nullable=True),
        *answers,
        sa.Column("code", sa.Text(), nullable=True),
        sa.Column("language", sa.String(), nullable=True),
        sa.Column("notes_md", sa.Text(), nullable=True),
        sa.Column("score", sa.Integer(), nullable=True),
        sa.ForeignKeyConstraint(["problem_id"], ["problems.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    names = ", ".join([*COMMON, *(c.name for c in answers), *TAIL])
    op.execute(
        f"INSERT INTO attempts_new ({names}) "
        f"SELECT {', '.join(COMMON)}, {select_answers}, {', '.join(TAIL)} FROM attempts"
    )
    op.drop_index("ix_attempts_problem_id", table_name="attempts")
    op.drop_table("attempts")
    op.rename_table("attempts_new", "attempts")
    op.create_index("ix_attempts_problem_id", "attempts", ["problem_id"])


def upgrade() -> None:
    _rebuild(
        [
            sa.Column(
                "outcome",
                _enum("outcome", "alone", "hint", "solution", "unfinished"),
                nullable=True,
            ),
            sa.Column(
                "confidence", _enum("confidence", "yes", "probably", "not_yet"), nullable=True
            ),
            sa.Column("tripped", sa.JSON(), nullable=False, server_default="[]"),
            sa.Column("note", sa.Text(), nullable=True),
        ],
        # hint and AI both count as a hint now; anything short of solved is unfinished
        """CASE
            WHEN result IS NULL THEN NULL
            WHEN help = 'solution' THEN 'solution'
            WHEN result = 'solved' AND help = 'none' THEN 'alone'
            WHEN result = 'solved' THEN 'hint'
            ELSE 'unfinished'
        END,
        CASE feel WHEN 'easy' THEN 'yes' WHEN 'ok' THEN 'probably' WHEN 'hard' THEN 'not_yet' END,
        '[]',
        struggle""",
    )


def downgrade() -> None:
    _rebuild(
        [
            sa.Column("result", _enum("result", "solved", "partial", "unsolved"), nullable=True),
            sa.Column("help", _enum("help", "none", "hint", "ai", "solution"), nullable=True),
            sa.Column("feel", _enum("feel", "easy", "ok", "hard"), nullable=True),
            sa.Column("struggle", sa.Text(), nullable=True),
        ],
        """CASE
            WHEN outcome IS NULL THEN NULL
            WHEN outcome = 'unfinished' THEN 'unsolved'
            ELSE 'solved'
        END,
        CASE outcome
            WHEN 'alone' THEN 'none' WHEN 'hint' THEN 'hint' WHEN 'solution' THEN 'solution'
            WHEN 'unfinished' THEN 'none'
        END,
        CASE confidence
            WHEN 'yes' THEN 'easy' WHEN 'probably' THEN 'ok' WHEN 'not_yet' THEN 'hard'
        END,
        note""",
    )
