# Tasks

## 1. Renommage en base et dans le modèle

- [x] 1.1 Corriger la migration existante `018_create_planet.py` pour définir `session_zone.planet_id` et sa clé étrangère; vérifier qu’aucune nouvelle migration n’est ajoutée.
- [x] 1.2 Renommer le champ dans `SessionZone`, le dépôt et `ZoneResponse`; vérifier que tous les accès Python utilisent `planet_id` et que la réponse conserve `planetId`.

## 2. Couverture et validation

- [x] 2.1 Mettre à jour les fixtures et tests de zones pour `planet_id`; vérifier les tests concernés et rechercher les références restantes à `planete_id` hors migration historique.
