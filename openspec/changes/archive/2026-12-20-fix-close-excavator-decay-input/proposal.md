# Proposal

## Why

Dans la fenêtre de clôture, le decay d'un excavator se saisit dans la colonne « Quantité », alors qu'un excavator n'a pas de quantité.

## What Changes

- Le decay d'un excavator se saisit directement dans la colonne « Valeur TT » ; sa colonne quantité reste vide, sans intitulé.
- Les enhancers et les gains sont inchangés.

## Capabilities

### New Capabilities

Aucune.

### Modified Capabilities

- `mining-session-closing`: Saisie du decay d'excavator sans quantité.

## Impact

`apps/client/src/pages/miningPage/closeSession` et ses tests. L'API est inchangée.
