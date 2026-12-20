# Tasks

## 1. Regrouper les ventes par transaction

- [x] 1.1 Ajouter `transaction_id` au modèle et au mapping CSV des ventes ; vérifier la syntaxe du script avec `python -m compileall apps/api/local-trade-import/import_trades.py`.
- [x] 1.2 Dédupliquer les ventes par `transaction_id`, conserver une ligne avec les champs répétés vérifiés et ignorer les quantités CSV répétées ; vérifier que le flux prépare une seule vente par ID.
- [x] 1.3 Pour les articles empilables, calculer la quantité depuis `tt / item.economy.tt` et rejeter les valeurs absentes, non positives ou non divisibles en unités entières ; vérifier le contrôle avant écriture.

## 2. Documenter et valider le changement

- [x] 2.1 Mettre à jour le README pour expliquer le calcul de quantité par TT unitaire et l’annulation en cas de champs incohérents ; vérifier que les instructions correspondent au script.
- [x] 2.2 Valider les artefacts avec `openspec validate aggregate-duplicate-trade-rows` et corriger toute erreur de spécification.
