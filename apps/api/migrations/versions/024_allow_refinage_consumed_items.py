"""Allow refining consumptions to identify items without a stock lot."""

from alembic import op

revision = "024_refinage_consumed_items"
down_revision = "023_track_enhancer_selection"
branch_labels = None
depends_on = None


def _replace_trigger(allow_refining_items: bool) -> None:
    item_check = (
        "(NEW.item_id IS NOT NULL AND (NEW.lot_id IS NOT NULL OR NOT is_refinage))"
        if allow_refining_items else "NEW.item_id IS NOT NULL"
    )
    op.execute(f"""
        CREATE OR REPLACE FUNCTION enforce_session_line_item_lot()
        RETURNS trigger LANGUAGE plpgsql AS $$
        DECLARE is_refinage boolean;
        BEGIN
            SELECT EXISTS (SELECT 1 FROM session_refinage
                WHERE session_id = NEW.session_id) INTO is_refinage;
            IF NEW.type = 'PRODUCED' THEN
                IF NEW.item_id IS NULL OR NEW.lot_id IS NOT NULL THEN
                    RAISE EXCEPTION 'A produced session line requires item_id';
                END IF;
            ELSIF NEW.type = 'CONSUMED' THEN
                IF {item_check} OR (NEW.lot_id IS NULL AND NOT is_refinage) THEN
                    RAISE EXCEPTION 'A consumed session line requires lot_id outside refinage';
                END IF;
            END IF;
            RETURN NEW;
        END;
        $$;
    """)


def upgrade() -> None:
    _replace_trigger(True)


def downgrade() -> None:
    _replace_trigger(False)
