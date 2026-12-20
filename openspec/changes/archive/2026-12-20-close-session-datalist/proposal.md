# Proposal

## Why

La fenêtre de clôture d'une session mining affiche ses lignes avec une mise en page propre à elle, sans le composant de liste de l'application (`DataList`), et n'indique pas le coût total de la session avant validation.

## What Changes

- Les lignes des sections Coûts et Gains sont rendues par `DataList`, à partir d'une définition de colonnes partagée : image, label, quantité, valeur.
- La quantité est saisissable sur toutes les lignes : decay des excavators, enhancers consommés et quantités produites.
- La clôture accepte les quantités d'enhancers corrigées et ajuste les réservations de stock dans la même transaction.
- Au-dessus des boutons, la fenêtre affiche « Total coût TT » et « Total coût TTC », recalculés à chaque saisie.

## Capabilities

### New Capabilities

- `mining-session-closing`: présentation et totaux de la fenêtre de clôture d'une session mining.

### Modified Capabilities

## Impact

`apps/client` (`pages/miningPage/closeSession/`, i18n, tests) et `apps/api` (payload de clôture, prix unitaire des enhancers de la session courante), avec régénération Orval.
