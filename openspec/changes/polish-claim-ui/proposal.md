# Proposal

## Why

Le suivi automatique des claims fonctionne en production. L'affichage et le formulaire doivent suivre : toasts à fond ou bordure blancs, dernier claim parfois en bas de liste, champs absents du formulaire et boutons collés aux champs.

## What Changes

- Toasts : la bordure prend la couleur du fond, et la fermeture d'un claim utilise la couleur de succès.
- Liste : le claim le plus récent est toujours en haut. Un claim ouvert a la couleur de texte normale, un claim épuisé est atténué.
- Formulaire de claim : ajout de la latitude, de la longitude et de l'état épuisé. Quantité et profondeur partagent une ligne, latitude et longitude une autre.
- Boutons du formulaire et de la saisie de profondeur : espacés et alignés comme dans les autres modales.
- Fermer un claim à la main alimente le loot une seule fois et arrête son suivi automatique.

## Capabilities

### New Capabilities

- `mining-claim-editing` : liste des claims d'une session et saisie manuelle.

### Modified Capabilities

Aucune.

## Impact

- **Front** : `global.css`, `ClaimsTab`, `ClaimEditModalForm`, `useClaimMutations`, `claim-persistence`, `useMiningClaimEvents`, traductions.
- **API** : `ClaimService.update` et `ClaimRepository`. Aucun changement de route ni de schéma, donc pas de régénération du client.
