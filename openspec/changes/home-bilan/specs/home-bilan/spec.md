# Spec Delta

## Purpose

Donner à l'utilisateur une vue synthétique de la valeur TT de ses matériaux et des bénéfices TTC de ses activités depuis la page d'accueil.

## ADDED Requirements

### Requirement: Sections de l'accueil

L'accueil SHALL afficher deux sections distinctes : Stock avec une colonne TT, et Bénéfices avec une colonne TTC. La section Stock SHALL afficher le total TT de toutes les catégories dans le pied de table. Les montants sont exprimés en PED et calculés pour l'utilisateur authentifié sur l'ensemble de son historique et de son stock courant. Chaque montant TT et TTC affiché SHALL être arrondi et présenté avec exactement deux chiffres après la virgule ; les calculs SHALL conserver leur précision jusqu'à l'affichage.

#### Scenario: Consultation du bilan

- **WHEN** l'utilisateur authentifié ouvre l'accueil
- **THEN** la section Stock affiche les catégories de matériaux et la section Bénéfices affiche Trade, Mining, Running, Returned, Raffinage et Total.

#### Scenario: Aucun historique ni stock

- **WHEN** l'utilisateur ne possède aucune ressource et n'a aucune activité
- **THEN** les montants de chaque catégorie et de chaque ligne de bénéfices sont nuls.

### Requirement: Valorisation du stock par catégorie

La section Stock SHALL afficher une ligne par catégorie de matériaux (`material_type`) dont la valeur est non nulle, avec son libellé, la quantité totale détenue et le montant TT égal à la somme du TT unitaire du catalogue multiplié par la quantité détenue de chaque ressource de la catégorie. Les quantités sont celles des lots actifs, réservations incluses. Les catégories dont la valeur calculée est zéro SHALL être masquées. Le pied de table SHALL afficher la somme des quantités et des montants TT.

#### Scenario: Plusieurs ressources dans une catégorie

- **GIVEN** une catégorie contenant 10 unités d'une ressource à 0,20 PED TT et 5 unités d'une autre à 0,50 PED TT
- **WHEN** le bilan est consulté
- **THEN** la valeur de cette catégorie est de 4,50 PED TT.

#### Scenario: Catégorie sans stock

- **GIVEN** une catégorie de matériaux dont les quantités détenues totalisent zéro TT
- **WHEN** la section Stock est affichée
- **THEN** cette catégorie n'est pas affichée.

#### Scenario: Stock réservé et lots inactifs

- **GIVEN** un matériau à 1 PED TT dont un lot actif contient 10 unités incluant 4 réservées et un lot inactif contient 5 unités
- **WHEN** le bilan est consulté
- **THEN** la contribution de ce matériau est de 10 PED TT.

### Requirement: Bénéfice Trade

La ligne Trade SHALL valoir la somme, pour chaque lot de type `TRANSACTION` de l'utilisateur, de `lot.final_valuation - (quantité de la ligne d'origine × TT unitaire de l'item d'origine) - (TTC - frais - TT de la session d'achat d'origine)`. Le bénéfice accumulé est lu sur les lots, sans agréger les montants des sessions de vente. Les frais non renseignés valent zéro.

#### Scenario: Bénéfice accumulé sur les lots transactionnels

- **GIVEN** un lot `TRANSACTION` dont la valorisation finale est 82 PED, la ligne d'origine indique 10 unités, l'item d'origine vaut 7 PED TT par unité, et la session d'achat a 78 TTC, 70 TT et 1 de frais
- **WHEN** le bilan est calculé
- **THEN** ce lot contribue 5 PED au Trade, soit `82 - (10 × 7) - (78 - 1 - 70)`.

#### Scenario: Lots d'autres origines

- **GIVEN** un lot issu du mining ou du raffinage
- **WHEN** le bilan est calculé
- **THEN** ce lot ne contribue pas à la ligne Trade.

### Requirement: Bénéfice Mining

La ligne Mining SHALL correspondre au total de la colonne Bénéfice TTC de la page des sessions mining, soit `Σ (gain TTC - coût TTC)` avec le même périmètre et les mêmes règles de valorisation.

#### Scenario: Résultats de plusieurs sessions

- **GIVEN** une session à 20 TTC de gain et 12 TTC de coût et une autre à 5 TTC de gain et 8 TTC de coût
- **WHEN** le bilan est calculé
- **THEN** la ligne Mining vaut 5 PED TTC, comme le total de la page des sessions mining.

### Requirement: Marge des ventes en cours

La ligne Running SHALL valoir `Σ (TTC - fee - TT)` pour les transactions SELL au statut RUNNING dont tous les lots consommés sont de type `TRANSACTION`, avec les frais non renseignés traités comme zéro.

#### Scenario: Vente en cours

- **GIVEN** une vente RUNNING à 15 TTC, 10 TT et 1 de frais
- **WHEN** le bilan est calculé
- **THEN** la ligne Running vaut 4 PED TTC.

### Requirement: Frais des ventes retournées

La ligne Returned SHALL valoir `-Σ fee` des transactions SELL au statut RETURNED dont tous les lots consommés sont de type `TRANSACTION`, avec les frais non renseignés traités comme zéro.

#### Scenario: Ventes retournées

- **GIVEN** deux ventes RETURNED avec des frais de 1 et 0,50 PED et une vente CANCELLED avec des frais de 2 PED
- **WHEN** le bilan est calculé
- **THEN** la ligne Returned vaut -1,50 PED TTC.

### Requirement: Valeur du raffinage

La ligne Raffinage SHALL afficher `-Σ decay` des sessions de raffinage de l'utilisateur dans la colonne TTC du bilan.

#### Scenario: Raffinages multiples

- **GIVEN** deux sessions de raffinage avec 0,20 et 0,30 PED de decay et une session mining avec 1 PED de decay
- **WHEN** le bilan est calculé
- **THEN** la ligne Raffinage vaut -0,50 PED TTC.

### Requirement: Total des bénéfices

La ligne Total SHALL additionner les cinq lignes de la section Bénéfices avec leurs signes respectifs, avant arrondi d'affichage.

#### Scenario: Somme des bénéfices et coûts

- **GIVEN** les lignes Trade à 6, Mining à 5, Running à 4, Returned à -1,50 et Raffinage à -0,50 PED
- **WHEN** le bilan est calculé
- **THEN** le total des bénéfices vaut 13 PED TTC.

### Requirement: Disponibilité du bilan

Le système SHALL présenter un état de chargement pendant la récupération des données et signaler une erreur de récupération sans afficher un total trompeur.

#### Scenario: Erreur de récupération

- **WHEN** le chargement du bilan échoue
- **THEN** l'accueil indique l'erreur au lieu d'afficher les montants comme s'ils étaient nuls.
