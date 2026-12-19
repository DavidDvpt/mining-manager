# Design

## Context

La révision `018_create_planet` crée `session_zone.planete_id` et sa clé étrangère vers `planet.id`. Le modèle `SessionZone`, le dépôt et le schéma `ZoneResponse` exposent encore ce nom interne, tandis que le contrat HTTP sérialise déjà la propriété en `planetId`.

## Goals / Non-Goals

**Goals:**

- Aligner le nom de la colonne et les références Python sur `planet_id`.
- Préserver la clé étrangère vers `planet.id` dans la définition de schéma corrigée.
- Garder la réponse API `planetId` inchangée.

**Non-Goals:**

- Changer le schéma JSON ou les routes API.
- Créer une nouvelle révision Alembic.
- Renommer automatiquement la colonne dans les bases où la révision 018 a déjà été appliquée.

## Decisions

- Corriger la révision initiale `018_create_planet` en renommant la colonne et la colonne référencée par la contrainte de `session_zone` en `planet_id`. Ne pas ajouter de migration ultérieure, conformément au choix de traiter cette correction avant la prochaine migration manuelle des tables.
- Renommer l’attribut ORM en `planet_id` et mettre à jour le dépôt et les fixtures. Dans `ZoneResponse`, valider directement depuis `planet_id` tout en gardant `serialization_alias="planetId"`.
- Accepter que les bases qui ont déjà appliqué la révision 018 gardent `planete_id` jusqu’à un renommage manuel de la colonne et de sa contrainte.

## Risks / Trade-offs

- [Une base qui a déjà appliqué 018 garde l’ancien nom] → Renommer manuellement la colonne en même temps que la migration des tables prévue par l’utilisateur.
- [Les migrations historiques modifiées divergent des bases déjà initialisées] → Limiter la correction à la migration 018, comme demandé, et ne prétendre pas qu’elle met à niveau une base existante.

## Migration Plan

1. Utiliser la définition corrigée de `018_create_planet` lors de la création d’une base neuve.
2. Pour une base où 018 est déjà appliquée, renommer manuellement `session_zone.planete_id` en `planet_id` et ajuster sa clé étrangère avant d’utiliser le code mis à jour.
