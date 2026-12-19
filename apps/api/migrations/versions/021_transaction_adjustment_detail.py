"""Allow adjustment details on purchases and sales."""

from alembic import op

revision = "021_adjustment_detail"
down_revision = "020_create_refinage_recipe"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TYPE session_transaction_type_detail ADD VALUE IF NOT EXISTS 'ADJUSTMENT'")
    op.drop_constraint("ck_session_transaction_type_detail_buy_only", "session_transaction", type_="check")
    op.create_check_constraint(
        "ck_session_transaction_type_detail_transaction_only",
        "session_transaction",
        "type <> 'CONSUMED' OR type_detail IS NULL",
    )


def downgrade() -> None:
    op.execute("""
        DO $$ BEGIN
            IF EXISTS (
                SELECT 1 FROM session_transaction
                WHERE (type <> 'BUY' AND type_detail IS NOT NULL)
                   OR type_detail::text = 'ADJUSTMENT'
            ) THEN
                RAISE EXCEPTION 'Cannot downgrade while transaction details require the new schema';
            END IF;
        END $$
    """)
    op.drop_constraint("ck_session_transaction_type_detail_transaction_only", "session_transaction", type_="check")
    op.create_check_constraint(
        "ck_session_transaction_type_detail_buy_only",
        "session_transaction",
        "type = 'BUY' OR type_detail IS NULL",
    )
