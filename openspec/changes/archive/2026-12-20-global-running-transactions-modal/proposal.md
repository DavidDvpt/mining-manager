# Proposal

## Why

Les transactions en cours sont accessibles par une page propre aux items, tandis qu'une modale distincte duplique une partie de sa logique. Leur consultation doit être disponible depuis l'accueil et les barres latérales mining et item sans quitter la page courante.

## What Changes

- Remplacer la page et sa route par une modale unique, pilotée par un contexte global et ouverte par un bouton en bas de chaque barre latérale existante.
- Ajouter un bouton d'ouverture directement sur la page d'accueil, à un emplacement provisoire qui pourra évoluer.
- Déplacer la fonctionnalité dans le module indépendant `modules/runningTransactions` et mutualiser les traitements et helpers pertinents.
- Préserver les détails, les totaux et la gestion des statuts actuellement proposés par la page.
- **BREAKING** : supprimer l'URL dédiée `/items/running-transactions` et son entrée de navigation.

## Capabilities

### New Capabilities

- `running-transactions`: consultation et mise à jour des transactions en cours depuis une modale globale.

### Modified Capabilities

Aucune spec principale existante ne couvre cette fonctionnalité.

## Impact

Client React : module, contexte global, barres latérales, routeur, traductions et tests associés. Les contrats API et le backend restent inchangés. Le changement non archivé `running-transactions-sales-totals` décrit des exigences de totaux à préserver dans la modale.
