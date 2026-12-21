"""Remove the database triggers that block session updates after creation.

Session, mining parameters, session lines and line decay can be updated again
whatever the session state. The control of these updates will move to the API.
Consistency triggers (item/lot, refinage, deletion of a line that created a lot)
are kept. The downgrade recreates the removed triggers as in 015 and 016.
"""

from alembic import op

revision = "023_remove_session_update_locks"
down_revision = "022_lot_origin_id_uuid"
branch_labels = None
depends_on = None

# (table, trigger, function) removed by this migration.
LOCKS = (
    ("session", "enforce_session_immutability_trigger", "enforce_session_immutability"),
    (
        "session_mining",
        "enforce_session_mining_immutability_trigger",
        "enforce_session_mining_immutability",
    ),
    ("session_line", "enforce_session_line_update_trigger", "enforce_session_line_update"),
    (
        "session_line_decay",
        "enforce_session_line_decay_update_trigger",
        "enforce_session_line_decay_update",
    ),
)


def upgrade() -> None:
    """Drop the update-blocking triggers and their functions."""
    for table, trigger, function in LOCKS:
        op.execute(f"DROP TRIGGER IF EXISTS {trigger} ON {table}")
        op.execute(f"DROP FUNCTION IF EXISTS {function}()")


def downgrade() -> None:
    """Recreate the triggers exactly as 015_create_session and 016_create_session_mining."""
    op.execute(
        """
        CREATE FUNCTION enforce_session_immutability()
        RETURNS trigger
        LANGUAGE plpgsql
        AS $$
        BEGIN
            IF NEW.id IS DISTINCT FROM OLD.id
                OR NEW.user_id IS DISTINCT FROM OLD.user_id
                OR NEW.started_at IS DISTINCT FROM OLD.started_at
                OR (
                    OLD.ended_at IS NOT NULL
                    AND NEW.ended_at IS DISTINCT FROM OLD.ended_at
                )
            THEN
                RAISE EXCEPTION
                    'Session data is immutable; ended_at can only be set once';
            END IF;
            RETURN NEW;
        END;
        $$;
        """
    )
    op.execute(
        """
        CREATE TRIGGER enforce_session_immutability_trigger
        BEFORE UPDATE ON session
        FOR EACH ROW EXECUTE FUNCTION enforce_session_immutability();
        """
    )
    op.execute(
        """
        CREATE FUNCTION enforce_session_line_update()
        RETURNS trigger
        LANGUAGE plpgsql
        AS $$
        BEGIN
            IF NEW.id IS DISTINCT FROM OLD.id
                OR NEW.session_id IS DISTINCT FROM OLD.session_id
                OR NEW.item_id IS DISTINCT FROM OLD.item_id
                OR NEW.type IS DISTINCT FROM OLD.type
                OR NEW.lot_id IS DISTINCT FROM OLD.lot_id
            THEN
                RAISE EXCEPTION 'Session line identity and type are immutable';
            END IF;
        
            IF NEW.quantity IS NOT DISTINCT FROM OLD.quantity THEN
                RETURN NEW;
            END IF;
        
            IF NOT EXISTS (
                SELECT 1
                FROM session
                WHERE session.id = NEW.session_id
                    AND session.ended_at IS NULL
            )
            THEN
                RAISE EXCEPTION 'Only an open session can change line quantity';
            END IF;
        
            IF current_setting('app.session_line_update_mode', true)
                = 'produced_qty'
            THEN
                IF NEW.type <> 'PRODUCED'
                    OR NEW.lot_id IS NOT NULL
                    OR NEW.item_id IS NULL
                    OR NEW.quantity IS NULL
                    OR NEW.quantity < 0
                THEN
                    RAISE EXCEPTION
                        'Only produced line quantity can be changed here';
                END IF;
                RETURN NEW;
            END IF;
        
            IF current_setting('app.session_line_update_mode', true)
                IS DISTINCT FROM 'enhancer_qty'
                OR NEW.type <> 'CONSUMED'
                OR NEW.item_id IS NOT NULL
                OR NEW.lot_id IS NULL
                OR NEW.quantity IS NULL
                OR NEW.quantity < 0
                OR NOT EXISTS (
                    SELECT 1
                    FROM session
                    JOIN session_mining ON session_mining.session_id = session.id
                    JOIN lot ON lot.id = NEW.lot_id AND lot.user_id = session.user_id
                    JOIN session_line origin_line ON origin_line.id = lot.origin_id
                    JOIN enhancer ON enhancer.item_id = origin_line.item_id
                    WHERE session.id = NEW.session_id
                        AND lot.reserved >= NEW.quantity
                )
            THEN
                RAISE EXCEPTION 'Only a reserved mining enhancer quantity can be changed here';
            END IF;
        
            RETURN NEW;
        END;
        $$;
        """
    )
    op.execute(
        """
        CREATE TRIGGER enforce_session_line_update_trigger
        BEFORE UPDATE ON session_line
        FOR EACH ROW EXECUTE FUNCTION enforce_session_line_update();
        """
    )
    op.execute(
        """
        CREATE FUNCTION enforce_session_line_decay_update()
        RETURNS trigger
        LANGUAGE plpgsql
        AS $$
        BEGIN
            IF NEW.session_line_id IS DISTINCT FROM OLD.session_line_id THEN
                RAISE EXCEPTION 'Session line decay identity is immutable';
            END IF;
        
            IF current_setting('app.session_line_update_mode', true) IS DISTINCT FROM 'close'
                OR NOT EXISTS (
                    SELECT 1
                    FROM session_line
                    JOIN session ON session.id = session_line.session_id
                    LEFT JOIN item direct_item
                        ON direct_item.id = session_line.item_id
                    LEFT JOIN lot
                        ON lot.id = session_line.lot_id
                    LEFT JOIN session_line origin_line
                        ON origin_line.id = lot.origin_id
                    LEFT JOIN item origin_item
                        ON origin_item.id = origin_line.item_id
                    LEFT JOIN finder
                        ON finder.item_id = coalesce(
                            direct_item.id, origin_item.id
                        )
                    LEFT JOIN excavator
                        ON excavator.item_id = coalesce(
                            direct_item.id, origin_item.id
                        )
                    LEFT JOIN finder_amplifier
                        ON finder_amplifier.item_id = coalesce(
                            direct_item.id, origin_item.id
                        )
                    WHERE session_line.id = NEW.session_line_id
                        AND session.ended_at IS NULL
                        AND (
                            finder.item_id IS NOT NULL
                            OR excavator.item_id IS NOT NULL
                            OR finder_amplifier.item_id IS NOT NULL
                        )
                )
            THEN
                RAISE EXCEPTION 'Only closing may update excavator decay';
            END IF;
        
            RETURN NEW;
        END;
        $$;
        """
    )
    op.execute(
        """
        CREATE TRIGGER enforce_session_line_decay_update_trigger
        BEFORE UPDATE ON session_line_decay
        FOR EACH ROW EXECUTE FUNCTION enforce_session_line_decay_update();
        """
    )
    op.execute(
        """
        CREATE FUNCTION enforce_session_mining_immutability()
        RETURNS trigger
        LANGUAGE plpgsql
        AS $$
        BEGIN
            RAISE EXCEPTION 'Mining session data is immutable';
        END;
        $$;
        """
    )
    op.execute(
        """
        CREATE TRIGGER enforce_session_mining_immutability_trigger
        BEFORE UPDATE ON session_mining
        FOR EACH ROW EXECUTE FUNCTION enforce_session_mining_immutability();
        """
    )
