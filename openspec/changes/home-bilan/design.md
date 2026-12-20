# Design

## Context

`HomePage` affiche actuellement un simple texte. Le catalogue des matériaux expose le TT unitaire (`item.economy.tt`) et la catégorie (`material_type`). `LotRepository` distingue le stock détenu (`qty`) du stock disponible (`qty - reserved`). Les transactions portent leurs montants sur `SessionTransaction`, indépendamment du nombre de lignes ou lots associés. Les achats BUY ont un statut nul et les ventes SELL utilisent les statuts RUNNING, SOLDED, RETURNED et CANCELLED. `SessionMiningService.list_sessions` fournit déjà les coûts et gains TTC utilisés par le tableau de sessions mining. `RefinageRepository` enregistre le decay de chaque opération de raffinage dans `SessionLineDecay.decay_tt`.

## Goals / Non-Goals

**Goals:**

- Calculer les deux sections à partir des domaines existants et présenter des montants exacts en PED.
- Respecter la séparation contrôleur, service, repository et l'isolation des données par utilisateur.

**Non-Goals:**

- Modifier les règles de valorisation existantes des sessions, des lots ou des transactions.
- Introduire une période de filtrage ou valoriser les outils et enhancers dans la section des catégories de matériaux.

## Decisions

### Agrégation côté API

Ajouter un point d'entrée authentifié de lecture `GET /api/v1/valuations/summary` avec un schéma de réponse comprenant une liste de valeurs TT par catégorie (`id`, `name`, `tt`) et les valeurs TTC nommées du bilan (`trade`, `mining`, `running`, `returned`, `refinage`, `total`). `ValuationService` orchestre les services propriétaires du stock, des lots, des transactions, du mining et du raffinage pour produire ce résumé. Le contrôleur transmet l'identifiant de l'utilisateur authentifié et sérialise la réponse. Chaque repository reste utilisé exclusivement par son service propriétaire.

Ce point d'entrée évite de charger côté client les historiques de transactions, de lots et de raffinage uniquement pour réaliser des sommes.

### Stock

`StorageService` réutilise `MaterialService` pour les catégories et TT unitaires et délègue à `LotService` la lecture groupée des quantités totales détenues. Étendre `LotRepository` par une requête groupée par identifiant de matériau sur les lots actifs, pour éviter une requête par ressource. `StorageService` agrège les valeurs par catégorie, y compris les catégories dont le stock vaut zéro. Une valeur TT absente est traitée comme zéro.

Les lots actifs réservés sont inclus dans le stock détenu, même lorsqu'ils sont totalement réservés. La ligne Running représente seulement la marge TTC des ventes en cours, donc elle ne reprend pas le TT du stock réservé.

### Transactions

Ajouter une lecture agrégée dans `SessionTransactionRepository` par propriétaire, type et statut, sur la table `session_transaction` jointe à `session` sans jointure aux lignes de session, afin de compter chaque transaction une seule fois. `SessionTransactionService` calcule :

- Running = somme des `(ttc - fee - tt)` des SELL RUNNING.
- Returned = opposé de la somme des `fee` des SELL RETURNED.

Les frais nuls sont assimilés à zéro. Les transactions CANCELLED et CONSUMED ne contribuent à aucune de ces lignes.

Pour Running et Returned, les transactions SELL ne sont retenues que lorsque tous leurs lots consommés sont des lots `TRANSACTION` appartenant à l'utilisateur. Les ventes issues du mining ou du raffinage, ainsi que les sessions de vente mélangeant des origines, sont exclues de ces deux lignes.

Trade est calculé directement à partir de chaque lot de type `TRANSACTION` : `final_valuation - (quantité de la ligne d'origine × TT unitaire de l'item d'origine) - (TTC - frais - TT de la session d'achat d'origine)`. La valorisation finale conserve le coût TT initial et accumule les gains de vente distribués sur les lots ; les achats encore invendus contribuent donc uniquement la marge d'achat avec son signe opposé. Dans une vente mixte, seuls les gains déjà distribués sur les lots `TRANSACTION` contribuent à Trade.

### Mining

Réutiliser `SessionMiningService.list_sessions` et sommer `gain_ttc - cost_ttc` de toutes les sessions retournées, y compris la session courante lorsqu'elle existe. Ce calcul doit suivre le total de la colonne Bénéfice TTC de `MiningSessionsList` et ne pas introduire de nouvelle méthode de valorisation du mining.

### Raffinage

Faire lire par `RefinageRepository` la somme positive des `SessionLineDecay.decay_tt` liées aux sessions spécialisées `SessionRefinage` appartenant à l'utilisateur. `RefinageService` expose ce coût TTC positif au service de valorisation. Inclure les raffinages du stock et ceux réalisés pendant le mining. Le decay est déjà multiplié par le nombre de clics lors de sa création, il ne faut donc pas le multiplier de nouveau.

`ValuationService` soustrait ce coût du total pour afficher une contribution de raffinage négative dans le bilan TTC. Ce calcul propre au bilan ne modifie pas les règles générales de valorisation TTC des outils.

### Affichage

Utiliser le composant partagé `Section` pour chacune des deux sections de l'accueil, ainsi que `Panel` et `SubSection` si nécessaire pour conserver la structure existante. Réutiliser les composants d'interface partagés basés sur Radix UI lorsque des contrôles sont nécessaires, ainsi que les styles et le formatage monétaire existants. Exposer les deux composants réutilisables depuis le module `valuationSummary`, avec des traductions françaises et anglaises indépendantes de la page. Générer les types et le hook React Query via Orval. Présenter les catégories non nulles avec leur libellé, leur quantité détenue et leur montant TT, puis le total des quantités et des montants dans le pied de table. Présenter les cinq lignes de bénéfices dans l'ordre demandé, puis la ligne Total. Tous les calculs sont effectués en décimal avant arrondi à l'affichage.

## Risks / Trade-offs

- Une jointure à plusieurs lignes de vente peut multiplier le montant d'une transaction → agréger au niveau de la transaction.
- Une somme obtenue à partir de valeurs déjà arrondies peut différer du total attendu → conserver la précision décimale jusqu'à l'affichage.
- Le bénéfice de mining doit rester identique à la page existante → réutiliser son calcul et vérifier l'égalité avec le total de ses sessions dans les tests.

## Migration Plan

Aucune migration de base de données. Ajouter les lectures et le contrat API, régénérer le client, puis intégrer les deux sections d'accueil.
