from sqlalchemy import text


async def test_migrated_postgres_database_is_available(test_db_session):
    current_database = await test_db_session.scalar(text("SELECT current_database()"))
    finder_count = await test_db_session.scalar(
        text("SELECT count(*) FROM finder")
    )

    assert current_database == "entropia_test"
    assert finder_count > 0


async def test_session_immutability_triggers_are_enabled(test_db_session):
    expected = {
        ("session", "enforce_session_immutability_trigger"),
        ("session_mining", "enforce_session_mining_immutability_trigger"),
        ("session_line", "enforce_session_line_update_trigger"),
        ("session_line_decay", "enforce_session_line_decay_update_trigger"),
        ("session_line", "prevent_session_line_delete_with_lot_trigger"),
    }
    active = await test_db_session.execute(text("""
        SELECT tgrelid::regclass::text, tgname
        FROM pg_trigger
        WHERE NOT tgisinternal AND tgenabled IN ('O', 'A')
    """))
    assert expected <= set(active.all())
