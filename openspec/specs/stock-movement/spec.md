# stock-movement Specification

## Purpose

Permettre les achats et ventes depuis une modale de mouvement de stock alimentée par les informations de l'item et de son inventaire.

## Requirements

### Requirement: Entrées du mouvement de stock

Le parcours SHALL recevoir l'action achat ou vente. Un achat SHALL utiliser un identifiant d'item. Une vente SHALL utiliser soit un identifiant d'item empilable, soit le lot d'un outil non empilable sélectionné, jamais les deux.

#### Scenario: Achat

- **WHEN** la modale d'achat est ouverte avec un identifiant d'item
- **THEN** elle charge l'item et son stock avant de permettre la transaction

#### Scenario: Vente empilable

- **WHEN** la modale de vente est ouverte avec un identifiant d'item empilable
- **THEN** elle utilise le stock agrégé de cet item sans demander de choix de lot

#### Scenario: Vente d'un outil

- **WHEN** un lot d'outil est sélectionné pour la vente
- **THEN** la modale charge l'item associé et utilise ce lot, notamment son TT restant

#### Scenario: Entrée de vente ambiguë

- **WHEN** une vente reçoit simultanément un identifiant d'item et un lot
- **THEN** le parcours refuse cette entrée

### Requirement: Stock de l'item

À l'achat comme à la vente, l'item chargé SHALL exposer le total possédé et le total réservé pour l'utilisateur courant ; le disponible SHALL être calculé par différence. Pour un non-empilable ces quantités représentent des exemplaires. Les lots actifs entièrement réservés SHALL être inclus dans le total et le réservé.

#### Scenario: Stock partiellement réservé

- **WHEN** un item possède 10 unités actives dont 3 réservées
- **THEN** la modale dispose de 10 unités possédées, 3 réservées et 7 disponibles

#### Scenario: Aucun stock

- **WHEN** l'utilisateur ne possède aucun lot actif pour l'item
- **THEN** le total et le réservé valent zéro

### Requirement: Vente et disponibilité

Une vente SHALL être limitée au stock disponible et le serveur SHALL vérifier la disponibilité effective lors de la création. Une vente d'outil SHALL porter sur le lot sélectionné et disponible de l'utilisateur.

#### Scenario: Stock devenu insuffisant

- **WHEN** le stock disponible diminue avant la validation d'une vente et ne couvre plus la quantité demandée
- **THEN** la vente est refusée sans réservation ni mutation partielle

### Requirement: Modes et sécurité

Le serveur SHALL refuser le mode Stock existant pour une vente et SHALL conserver les modes sous forme d'enum existant. Les modes Donné et Cadeau SHALL être présentés comme une seule option, sans rendre illisibles les transactions historiques.

#### Scenario: Stock existant à la vente

- **WHEN** une demande de vente fournit le mode Stock existant
- **THEN** le serveur refuse la création sans modifier le stock

#### Scenario: Don ou cadeau

- **WHEN** l'utilisateur choisit un mode de transaction
- **THEN** une seule option représente Donné et Cadeau

### Requirement: Calcul et cycle de vie préservés

Les frais, les montants, les réservations, le traitement FIFO des empilables et les états de vente SHALL conserver leurs règles existantes. Après réussite, les vues de stock concernées SHALL être actualisées.

#### Scenario: Calcul automatique des frais de vente

- **WHEN** les frais automatiques sont actifs et que les montants changent
- **THEN** les frais suivent la même formule et les mêmes arrondis qu'avant la refonte

#### Scenario: Achat réussi

- **WHEN** un achat réussit
- **THEN** le stock actualisé est reflété dans les vues concernées sans rechargement manuel

### Requirement: Actualisation des stocks après transaction

Après chaque achat ou vente réussi, le client SHALL invalider les stocks de l'item et les listes de stocks globales concernées lorsqu'elles existent. Il SHALL actualiser également les lots et transactions concernés.

#### Scenario: Vente réussie

- **WHEN** une vente réussit
- **THEN** les stocks individuels et listes globales concernés sont invalidés et leurs vues reflètent la réservation créée

#### Scenario: Transaction refusée

- **WHEN** un achat ou une vente échoue
- **THEN** aucune actualisation de succès n'est déclenchée et la modale conserve les informations saisies

### Requirement: Présentation de la modale

La modale SHALL afficher l'image, le nom, le TT et le stock disponible, égal au total possédé moins le réservé, sans répéter le nom sous le titre Acheter ou Vendre. Elle SHALL omettre la mention indiquant que le mode de vente et les frais sont indicatifs.

#### Scenario: Ouverture d'une vente

- **WHEN** la modale de vente est affichée
- **THEN** le nom figure dans le bloc de l'item, sans sous-titre redondant ni mention indicative

#### Scenario: Affichage du stock

- **WHEN** l'item possède 10 unités dont 3 réservées
- **THEN** la zone d'information affiche un stock disponible de 7 unités

### Requirement: Récapitulatif des pourcentages

Le bloc récapitulatif SHALL afficher uniquement les pourcentages brut et net. Il SHALL omettre l'action, le nom, la quantité, le TT, les frais, le total TTC et le markup ; les champs de saisie restent disponibles.

#### Scenario: Récapitulatif d'une transaction

- **WHEN** la modale affiche le récapitulatif d'achat ou de vente
- **THEN** seuls les pourcentages brut et net y sont affichés et évoluent selon les valeurs saisies
