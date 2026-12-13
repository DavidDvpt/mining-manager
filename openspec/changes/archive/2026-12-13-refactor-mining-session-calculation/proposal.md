## Why

`calculateMiningSession` rassemble la sélection des outils, les validations, la répartition des coûts et le calcul des enhancers dans une seule fonction difficile à lire.

## What Changes

- Découper le calcul en sous-fonctions nommées selon leur responsabilité, dans le même fichier.
- Garder le contrat et les résultats de `calculateMiningSession` inchangés.

## Capabilities

Aucune capacité produit modifiée.

## Impact

Refactorisation de `miningSessionCalculation.ts` uniquement.
