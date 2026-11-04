"""fold the short note into notes: the form keeps one note area

Revision ID: 8d2f6a1c5e47
Revises: 3b7e1c9d4a20
Create Date: 2026-10-12 17:30:00

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "8d2f6a1c5e47"
down_revision: str | Sequence[str] | None = "3b7e1c9d4a20"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # the short note goes on top, so nothing written in either is lost
    op.execute(
        """UPDATE attempts SET notes_md = CASE
            WHEN notes_md IS NULL OR trim(notes_md) = '' THEN note
            ELSE note || char(10) || char(10) || notes_md
        END
        WHERE note IS NOT NULL AND trim(note) != ''"""
    )
    # plain ALTER, no constraint on the column: SQLite drops it without a rebuild
    op.drop_column("attempts", "note")


def downgrade() -> None:
    op.add_column("attempts", sa.Column("note", sa.Text(), nullable=True))
