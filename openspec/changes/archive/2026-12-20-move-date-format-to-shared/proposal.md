# Proposal

## Why

Le formatage localisé des dates peut être utilisé dans l'ensemble du client.

## What Changes

- Déplacer la fonction de formatage dans `shared/utils/date.ts`, l'exposer via l'index partagé et supprimer le fichier spécifique à la modale.

## Capabilities

### New Capabilities

Aucune.

### Modified Capabilities

Aucune.

## Impact

- Utilitaires partagés du client et colonnes des transactions en cours.
