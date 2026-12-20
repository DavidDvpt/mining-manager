# Design

## Context

Les totaux des ventes en cours doivent rester cohérents pendant le transfert de la liste de la page vers la modale globale.

## Goals / Non-Goals

**Goals:** Préserver la précision des montants et leur alignement dans la liste partagée.

**Non-Goals:** Modifier les contrats API ou le calcul des montants unitaires.

## Decisions

- Additionner les chaînes décimales avec le helper existant `addDecimal` afin de préserver la précision des montants.
- Intégrer les totaux dans le pied du composant `DataList` pour reprendre la définition des colonnes et leur alignement. La liste vide conserve ses totaux nuls.
- Le changement `global-running-transactions-modal` transfère ce calcul et les tests associés dans la modale globale.

## Risks / Trade-offs

- [Perte de précision ou de l'alignement] → Vérifier les sommes décimales, les valeurs nulles et les cellules de pied de liste dans les tests de la modale.
