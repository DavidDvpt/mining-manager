# Tasks

## 1. Lecture et sélection du CSV

- [x] 1.1 Adapter `csv_reader.py` au format commun de `transactions.csv`, filtrer sur `type` avant validation, lire `lot_id` pour les BUY et préserver `status` pour les SELL; corriger la quantité nulle en ligne 3357 à `1` et vérifier la séparation (180 BUY, 3 268 SELL).
- [x] 1.2 Remplacer l’argument positionnel par les options mutuellement exclusives requises `--buy` et `--sell`; vérifier dans `--help` qu’une option est obligatoire et que les deux ne peuvent pas être combinées.

## 2. Injection de l’identifiant du lot

- [x] 2.1 Transmettre `lot_id` du `BuyRow` au lot créé par le dépôt, sans changer le comportement des autres appels; vérifier que l’ID fourni apparaît dans l’objet Lot créé.
- [x] 2.2 Rejeter en préparation les achats non empilables de quantité supérieure à un, car le CSV fournit un seul `lot_id` alors que le service crée un lot par unité; vérifier que le rejet survient avant toute écriture.
- [x] 2.3 Garder le traitement SELL existant en FIFO et appliquer son statut source (`SOLDED` ou `RETURNED`); vérifier que le filtre BUY ne valide ni n’importe les ventes et inversement.

## 3. Conservation des timestamps

- [x] 3.1 Parser les dates CSV en datetimes avec fuseau sans les tronquer; vérifier la lecture de valeurs ISO terminées par `Z` et de valeurs avec décalage `+02`.
- [x] 3.2 Aligner le modèle `Session`, les annotations de service/dépôt et le schéma de réponse sur `DateTime(timezone=True)`/`datetime`; vérifier que les deux colonnes conservent leurs timestamps.
- [x] 3.3 Remplacer les dates seules utilisées par les créations de session hors import par des datetimes UTC; vérifier que tous les assignements à `Session.started_at` et `Session.ended_at` sont compatibles.

## 4. Vérification finale

- [x] 4.1 Compiler les modules Python modifiés, vérifier la syntaxe CLI requise et valider le changement avec `openspec validate`; aucune écriture PostgreSQL ni suite de tests n’a été exécutée.
