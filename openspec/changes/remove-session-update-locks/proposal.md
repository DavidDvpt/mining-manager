# Proposal

## Why

Les triggers PostgreSQL qui verrouillent les sessions après création empêchent de corriger des sessions (identité, paramètres de minage, quantités, decay). Ces corrections sont nécessaires maintenant. Le contrôle des modifications sera réimplémenté plus tard dans l'API, où il est plus simple à faire évoluer que des fonctions plpgsql.

## What Changes

- Nouvelle migration Alembic `023_remove_session_update_locks` qui supprime les triggers de blocage des UPDATE et leurs fonctions :
  - `enforce_session_immutability_trigger` sur `session` (fonction `enforce_session_immutability()`)
  - `enforce_session_mining_immutability_trigger` sur `session_mining` (fonction `enforce_session_mining_immutability()`)
  - `enforce_session_line_update_trigger` sur `session_line` (fonction `enforce_session_line_update()`)
  - `enforce_session_line_decay_update_trigger` sur `session_line_decay` (fonction `enforce_session_line_decay_update()`)
- Les triggers de cohérence restent en place : `enforce_session_line_item_lot_trigger`, `enforce_session_line_refinage_trigger` et `prevent_session_line_delete_with_lot_trigger`.
- Le downgrade recrée les quatre triggers et fonctions à l'identique des migrations `015` et `016`.
- **BREAKING** : la base ne refuse plus les UPDATE sur ces tables. Tant que le contrôle côté API n'existe pas, toute écriture directe (DBeaver, scripts) est acceptée.
- La spec `session-immutability` est réalignée : elle décrit encore d'anciennes migrations de maintenance qui ne sont plus dans le repo.

Hors périmètre : la réimplémentation du blocage côté API.

## Capabilities

### New Capabilities

Aucune.

### Modified Capabilities

- `session-immutability` : la base ne protège plus les UPDATE de session, de paramètres de minage, de lignes et de decay. Elle garde la cohérence item/lot, le refinage et le blocage de suppression des lignes à l'origine d'un lot.

## Impact

- `apps/api/migrations/versions/023_remove_session_update_locks.py` (nouveau).
- `apps/api/tests/integration/test_database.py` : l'attente sur les triggers actifs change.
- `apps/api/tests/integration/test_mining_session_lines_bdd.py` : les assertions qui attendent les exceptions des triggers supprimés sont retirées.
- `apps/api/src/api/db/repositories/session_line_repository.py` : les `SET LOCAL app.session_line_update_mode` deviennent sans effet. Ils sont conservés pour l'instant, car ils sont inoffensifs.
- Aucun changement d'endpoint ni de schéma exposé, donc pas de régénération Orval.
- Prod : appliquer la migration avec `alembic upgrade head` via le rôle owner.
