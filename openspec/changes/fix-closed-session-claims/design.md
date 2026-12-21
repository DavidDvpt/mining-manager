# Design

## Context

Les lignes de loot refusent déjà toute écriture dans une session clôturée. La création d'un claim n'avait pas ce contrôle.

## Goals / Non-Goals

**Goals :** refuser le claim avant toute écriture, et ne jamais bloquer l'arrêt du suivi.

**Non-Goals :** nettoyer les claims déjà créés dans une session clôturée, changer le type de la colonne `depth` ou la saisie de la profondeur, ou coordonner plusieurs onglets.

## Decisions

- **Refus** : `ClaimService.create` charge la session par `SessionService`, comme `SessionLineService`, et lève la même erreur (409). Le client traite déjà ce code comme un refus définitif.
- **Modification** : une correction reste possible après la clôture, comme la profondeur d'un claim. Seule la création est bloquée.
- **Menu** : l'absence de session ne désactive que le démarrage et la configuration.
- **Profondeur** : arrondie à l'affichage uniquement. La valeur enregistrée n'est pas modifiée.

## Risks / Trade-offs

- Une ancienne profondeur décimale s'affiche arrondie dans la liste, mais reste exacte dans le formulaire.
