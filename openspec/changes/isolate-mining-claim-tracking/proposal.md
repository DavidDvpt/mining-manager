# Proposal

## Why

En production, le tracker lit bien `chat.log`, mais aucun claim ni toast n'apparaît. Le jeu écrit le nom des objets reçus entre crochets (`[Mineral Resource Deed]`), alors que le code attend ce nom sans crochets : le deed n'est pas reconnu et la découverte qui suit est ignorée **sans aucun message**. Les extractions sont écrites de la même façon et ne seraient pas comptées non plus.

Des simulations ont révélé d'autres pertes : découverte ignorée sans session ouverte ou quand le deed ne la précède pas immédiatement, comptage perdu au rechargement, et loot compté double si un claim est fermé deux fois.

## What Changes

- Création d'un module front autonome entre le tracker et le mining. Il reçoit les événements du chat et gère les claims : ouverture, accumulation, fermeture, envoi à l'API et notifications. La page mining ne fait plus que le brancher.
- Le nom des objets reçus est lu sans ses crochets, pour les deeds comme pour les ressources extraites.
- Un claim est ouvert dès la ligne « You have claimed a resource! ». La ligne de deed n'est plus nécessaire : la ressource est identifiée par son nom dans le catalogue.
- Sans session ouverte, un message prévient que les claims ne sont pas enregistrés. Un événement reçu pendant le chargement de la session est traité ensuite au lieu d'être perdu.
- L'accumulation (quantité et TT) reste invisible jusqu'au `depleted`, et survit à un rechargement ou à un changement de page.
- Côté API, un claim n'alimente le loot qu'une seule fois, lors de son passage à épuisé.
- Retrait des `console.log` temporaires et correction du script de simulation, qui utilise une ressource absente du catalogue (`Oil`).

## Capabilities

### New Capabilities

- `mining-claim-tracking` : cycle de vie d'un claim mining à partir des événements du chat, de la découverte jusqu'au loot.

### Modified Capabilities

Aucune. La capacité `chat-tracker`, en cours dans `extract-generic-chat-tracker`, ne change pas : le tracker reste générique.

## Impact

- **Front** : nouveau module `apps/client/src/modules/miningClaims`. `pages/miningPage/claims/` disparaît. `MiningPage`, `ClaimsTab`, `ChatTrackerProvider` (logs) et les traductions `TRACKER.*` sont touchés.
- **Workers** : `received-item.parser.ts`.
- **API** : `ClaimService.update`. Aucun changement d'endpoint, de schéma ni de base, donc pas de régénération du client.
- **Outils** : `scripts/fake-chat-log.mjs`.
