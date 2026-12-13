"""Remove the stored TTC cost from session line decay."""

import sqlalchemy as sa
from alembic import op

revision = "026_remove_refinement_decay_cost"
down_revision = "025_add_refinement_decay_cost"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_column("session_line_decay", "cost_ttc")


def downgrade() -> None:
    op.add_column(
        "session_line_decay", sa.Column("cost_ttc", sa.Numeric(), nullable=True)
    )
