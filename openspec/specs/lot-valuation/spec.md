# lot-valuation Specification

## Purpose

Valoriser l'utilisation des outils et les ventes de lots empilables, avec des statistiques de quantité et de valeur par item issues des lignes de session.

## Requirements

### Requirement: Coût du decay des outils limités

Pour chaque instance dont le nom se termine par `(L)`, le système SHALL calculer le coût TTC du decay en multipliant le decay TT par `TTC d'achat / TT d'achat`. Cette règle s'applique en mining et en raffinage. La valeur d'achat SHALL être affichée en pourcentage.

#### Scenario: Finder limité valorisé à la création de session

- **GIVEN** un finder limité acheté 372 PED avec un TT d'achat de 320 PED
- **WHEN** la création d'une session mining estime un decay de 10 PED sur ce lot
- **THEN** le markup d'achat affiché est de 116,25 % et le coût du decay vaut 11,625 PED TTC avant arrondi

#### Scenario: Deux instances achetées à des prix différents

- **WHEN** une session utilise deux instances limitées du même outil achetées à des pourcentages différents
- **THEN** le système applique le pourcentage propre à chaque instance à son decay, puis additionne les coûts

### Requirement: Disponibilité à TT nul des outils limités

Un outil limité SHALL être non réparable et devenir inutilisable dès que son TT restant atteint zéro.

#### Scenario: Dernière utilisation d'un outil limité

- **WHEN** le decay consomme exactement le TT restant d'un outil limité
- **THEN** son TT restant atteint zéro et il ne peut plus être utilisé dans une session

### Requirement: Valeur et coût des outils illimités

Pour un outil illimité, le système SHALL afficher le TT courant augmenté de la prime d'achat en PED, calculée comme `TTC d'achat - TT d'achat`. Le coût TTC du decay en mining ou en raffinage SHALL être égal au decay TT.

#### Scenario: Utilisation d'un outil acheté avec une prime

- **GIVEN** un outil illimité acheté 200 PED avec un TT d'achat de 40,34 PED
- **WHEN** une session utilise 10 PED de decay sur cet outil
- **THEN** le coût est de 10 PED TTC et la prime affichée reste de 159,66 PED au-dessus du TT courant

### Requirement: Repli au TT sans prix d'achat exploitable

Lorsque les données d'achat sont absentes ou que le TT d'achat est nul, le système SHALL valoriser le decay au TT. Il SHALL prendre le TT du catalogue comme référence de valeur si le TT du lot est absent.

#### Scenario: Lot sans TT renseigné ni prix d'achat

- **WHEN** la valorisation est demandée pour un lot dont le TT est absent et qui n'a pas de prix d'achat exploitable
- **THEN** le TT de référence vient du catalogue et le TTC est égal au TT

### Requirement: Valeur initiale des lots

À la création d'un lot, le système SHALL initialiser `final_valuation` au TT total initial du lot.

#### Scenario: Achat d'un lot avec markup

- **WHEN** un lot de 100 PED de TT est acheté 115 PED
- **THEN** sa `final_valuation` initiale est de 100 PED

### Requirement: Coût des enhancers consommés

Le système SHALL valoriser chaque enhancer consommé selon le rapport TTC / TT de la transaction d'achat du lot FIFO utilisé. En session ouverte, le système SHALL estimer le coût selon les lots disponibles dans l'ordre FIFO.

#### Scenario: Consommation répartie entre plusieurs achats

- **WHEN** la consommation prend une unité de TT unitaire 1 PED achetée à 110 % et deux unités à 150 %
- **THEN** le coût total est de 3 PED TT et 4,10 PED TTC

### Requirement: Valorisation des lots empilables à la vente

Lorsqu'une vente passe de `RUNNING` à `SOLDED` ou est créée directement en `SOLDED`, le système SHALL ajouter une seule fois à chaque lot empilable vendu sa part de la plus-value nette, soit `(TTC vente - frais - TT vente) × quantité vendue du lot / quantité totale vendue`. Les lots empilables issus d'un raffinage suivent la même règle.

#### Scenario: Vente partielle répartie sur deux lots

- **GIVEN** une vente de 10 unités pour 140 PED TTC, 100 PED TT et 10 PED de frais
- **WHEN** la vente est finalisée avec 4 unités d'un lot raffiné et 6 unités d'un autre lot
- **THEN** les valeurs des deux lots augmentent respectivement de 12 PED et 18 PED

#### Scenario: Vente créée directement comme finalisée

- **WHEN** une vente est créée directement en `SOLDED`
- **THEN** la plus-value est attribuée une fois avec la même formule que pour une vente finalisée après sa création

#### Scenario: Vente annulée ou retournée

- **WHEN** une vente passe à `CANCELLED` ou `RETURNED`
- **THEN** la valeur des lots reste identique

### Requirement: Attribution aux lots d'origine après raffinage

Lorsque les lignes de raffinage permettent de retrouver les lots source, le système SHALL continuer à leur attribuer leur part de la plus-value selon le TT consommé à chaque étape. La valorisation du lot raffiné et l'attribution aux sources correspondent à la même vente.

#### Scenario: Vente d'un lot raffiné issu de deux sources

- **WHEN** un lot raffiné vendu rapporte 20 PED de plus-value et que ses deux sources ont contribué à hauteur de 25 % et 75 % du TT consommé
- **THEN** le lot raffiné reçoit 20 PED et les sources sont créditées de 5 et 15 PED respectivement, sans compter la vente deux fois dans les statistiques

### Requirement: Statistiques par item issues des lignes de session

Les statistiques de quantité et de valeur par item SHALL s'appuyer exclusivement sur les lignes de session. Les lots issus du raffinage SHALL rester exclus en tant qu'entrées de statistiques, y compris si leur valorisation a été mise à jour lors d'une vente.

#### Scenario: Raffinage suivi d'une vente

- **WHEN** un raffinage produit des lignes, puis que la matière raffinée est vendue
- **THEN** les statistiques suivent les lignes pertinentes et le lot raffiné ne crée aucune entrée statistique supplémentaire

### Requirement: Application aux événements futurs

Le système SHALL appliquer ces règles aux événements futurs sans recalcul rétroactif des événements finalisés.

#### Scenario: Vente finalisée avant le déploiement

- **WHEN** les nouvelles règles sont déployées
- **THEN** une vente déjà finalisée ne déclenche aucune réécriture de valorisation
