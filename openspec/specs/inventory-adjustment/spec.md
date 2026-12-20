# inventory-adjustment Specification

## Purpose

Corriger le stock des objets empilables possédés en conservant un historique fiable des écarts.

## Requirements

### Requirement: Sélection du stock à corriger

Le système SHALL permettre de rechercher les objets empilables possédés en quantité positive depuis le menu profil et afficher leur stock total et réservé avant correction.

#### Scenario: Sélection d'un objet

- **WHEN** l'utilisateur sélectionne un objet empilable en stock
- **THEN** le stock total et la quantité réservée sont affichés.

### Requirement: Correction du stock

Le système SHALL enregistrer l'écart de stock comme achat ou vente finalisée de détail ADJUSTMENT, au TT catalogue et sans frais, en consommant les lots disponibles dans l'ordre FIFO pour une diminution.

#### Scenario: Stock augmenté

- **WHEN** le nouveau stock dépasse le stock actuel
- **THEN** un achat ADJUSTMENT crée la différence avec TTC égal au TT.

#### Scenario: Stock diminué

- **WHEN** le nouveau stock est inférieur au stock actuel et au moins égal aux réservations
- **THEN** une vente ADJUSTMENT finalisée consomme la différence en FIFO sans plus-value.

#### Scenario: Réservations protégées

- **WHEN** le nouveau stock est inférieur à la quantité réservée
- **THEN** la correction est refusée sans modifier le stock.

### Requirement: Actualisation de l'inventaire

Le système SHALL actualiser les données de stock après une correction et conserver la modification des instances d'outils.

#### Scenario: Correction réussie

- **WHEN** la correction est enregistrée
- **THEN** les listes et détails de stock affichent les valeurs actualisées.
