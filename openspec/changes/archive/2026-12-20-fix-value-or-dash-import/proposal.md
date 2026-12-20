# Proposal

## Why

Les cellules `DateCell`, `NumberCell` et `TextCell` du package UI importent `valueOrDash` via un alias propre à l’application cliente, ce qui empêche la résolution du module. Il faut placer l’utilitaire à une frontière accessible aux deux projets.

## What Changes

- Exposer `valueOrDash` depuis le package UI et l’utiliser dans ses cellules ainsi que dans l’application cliente.

## Capabilities

### New Capabilities

Aucune.

### Modified Capabilities

Aucune. La correction est interne et ne modifie pas le comportement fonctionnel attendu.

## Impact

- `packages/ui/src/data-list/cells/`
- `packages/ui/src/utils/string.ts` et l’index public du package UI
- `apps/client/src/shared/utils/index.ts` et les imports client de `toSlug` / `valueOrDash`
- `apps/client/src/pages/itemPage/itemList/itemColumns.tsx`
