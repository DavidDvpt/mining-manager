# Proposal

## Why

Trois tests d'intégration API échouent alors que le code testé est correct. Deux comparent `lot.origin_id` à du texte, alors que la colonne est un UUID. Le troisième vérifie un ordre FIFO entre deux lots créés à la même heure : l'ordre dépend alors d'un identifiant aléatoire.

## What Changes

- Les deux premiers tests comparent des UUID.
- Le troisième donne une date de création différente à chaque lot.

## Capabilities

### New Capabilities

Aucune.

### Modified Capabilities

Aucune.

## Impact

- Uniquement `apps/api/tests/integration/`. Aucun changement du code de l'API.
