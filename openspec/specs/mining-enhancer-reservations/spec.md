# mining-enhancer-reservations Specification

## Purpose

Cette capability définit comment une session de minage sélectionne, réserve et consomme les enhancers possédés par l’utilisateur, en conservant leur affectation aux lots jusque dans les lignes de session.

## Requirements

### Requirement: Proposer les enhancers disponibles à la création d’une session

Le système SHALL présenter les enhancers compatibles avec les outils sélectionnés et leur quantité totale disponible, calculée à partir des lots actifs non réservés. Pour chaque enhancer sélectionné, le système SHALL créer une ligne de session de quantité zéro associée au premier lot disponible selon FIFO.

#### Scenario: Afficher les enhancers compatibles

- **WHEN** l’utilisateur crée une session avec un finder ou un excavator
- **THEN** le système présente les types d’enhancers compatibles et la quantité disponible de chacun

#### Scenario: Initialiser un enhancer sélectionné

- **WHEN** l’utilisateur sélectionne un type d’enhancer disponible
- **THEN** le système crée une ligne de session de quantité zéro liée au premier lot disponible de cet item selon FIFO

### Requirement: Réserver les enhancers au fil de la session

Le système SHALL enregistrer chaque quantité d’enhancer dans une ligne liée à son lot et SHALL augmenter la réservation du lot au même moment, sans diminuer la quantité du lot avant la clôture.

#### Scenario: Incrémenter une quantité sur le lot courant

- **WHEN** l’utilisateur ajoute une unité d’un enhancer dont le lot courant a du stock non réservé
- **THEN** le système augmente la quantité de la ligne liée à ce lot et augmente sa réservation d’une unité

#### Scenario: Continuer sur le lot FIFO suivant

- **WHEN** l’utilisateur ajoute une unité alors que le lot courant ne dispose plus de quantité non réservée
- **THEN** le système crée ou utilise une ligne liée au prochain lot disponible selon FIFO et y réserve une unité

#### Scenario: Refuser une quantité indisponible

- **WHEN** l’utilisateur ajoute un enhancer alors qu’aucun lot compatible ne dispose de stock non réservé
- **THEN** le système refuse l’ajustement sans modifier les lignes ni les lots

#### Scenario: Décrémenter une quantité réservée

- **WHEN** l’utilisateur retire une unité d’un enhancer déjà affecté à un lot
- **THEN** le système diminue la quantité de la ligne et libère une unité de réservation sur ce lot sans changer sa quantité

### Requirement: Régler les enhancers à la clôture de la session

Le système SHALL consommer les quantités indiquées par les lignes d’enhancer lors de la clôture et SHALL libérer les réservations correspondantes dans la même opération transactionnelle.

#### Scenario: Clôturer avec des enhancers consommés

- **WHEN** l’utilisateur clôture une session contenant des lignes d’enhancer de quantité positive
- **THEN** le système diminue chaque lot de la quantité de sa ligne, libère la réservation correspondante et clôture la session de manière atomique

#### Scenario: Nettoyer les lignes inutilisées

- **WHEN** l’utilisateur clôture une session contenant des lignes d’enhancer de quantité zéro
- **THEN** le système supprime ces lignes sans créer de consommation ni modifier les lots associés

#### Scenario: Annuler la clôture si le stock réservé est incohérent

- **WHEN** une quantité de ligne ne peut pas être justifiée par la réservation de son lot
- **THEN** le système annule tout le règlement et laisse la session ouverte avec les réservations intactes
