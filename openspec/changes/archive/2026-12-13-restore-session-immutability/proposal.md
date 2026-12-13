## Why

La révision 022 désactive temporairement cinq protections des sessions et de leurs lignes. La supprimer doit rétablir ces protections tout en conservant le suivi des réservations d’enhancers.

## What Changes

- Supprimer la révision 022 et conserver les triggers des révisions 015 et 016 actifs.
- Adapter les exceptions de modification de quantité et de decay aux opérations autorisées sur une session ouverte.
- Documenter le rétablissement des protections sur une base déjà en révision 022.

## Capabilities

### New Capabilities

- `session-immutability` : protège l’identité et les données clôturées tout en autorisant les opérations métier pendant une session ouverte.

### Modified Capabilities

## Impact

Migrations existantes, écriture des quantités d’enhancers et tests d’intégration PostgreSQL.
