# Proposal

## Why

L'API accepte un claim dans une session mining déjà clôturée, puis refuse de le fermer : il reste ouvert. Cela arrive si la session est clôturée depuis un autre onglet. Par ailleurs, un suivi encore actif après la clôture ne peut plus être arrêté depuis le menu, et la liste affiche la profondeur d'un claim avec une décimale alors que c'est un entier.

## What Changes

- L'API refuse la création d'un claim dans une session clôturée. L'application affiche l'erreur de création existante.
- « Arrêter le suivi » reste disponible tant que le suivi tourne, même sans session ouverte.
- La liste des claims affiche la profondeur sans décimale. La profondeur des finders ne change pas.

## Capabilities

### New Capabilities

Aucune.

### Modified Capabilities

- `mining-claim-editing` : session clôturée et affichage de la profondeur.
- `chat-tracker` : arrêt du suivi sans session ouverte.

## Impact

- **API** : `ClaimService.create`. Aucun changement de route, de schéma ni de base, donc pas de régénération du client.
- **Front** : `chatTrackerMenu.ts` et `claimColumnDefinition.tsx`.
