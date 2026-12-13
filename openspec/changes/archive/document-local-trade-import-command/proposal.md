# Proposal

## Why

Le README de l’import local est vide. Il faut donner la commande prête à lancer dans le conteneur API du stack Docker de développement pour que l’import soit reproductible.

## What Changes

- Documenter l’accès au conteneur API et les commandes d’import BUY et SELL avec le chemin du CSV monté.
- Expliquer les prérequis Docker locaux et la sélection obligatoire de `--buy` ou `--sell`.

## Capabilities

### New Capabilities

Aucune. Cette modification documentaire ne change pas le comportement du système.

### Modified Capabilities

Aucune.

## Impact

- `apps/api/local-trade-import/README.md`
- Commandes Docker Compose locales; aucune modification de l’API ou de ses dépendances.
