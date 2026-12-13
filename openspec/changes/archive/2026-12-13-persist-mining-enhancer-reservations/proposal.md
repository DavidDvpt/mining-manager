# Proposal

## Why

Les sélections et compteurs d’enhancers d’une session de minage sont actuellement stockés dans Redis, séparément des lots et des lignes de session. Cette séparation rend l’état fragile et impose une procédure de récupération ; les lignes de session et le champ `reserved` des lots permettent de conserver cet état dans la même source transactionnelle que le stock.

## What Changes

- Enregistrer dans les lignes de session les enhancers sélectionnés et leurs quantités au fil de la session, avec une ligne rattachée au lot FIFO concerné.
- Réserver chaque unité consommée dans le lot au moment de l’incrémentation, sans diminuer immédiatement sa quantité.
- À la clôture, supprimer les lignes d’enhancer à quantité nulle, débiter les quantités utilisées des lots correspondants et libérer leurs réservations.
- Supprimer le stockage Redis des enhancers et son mécanisme de récupération une fois la migration des données en cours prise en charge.

## Capabilities

### New Capabilities

- `mining-enhancer-reservations`: sélection, réservation FIFO, suivi et règlement des enhancers consommés par une session de minage.

### Modified Capabilities

- Aucun.

## Impact

- API : création de session de minage, lecture de la session courante, incrémentation/décrémentation des enhancers et clôture.
- Persistance : lignes `session_line` liées à des lots d’enhancers et quantités `lot.qty` / `lot.reserved`.
- Services concernés : `SessionMiningService`, `SessionLineService` et `LotService` ; retrait du dépôt Redis dédié aux brouillons d’enhancers.
- Une migration de données ou une stratégie explicite de compatibilité sera nécessaire pour les sessions ouvertes qui possèdent encore un brouillon Redis au moment du déploiement.
