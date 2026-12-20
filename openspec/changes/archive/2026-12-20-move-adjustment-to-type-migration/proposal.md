# Proposal

## Why

La valeur `ADJUSTMENT` du détail de transaction est une valeur initiale de l'enum PostgreSQL, pas une évolution à appliquer après la création du schéma. La déclarer directement dans la migration qui crée cet enum évite une migration corrective dédiée.

## What Changes

- Ajouter `ADJUSTMENT` à l'enum `session_transaction_type_detail` créé dans la migration 015.
- Supprimer la migration 021 qui ajoutait cette valeur et changeait la contrainte de détail.
- Ajuster le downgrade de la migration 015 pour rester cohérent avec la contrainte conservée.

## Capabilities

### New Capabilities

Aucune.

### Modified Capabilities

Aucune. Ce changement concerne uniquement la définition initiale du schéma et l'historique des migrations.

## Impact

Migrations Alembic `015_create_session.py` et `021_transaction_adjustment_detail.py`.
