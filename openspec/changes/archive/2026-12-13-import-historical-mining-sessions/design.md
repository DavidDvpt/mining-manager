# Design

## Context

Le CSV contient 14 sessions, 28 consommations avec decay et 254 productions. Il fournit un UUID de lot par ligne. Le schéma stocke `lot_id` pour les consommations de minage et `item_id` pour les productions.

## Goals / Non-Goals

- Préserver l’historique des sessions et laisser la génération des lots produits à une opération ultérieure.

## Decisions

- Configurer le lecteur CSV partagé avec un modèle typé. Normaliser `OE` en `EO` et représenter une zone vide par `NULL`.
- Regrouper les lignes par UUID de session et vérifier la cohérence des métadonnées répétées. Additionner les productions par UUID d’article en gardant la première ligne.
- Enregistrer chaque session ouverte, ajouter ses lignes et clôturer avec la date source. Exécuter tout le fichier dans une transaction.
- Vérifier que les lots des consommations appartiennent au propriétaire de la session et correspondent aux articles du CSV. Appliquer le contrôle d’environnement de l’import des transactions.

## Risks / Trade-offs

- Un UUID déjà présent ou une référence absente annule la transaction et signale la session concernée.
