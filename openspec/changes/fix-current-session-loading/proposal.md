# Proposal

## Why

La page de la session mining en cours cache ce qui est consommé et charge des données inutiles : une requête de recette par ressource lootée, et une valorisation de lots toujours vide. Les outils et leur decay sont enregistrés, mais l'API ne renvoie que leur coût total.

## What Changes

- `GET /mining/current` renvoie aussi le détail des lignes consommées (outils et enhancers) : decay ou quantité, coût TT et TTC.
- Le cockpit affiche ce détail. La fenêtre de clôture affiche le decay prévu des finders et amplifiers, en lecture seule.
- `GET /mining/current` renvoie le markup d'achat des outils limited. Son absence fausse aujourd'hui le total TTC de clôture avec un excavator limited.
- `GET /mining/{id}/lines` indique si chaque ressource est raffinable. Les recettes ne sont chargées qu'à l'ouverture du raffinage.
- Le bouton « raffiner » devient actif dès que la ressource est raffinable et en quantité positive, même si la recette manque d'ingrédients. La fenêtre de raffinage désactive alors la recette.
- La page ne demande plus la valorisation des lots : une session ouverte n'en a aucun.
- Le catalogue de loot et la session en cours ne sont plus chargés deux fois.
- La lecture des lignes produites ne verrouille plus la session.
- Les réglages SQL destinés aux triggers supprimés par la migration 023 sont retirés.

Hors périmètre : l'aperçu des coûts à la création, le stockage du decay et la migration de données.

## Capabilities

### New Capabilities

- `mining-current-session`: consultation de la session mining en cours, de ses lignes consommées, de ses gains et des données chargées.

### Modified Capabilities

- `mining-session-closing`: la clôture affiche aussi le decay prévu des finders et amplifiers.

## Impact

- API : réponses de `GET /mining/current` et `GET /mining/{id}/lines` (ajouts seulement), services et repositories de session.
- Client : navigation mining, cockpit, panneau loot, fenêtre de clôture, client généré par Orval.
- Aucune migration de base de données.
- Change lié : `recalculate-mining-tool-decay` envisage de supprimer le decay enregistré, dont dépend ce change.
