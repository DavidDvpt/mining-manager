# Design

## Context

Le lecteur actuel définit les modèles BUY/SELL, leurs colonnes, leurs champs monétaires et le filtre `type`. Voir `proposal.md` pour le besoin de réutilisation.

## Goals / Non-Goals

**Goals:** Garder le parseur indépendant du domaine et faire porter les décisions de format par l’appelant.

**Non-Goals:** Concevoir un registre d’imports ni modifier le comportement du traitement des transactions.

## Decisions

- `read_csv_rows` reçoit un modèle Pydantic, un mapping champ-vers-colonne, un séparateur, un filtre optionnel et une collection optionnelle de parseurs de champs. Ces paramètres suffisent aux prochains importeurs sans imposer de noms de colonnes ou de champs.
- Les modèles de transaction, les mappings BUY/SELL, le filtre `type` et la normalisation monétaire restent dans `import_trades.py`, qui configure le lecteur.
- Les vérifications génériques (colonnes obligatoires, doublons, nombre de champs, validation modèle et numéros de ligne) restent dans `csv_reader.py`.

## Risks / Trade-offs

- [Un mapping incorrect peut être plus difficile à diagnostiquer] → Valider les champs requis, les clés inconnues, les colonnes dupliquées et la présence de la colonne de filtre avant de lire les lignes.
