# running-sales-totals Specification

## Purpose

Permettre de consulter les montants cumulés des ventes actuellement en cours.

## Requirements

### Requirement: Totaux des ventes en cours

La modale des transactions en cours SHALL afficher en pied de liste la somme des montants TT et la somme des montants TTC des ventes en cours. Les montants SHALL être alignés sous leurs colonnes respectives sans libellé. Le total TTC SHALL être affiché en gras.

#### Scenario: Plusieurs ventes en cours

- **WHEN** la liste des ventes en cours est chargée
- **THEN** les totaux TT et TTC correspondent respectivement à la somme des montants de ces ventes
- **AND** le total TTC est affiché en gras

#### Scenario: Liste vide

- **WHEN** aucune vente n'est en cours
- **THEN** les totaux TT et TTC affichés sont nuls
