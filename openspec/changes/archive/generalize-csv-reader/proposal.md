# Proposal

## Why

Le lecteur CSV embarque actuellement les mappings, les modèles et les filtres propres aux transactions BUY/SELL. Comme plusieurs autres imports sont prévus, les règles de chaque source doivent résider dans son importateur afin de réutiliser le lecteur.

## What Changes

- Rendre `csv_reader.py` indépendant du domaine des transactions et configurable avec un modèle, un mapping, un filtre optionnel et des parseurs de champs.
- Déplacer les mappings et la configuration BUY/SELL dans `import_trades.py` et lui faire construire l’appel au lecteur générique.
- Préserver les validations, les numéros de ligne, la normalisation des montants et le filtrage actuel.

## Capabilities

### New Capabilities

Aucune.

### Modified Capabilities

Aucune. Le changement réorganise l’implémentation sans modifier le comportement utilisateur.

## Impact

- `apps/api/local-trade-import/csv_reader.py`
- `apps/api/local-trade-import/import_trades.py`
