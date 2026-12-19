# Proposal

## Why

Une correction ponctuelle des dates de clôture est bloquée par le trigger d’immutabilité des sessions.

## What Changes

- Autoriser temporairement la modification de ended_at après clôture.
- Conserver la protection de l’identité et de started_at.
- Prévoir le rétablissement de la règle par downgrade.

## Capabilities

### New Capabilities

Aucune.

### Modified Capabilities

- `session-immutability` : autoriser la correction de la date de clôture.

## Impact

Une migration PostgreSQL remplace la fonction du trigger de session.
