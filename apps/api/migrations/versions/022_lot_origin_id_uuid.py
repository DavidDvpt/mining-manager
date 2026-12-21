"""convert lot.origin_id to uuid when a restored database stores it as text"""

import sqlalchemy as sa
from alembic import op

revision = "022_lot_origin_id_uuid"
down_revision = "021_drop_profile_tracker_fields"
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Align lot.origin_id with the uuid type expected by the models.

    A restored database may have stored this column as character varying, which
    breaks the join with session_line.id. The conversion only runs when the
    column is not already uuid, so databases built from the migrations are left
    untouched.
    """
    bind = op.get_bind()
    current_type = bind.execute(
        sa.text(
            """
            SELECT data_type
            FROM information_schema.columns
            WHERE table_schema = current_schema()
              AND table_name = 'lot'
              AND column_name = 'origin_id'
            """
        )
    ).scalar()

    if current_type is not None and current_type != "uuid":
        op.execute(
            "ALTER TABLE lot ALTER COLUMN origin_id TYPE uuid USING origin_id::uuid"
        )


def downgrade() -> None:
    """Keep uuid: the models and the rest of the schema expect this type."""
    pass
