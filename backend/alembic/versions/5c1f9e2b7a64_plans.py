"""plans: an ordered list of problems to do next, starting with the one "Up next"

Revision ID: 5c1f9e2b7a64
Revises: 8d2f6a1c5e47
Create Date: 2026-10-18 12:00:00

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "5c1f9e2b7a64"
down_revision: str | Sequence[str] | None = "8d2f6a1c5e47"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    plans = op.create_table(
        "plans",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_table(
        "plan_items",
        sa.Column("plan_id", sa.Integer(), nullable=False),
        sa.Column("problem_id", sa.Integer(), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(["plan_id"], ["plans.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["problem_id"], ["problems.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("plan_id", "problem_id"),
    )
    op.bulk_insert(plans, [{"id": 1, "name": "Up next"}])


def downgrade() -> None:
    op.drop_table("plan_items")
    op.drop_table("plans")
