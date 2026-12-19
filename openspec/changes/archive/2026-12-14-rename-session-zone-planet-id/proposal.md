# Proposal

## Why

La colonne `session_zone.planete_id` utilise une faute de frappe alors que le reste du modèle et du contrat API emploie `planet_id`/`planetId`. Cette incohérence complique l’utilisation et la maintenance de la table, notamment lors de l’import des zones.

## What Changes

- Corriger la définition existante de `session_zone` dans `018_create_planet.py` pour créer `planet_id` et sa clé étrangère correspondante.
- Renommer l’attribut du modèle SQLAlchemy et mettre à jour le dépôt, le schéma API et les tests pour utiliser `planet_id`.
- Conserver le contrat API public `planetId`.
- Ne pas créer de nouvelle migration; les bases ayant déjà appliqué la révision 018 devront être renommées manuellement.

## Capabilities

### New Capabilities

Aucune.

### Modified Capabilities

Aucune. Le changement corrige un nom interne de colonne et ne modifie pas le comportement observable; les spécifications sont donc ignorées pour ce changement.

## Impact

- `apps/api/src/api/db/models/session_zone.py`
- `apps/api/src/api/db/repositories/planet_repository.py`
- `apps/api/src/api/schemas/planet_schema.py`
- Tests API associés aux zones.
- `apps/api/migrations/versions/018_create_planet.py`.
