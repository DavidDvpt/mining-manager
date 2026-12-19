# Proposal

## Why

Le parcours d'achat et de vente est dispersé entre les routes et des composants partagés, tandis que le stock et les modes de transaction ne sont pas représentés de manière cohérente dans la modale.

## What Changes

- Créer un module client autonome de mouvement de stock dédié aux achats et ventes, responsable du chargement, de la modale, des mutations et du rafraîchissement du stock.
- Fournir à l'achat comme à la vente un item enrichi du stock total et réservé, avec un parcours distinct selon l'identifiant d'item ou le lot d'outil sélectionné.
- Sécuriser les modes côté serveur, interdire notamment le stock existant à la vente et réunir les libellés Donné et Cadeau sans perdre les données historiques.
- Préserver les calculs et les cycles de vie existants, afficher le stock disponible et simplifier le récapitulatif aux pourcentages brut et net.
- Invalider les stocks individuels et globaux concernés après chaque achat ou vente réussi, et prévoir les tests de non-régression associés.
- Garder la modale de choix d'item partagée avec l'édition d'outil. La gestion complète des modes par opération est reportée.

## Capabilities

### New Capabilities

- `stock-movement`: Achat et vente depuis une modale autonome, avec stock agrégé et validation des transactions.

### Modified Capabilities

Aucune.

## Impact

Client, routes du catalogue, API des stocks et transactions, validation serveur, éventuellement migration de contrainte de transaction ; les règles de valorisation et les données historiques restent préservées.
