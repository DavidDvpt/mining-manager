# Proposal

## Why

L’export répète une transaction de vente sur plusieurs lignes, notamment avec un `lot_id` différent, alors que chaque ligne porte déjà le TT total de la transaction. L’import doit conserver une seule vente par `transaction_id` et calculer la quantité à partir du TT unitaire catalogue au lieu d’additionner les quantités répétées.

## What Changes

- Regrouper les lignes de vente par `transaction_id` et conserver une seule ligne par transaction.
- Pour les articles empilables, calculer la quantité avec le TT de la transaction divisé par le TT unitaire catalogue (`item.economy.tt`).
- Vérifier la cohérence des champs répétés et annuler l’import si le TT unitaire est absent, non positif ou ne permet pas d’obtenir une quantité entière.

## Capabilities

### New Capabilities

- `historical-trade-import`: Importer les transactions historiques depuis un CSV en regroupant les lignes qui partagent le même identifiant de transaction.

### Modified Capabilities

Aucune.

## Impact

- `apps/api/local-trade-import/import_trades.py` et ses modèles de validation CSV.
- Documentation de l’import et validation du comportement de regroupement.
