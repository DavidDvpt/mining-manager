# Design

## Context

Le trigger `prevent_session_line_delete_with_lot_trigger`, créé dans la migration `015_create_session`, appelle `prevent_session_line_delete_with_lot()` et refuse la suppression d'une ligne référencée par `lot.origin_id`.

## Goals / Non-Goals

**Goals:**

- Suspendre ce blocage pendant une opération de maintenance, avec retour arrière réversible.
- Ne pas modifier les autres triggers ni les contraintes de clé étrangère.

**Non-Goals:**

- Supprimer les données dans la migration. Les suppressions seront effectuées séparément après son application.
- Modifier le comportement métier permanent de suppression.

## Decisions

- Créer une migration incrémentale après `020_create_refinage_recipe` qui supprime le trigger et sa fonction avec `DROP ... IF EXISTS`.
- Dans le downgrade, recréer la fonction PL/pgSQL et son trigger avec le même corps que dans `015_create_session`.
- La migration ne touche aucune ligne; les clés étrangères et les autres protections restent actives.

## Risks / Trade-offs

- Tant que cette migration est appliquée, les suppressions de lignes peuvent être tentées sans le garde-fou du trigger. Le rollback rétablit le garde-fou après les suppressions voulues.

## Migration Plan

1. Appliquer la migration `021`.
2. Exécuter séparément les suppressions SQL ciblées.
3. Rétablir la protection avec le downgrade de `021` lorsque la base est prête.
