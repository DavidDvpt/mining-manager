# Proposal

## Why

`transactions.csv` regroupe des achats et des ventes, contient l’identifiant UUID du lot à créer et fournit des timestamps avec fuseau. L’import actuel demande un type de fichier séparé, ignore `lot_id` et tronque les timestamps à la date, ce qui empêche de reprendre correctement ce fichier.

## What Changes

- Rendre obligatoire une option exclusive `--buy` ou `--sell`; filtrer les lignes sur la colonne `type` correspondante avant validation ou écriture.
- Lire les colonnes de `transactions.csv`, dont `lot_id` et `status`; utiliser l’UUID `lot_id` des achats lors de la création du lot.
- Corriger à `1` la quantité nulle de la ligne BUY 3357 du CSV, selon l’instruction de l’utilisateur.
- Conserver les timestamps ISO avec leur fuseau et les stocker dans les colonnes temporelles de session.
- Rejeter une ligne BUY non empilable de quantité supérieure à un, car une seule valeur `lot_id` est fournie alors que le service crée un lot par unité.
- Garder pour les SELL le comportement métier existant de consommation FIFO et appliquer leur statut source.

## Capabilities

### New Capabilities

Aucune.

### Modified Capabilities

Aucune. Le changement adapte un outil local d’import et ses types de persistance, sans modifier les exigences fonctionnelles documentées de l’API.

## Impact

`apps/api/local-trade-import/import_trades.py`, `csv_reader.py`, les méthodes de création d’achats et de lots, le modèle et le schéma de réponse de session, ainsi que les écritures de dates des sessions minières et de raffinage. Les exemples du CSV contiennent des timestamps UTC (`Z`) et avec décalage (`+02`); ils seront parsés en `datetime` avec fuseau sans conversion vers la date seule.
