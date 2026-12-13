"""Store the purchase-adjusted decay cost alongside the recorded TT decay."""

import sqlalchemy as sa
from alembic import op

revision = "025_add_refinement_decay_cost"
down_revision = "024_refinage_consumed_items"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("session_line_decay", sa.Column("cost_ttc", sa.Numeric(), nullable=True))


def downgrade() -> None:
    op.drop_column("session_line_decay", "cost_ttc")
