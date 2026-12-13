"""Persist whether a mining session selected enhancers for recovery checks."""

import sqlalchemy as sa
from alembic import op

revision = "023_track_enhancer_selection"
down_revision = "022_disable_session_immutability"
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Store enhancer selection state so empty sessions need no Redis recovery."""

    op.add_column(
        "session_mining",
        sa.Column(
            "enhancers_selected",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
    )


def downgrade() -> None:
    """Remove the persisted enhancer selection state."""

    op.drop_column("session_mining", "enhancers_selected")
