# Tasks

## 1. Migration

- [x] 1.1 Créer `apps/api/migrations/versions/023_remove_session_update_locks.py` (`down_revision = "022_lot_origin_id_uuid"`). L'upgrade supprime, avec `IF EXISTS`, les triggers `enforce_session_immutability_trigger`, `enforce_session_mining_immutability_trigger`, `enforce_session_line_update_trigger` et `enforce_session_line_decay_update_trigger`, puis leurs fonctions. Le downgrade les recrée à l'identique de `015`/`016`. Vérifier que `uv run alembic heads` renvoie un head unique `023_remove_session_update_locks`.
- [x] 1.2 Vérifier sur la base de dev : `alembic upgrade head`, puis `downgrade -1`, puis `upgrade head` passent. Après upgrade, `pg_trigger` ne contient plus les quatre triggers mais contient toujours `enforce_session_line_item_lot_trigger`, `enforce_session_line_refinage_trigger` et `prevent_session_line_delete_with_lot_trigger`.

## 2. Tests

- [x] 2.1 Mettre à jour `apps/api/tests/integration/test_database.py` : vérifier que les trois triggers de cohérence sont actifs et que les quatre triggers de blocage sont absents. Vérifier que le test passe avec `docker/test/run-integration.sh`.
- [x] 2.2 Dans `apps/api/tests/integration/test_mining_session_lines_bdd.py`, retirer les `pytest.raises` qui attendent `Only a reserved mining enhancer quantity`, `Only an open session can change line quantity` et `Only closing may update excavator decay`. Les remplacer par des assertions qui vérifient que la modification est acceptée, quand c'est pertinent. Vérifier que la suite d'intégration passe.
- [x] 2.3 Vérifier que `npx nx run api:test` passe.

## Workflow follow-up

- Valider avec `openspec validate remove-session-update-locks`, puis archiver le change.
- Appliquer `alembic upgrade head` en prod avec le rôle owner.
