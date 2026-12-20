# Proposal

## Why

Le trigger PostgreSQL empêche le nettoyage ciblé de lignes de session liées à un lot, même lorsque ce nettoyage est nécessaire. Une migration réversible permettra cette opération de maintenance tout en donnant un moyen explicite de rétablir la protection.

## What Changes

- Ajouter une migration Alembic qui retire temporairement le trigger empêchant la suppression des lignes de session ayant un lot d’origine.
- Restaurer la fonction et le trigger lors du downgrade.

## Capabilities

### New Capabilities

### Modified Capabilities

- `session-immutability`: permettre les suppressions de maintenance pendant la migration et définir le rollback comme moyen de rétablir la protection.

## Impact

- `apps/api/migrations/versions`: nouvelle migration PostgreSQL réversible.
- La suppression reste soumise aux contraintes de clés étrangères et aux autres triggers.
