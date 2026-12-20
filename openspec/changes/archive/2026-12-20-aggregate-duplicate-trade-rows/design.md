# Design

## Context

`read_trade_rows` valide et retourne les lignes CSV une à une. Pour `--sell`, le mapping actuel ignore `transaction_id`, puis `import_rows` prépare et importe chaque ligne dans la même transaction PostgreSQL. Voir proposal.md et la spécification pour le comportement attendu.

## Goals / Non-Goals

**Goals:**

- Regrouper les ventes par identifiant de transaction avant la validation métier et l’écriture.
- Dériver la quantité des ventes empilables à partir du TT total et du TT unitaire catalogue.
- Annuler l’import complet si les lignes d’un groupe ne représentent pas la même transaction ou si le calcul ne donne pas une quantité entière valide.

**Non-Goals:**

- Regrouper ou modifier l’import des achats.
- Dédupliquer les ventes entre plusieurs exécutions distinctes du script.
- Modifier les transactions déjà présentes dans la base.

## Decisions

- Ajouter `transaction_id` au mapping et au modèle des ventes, puis agréger les lignes validées avant l’appel à `import_rows`. L’agrégation en mémoire conserve l’ordre de la première occurrence et la ligne source pour les erreurs.
- Utiliser `transaction_id` comme clé de groupe. Pour chaque groupe, exiger des valeurs identiques pour le propriétaire, l’article, les dates, TT, frais, TTC et le statut. Conserver une seule ligne et ignorer la quantité répétée dans le CSV.
- Pour les ventes empilables, charger `item.economy.tt` avec `ItemService.get_item_with_economy`, puis calculer `quantity = transaction.tt / item.economy.tt`. Rejeter une valeur unitaire absente ou non positive et un quotient non entier ou hors limites. La préparation complète des lignes précède les écritures, donc une erreur annule l’import sans transaction partielle.
- Pour les ventes non empilables, conserver la validation existante qui impose une quantité CSV égale à une unité. Ne pas ajouter de dépendance ni changer la persistance.
- Alternative considérée : additionner les quantités des lignes répétées. Les montants TT sont des totaux de transaction répétés par ligne, donc leur addition surcompterait la vente et pourrait dépasser l’inventaire réel.

## Risks / Trade-offs

- [Un TT de transaction n’est pas un multiple du TT catalogue unitaire] → Annuler l’import et signaler les lignes sources plutôt que d’arrondir la quantité.
- [Des montants ou champs répétés diffèrent] → Traiter toute différence comme une incohérence, sans choisir silencieusement une valeur.

## Migration Plan

Aucune migration de base n’est nécessaire. Le changement s’applique aux prochains imports CSV. Pour corriger des données importées antérieurement, il faudra une intervention distincte sur la base de développement.
