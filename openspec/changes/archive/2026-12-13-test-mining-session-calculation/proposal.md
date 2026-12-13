## Why

Le calcul mining a été découpé en sous-fonctions privées, mais les tests existants couvrent plusieurs étapes à la fois et certaines responsabilités extraites n’ont pas de cas dédié.

## What Changes

- Ajouter un test ciblé par sous-fonction de calcul, en observant ses résultats via `calculateMiningSession`.
- Garder les fonctions internes privées et ne pas modifier le contrat public pour les tests.

## Capabilities

Aucune capacité produit modifiée.

## Impact

Tests unitaires de `miningSessionCalculation.ts` uniquement.
