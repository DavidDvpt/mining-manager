# Proposal

## Why

Les migrations définissent encore certains identifiants sous forme de texte et plusieurs dates sans heure. Cela rend les schémas incohérents avec les clés UUID déjà utilisées et empêche de conserver le moment exact des événements.

## What Changes

- **BREAKING** Harmoniser dans les migrations chaque clé d’entité et clé étrangère d’identifiant pour utiliser UUID, y compris les identifiants actuellement déclarés en texte.
- Remplacer les colonnes de date seule par des horodatages qui conservent la date et l’heure, sans dépendance à la locale.
- Corriger les migrations existantes elles-mêmes, une par une, afin que le schéma obtenu depuis une base vide soit cohérent à chaque étape.

## Capabilities

### New Capabilities

Aucune.

### Modified Capabilities

Aucune. Ce changement porte sur la définition du schéma par les migrations, sans changer le comportement fonctionnel documenté.

## Impact

Les fichiers `apps/api/migrations/versions/*.py`, le modèle ORM `Lot` et ses requêtes de dépôt sont concernés. Les colonnes de dates utiliseront des horodatages avec fuseau explicite, cohérents avec les colonnes `DateTime(timezone=True)` existantes; la locale d’affichage reste hors du stockage.
