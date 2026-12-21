# Proposal

## Why

Après la clôture d'une session, l'application ouvre `/mining/list`, une adresse qui n'existe pas. L'utilisateur arrive sur une page vide au lieu de la liste des sessions. Annuler la création d'une session a le même défaut.

## What Changes

- La clôture d'une session ouvre la liste des sessions, à jour.
- L'annulation de la création ouvre aussi cette liste.
- L'arrivée sur Mining, qui ouvre déjà la liste, est couverte par un test.

## Capabilities

### New Capabilities

- `mining-navigation` : page affichée à l'entrée de Mining et à la sortie d'une session.

### Modified Capabilities

Aucune.

## Impact

- **Front** : `CloseSessionModal`, `MiningSessionCreateModal` et leurs tests.
- **API** : aucun changement.
