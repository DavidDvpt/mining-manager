# Proposal

## Why

`GET /planets` échoue en erreur 500 : les colonnes `created_at` et `updated_at` sont des `timestamptz` en base, alors que les réponses les déclarent en `date`. Pydantic refuse tout horodatage dont l'heure n'est pas nulle. Les zones et les claims ont le même défaut.

## What Changes

- Les réponses planète, zone et claim tronquent l'horodatage à sa date avant validation.
- Le contrat OpenAPI reste `date` : aucune migration ni régénération du client.

## Capabilities

### New Capabilities

- `api-date-serialization`: Sérialisation en date des horodatages exposés par l'API.

### Modified Capabilities

Aucune.

## Impact

`apps/api/src/api/schemas` et ses tests.
