# Design

## Context

Les quatre triggers de blocage sont créés dans `015_create_session.py` (`session`, `session_line`, `session_line_decay`) et `016_create_session_mining.py` (`session_mining`). La dernière révision est `022_lot_origin_id_uuid`. Le repository `session_line_repository.py` pose `SET LOCAL app.session_line_update_mode` (`produced_qty`, `enhancer_qty`, `close`), qui n'est lu que par ces triggers.

## Goals / Non-Goals

**Goals:**

- Supprimer les quatre triggers et leurs fonctions avec une seule migration réversible.
- Garder les migrations `015` et `016` inchangées, car elles sont déjà appliquées en prod.

**Non-Goals:**

- Réimplémenter le contrôle côté API.
- Nettoyer les `SET LOCAL app.session_line_update_mode` du repository. Ils deviennent sans effet mais restent inoffensifs, et pourront servir au futur contrôle côté API ou être retirés à ce moment-là.

## Decisions

- **Nouvelle révision `023_remove_session_update_locks`** plutôt que modifier `015`/`016` : la prod est déjà migrée, et modifier une révision appliquée n'aurait aucun effet sur elle.
- **`DROP TRIGGER IF EXISTS` puis `DROP FUNCTION IF EXISTS`** : la migration reste idempotente si une base restaurée a déjà perdu un trigger, ce qui est arrivé avec d'anciennes migrations de maintenance.
- **Downgrade = copie conforme du SQL de `015`/`016`** (`CREATE FUNCTION` + `CREATE TRIGGER` pour les quatre). Recopier le SQL plutôt que l'importer depuis les anciennes révisions, pour que la migration reste autonome si ces fichiers changent.
- **Suppression plutôt que `ALTER TABLE ... DISABLE TRIGGER`** : un trigger désactivé reste invisible dans le code et peut être réactivé par erreur. La suppression explicite rend l'état de la base lisible dans les migrations.

## Risks / Trade-offs

- [Plus aucune garde en base sur les UPDATE de session tant que le contrôle API n'existe pas] → Accepté par l'utilisateur. Le contrôle API est prévu dans un change ultérieur.
- [Downgrade sur une base contenant des données devenues incohérentes] → Les triggers recréés ne vérifient que les futurs UPDATE, ils ne rejouent pas sur l'existant. Le downgrade passe donc toujours.
- [Tests d'intégration qui attendent les exceptions des triggers] → Les mettre à jour dans ce change.

## Migration Plan

1. En local : `uv run alembic upgrade head`, puis vérifier dans `pg_trigger` que les quatre triggers ont disparu et que les trois triggers de cohérence sont toujours là.
2. Tester `alembic downgrade -1` puis `upgrade head`.
3. En prod : `alembic upgrade head` avec le rôle owner (les triggers appartiennent à leur table, donc seul l'owner peut les supprimer).
4. Rollback : `alembic downgrade 022_lot_origin_id_uuid`.
