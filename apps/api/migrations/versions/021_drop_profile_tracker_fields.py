"""drop chat tracker consent and avatar name from profile"""

import sqlalchemy as sa
from alembic import op

revision = "021_drop_profile_tracker_fields"
down_revision = "020_create_refinage_recipe"
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Remove tracker preferences now kept in the browser."""
    op.drop_column("profile", "chat_tracker_consent")
    op.drop_column("profile", "avatar_name")


def downgrade() -> None:
    """Restore the nullable tracker columns, without their former values."""
    op.add_column("profile", sa.Column("avatar_name", sa.String(length=100), nullable=True))
    op.add_column("profile", sa.Column("chat_tracker_consent", sa.Boolean(), nullable=True))
