"""Temporarily disable session immutability triggers for data correction."""

from alembic import op

revision = "022_disable_session_immutability"
down_revision = "021_create_refinage_recipe"
branch_labels = None
depends_on = None


SESSION_IMMUTABILITY_TRIGGERS = (
    ("session", "enforce_session_immutability_trigger"),
    ("session_mining", "enforce_session_mining_immutability_trigger"),
    ("session_line", "enforce_session_line_update_trigger"),
    ("session_line_decay", "enforce_session_line_decay_update_trigger"),
    ("session_line", "prevent_session_line_delete_with_lot_trigger"),
)


def upgrade() -> None:
    """Disable only the triggers that prevent editing existing session data."""

    for table_name, trigger_name in SESSION_IMMUTABILITY_TRIGGERS:
        op.execute(
            f'ALTER TABLE "{table_name}" DISABLE TRIGGER "{trigger_name}"'
        )


def downgrade() -> None:
    """Re-enable session immutability after the temporary data correction."""

    for table_name, trigger_name in SESSION_IMMUTABILITY_TRIGGERS:
        op.execute(
            f'ALTER TABLE "{table_name}" ENABLE TRIGGER "{trigger_name}"'
        )
