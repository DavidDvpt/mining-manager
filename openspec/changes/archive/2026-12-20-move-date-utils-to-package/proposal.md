# Proposal

## Why

Le formatage des dates est actuellement réparti entre le client et le composant de liste de données. Le déplacer dans `packages/utils` permet aux deux espaces de code d’utiliser la même fonction.

## What Changes

- Déplacer `formatDate` dans `packages/utils/date` et l’exposer par l’API publique du package.
- Remplacer les formatages directs de dates concernés par cet utilitaire, en conservant la gestion des valeurs absentes et invalides dans `DateCell`.
- Supprimer `apps/client/src/shared/utils/date.ts` et son export.
- Déplacer également `toSlug` et `valueOrDash` de `packages/ui/src/utils/string.ts` dans le même package et migrer leurs consommateurs.
- Relier le nouveau package au workspace npm et aux références TypeScript Nx, y compris la configuration racine.

## Capabilities

### New Capabilities

Aucune.

### Modified Capabilities

Aucune. Ce changement est un refactor interne sans modification du comportement observable.

## Impact

- Package `packages/utils`, client et composant `packages/ui/src/data-list/cells/DateCell.tsx`.
