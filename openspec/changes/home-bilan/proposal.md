# Proposal

## Why

La page d'accueil doit permettre de consulter séparément la valeur TT du stock de matériaux et les bénéfices cumulés de l'utilisateur.

## What Changes

- Ajouter une section Stock présentant la valeur TT par catégorie de matériaux, calculée à partir des quantités détenues et du TT unitaire du catalogue.
- Ajouter une section Bénéfices avec une seule colonne TTC et les lignes Trade, Mining, Running, Returned, Raffinage et Total.
- Calculer les montants à partir des données existantes de l'utilisateur et reprendre le bénéfice TTC de la page des sessions mining.
- Confier l'agrégation de ce résumé à `ValuationService`, en réutilisant les services propriétaires du stock, des transactions, du mining et du raffinage.

## Capabilities

### New Capabilities

- `home-bilan`: Consultation du stock par catégorie et des bénéfices cumulés sur l'accueil.

### Modified Capabilities

Aucune.

## Impact

Page d'accueil, services de stock, transactions, mining et raffinage, contrat API, traductions et tests. Aucune migration de données n'est nécessaire.
