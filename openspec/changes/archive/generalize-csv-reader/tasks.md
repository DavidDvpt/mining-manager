# Tasks

## 1. Lecteur CSV générique

- [x] 1.1 Généraliser `csv_reader.py` pour recevoir modèle, mapping, filtre optionnel et parseurs de champs; vérifier que le lecteur ne contient plus de règles BUY/SELL.

## 2. Configuration de l’import trades

- [x] 2.1 Déplacer modèles, mappings et normalisation BUY/SELL dans `import_trades.py`, puis passer cette configuration au lecteur générique; vérifier que chaque option CLI utilise le modèle, mapping et filtre correspondants.
