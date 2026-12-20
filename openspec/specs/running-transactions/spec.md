# running-transactions Specification

## Purpose

Permettre de consulter et gérer les transactions en cours depuis les sections de l'application sans interrompre la navigation.

## Requirements

### Requirement: Ouverture depuis les barres latérales

Chaque barre latérale existante des sections mining et item SHALL afficher en bas un bouton traduit ouvrant la modale des transactions en cours sans modifier l'URL ni quitter la page.

#### Scenario: Ouverture depuis chaque section

- **WHEN** l'utilisateur active le bouton depuis une barre latérale mining ou item
- **THEN** la modale des transactions en cours s'ouvre au-dessus de la page actuelle et l'URL reste inchangée

#### Scenario: Fermeture de la modale

- **WHEN** l'utilisateur ferme la modale
- **THEN** il retrouve la page et l'URL sur lesquelles il se trouvait

### Requirement: Ouverture depuis l'accueil

La page d'accueil SHALL afficher un bouton traduit ouvrant la même modale des transactions en cours sans modifier l'URL ni quitter l'accueil.

#### Scenario: Ouverture et fermeture depuis l'accueil

- **WHEN** l'utilisateur active le bouton sur l'accueil
- **THEN** la modale s'ouvre au-dessus de l'accueil sans changement d'URL
- **AND** sa fermeture laisse l'utilisateur sur l'accueil

### Requirement: Consultation des transactions

La modale SHALL afficher la liste des transactions en cours avec image, nom, quantité, date, montants TT, frais et TTC ainsi que statut, et SHALL communiquer les états de chargement, d'erreur et de liste vide.

#### Scenario: Transactions chargées

- **WHEN** des transactions sont chargées
- **THEN** leurs détails sont présentés dans la modale

#### Scenario: Chargement, erreur ou liste vide

- **WHEN** les données sont en cours de chargement, indisponibles ou vides
- **THEN** la modale affiche un état explicite correspondant

### Requirement: Totaux des ventes en cours

La modale SHALL afficher en pied de liste la somme exacte des montants TT et TTC des ventes en cours, alignée sous chaque colonne sans libellé, avec le total TTC en gras.

#### Scenario: Plusieurs ventes en cours

- **WHEN** les ventes en cours sont chargées
- **THEN** les totaux TT et TTC correspondent respectivement à la somme de leurs montants

#### Scenario: Aucune vente en cours

- **WHEN** la liste chargée est vide
- **THEN** les totaux TT et TTC affichés sont nuls

#### Scenario: Liste indisponible

- **WHEN** la liste est en cours de chargement ou en erreur
- **THEN** aucun total n'est affiché

### Requirement: Modification du statut

L'utilisateur SHALL pouvoir modifier le statut d'une transaction en cours depuis la modale. Après une modification réussie, la liste et les données de stock concernées SHALL être actualisées.

#### Scenario: Modification réussie

- **WHEN** l'utilisateur choisit un nouveau statut accepté
- **THEN** la transaction est mise à jour et les données de transactions et de stocks concernées sont rafraîchies

#### Scenario: Modification refusée ou en cours

- **WHEN** une modification échoue
- **THEN** la transaction reste affichée avec son statut et une erreur est communiquée
- **WHEN** une modification est en cours
- **THEN** les sélecteurs de statut sont désactivés jusqu'à sa résolution

### Requirement: Suppression de la page dédiée

La gestion des transactions en cours SHALL ne plus dépendre d'une page ou d'une route dédiée.

#### Scenario: Navigation des items

- **WHEN** l'utilisateur consulte la navigation des items
- **THEN** elle ne contient plus de lien vers `/items/running-transactions`

#### Scenario: Ancienne URL

- **WHEN** l'utilisateur accède à `/items/running-transactions`
- **THEN** aucune page de transactions en cours n'est ouverte par cette URL
