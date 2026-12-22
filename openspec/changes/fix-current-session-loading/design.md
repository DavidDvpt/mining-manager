# Design

## Context

Voir proposal.md pour la motivation. État utile à l'approche :

- `SessionMiningService.get_open_session` charge déjà les lignes `CONSUMED`, leur decay et leurs prix d'achat (2 requêtes SQL), puis ne garde que les totaux.
- `GET /mining/{id}/lines` ne renvoie que les lignes `PRODUCED`. Le loot, la clôture et le raffinage en dépendent.
- Les lots mining sont créés à la clôture. `GET /valuations/mining/{id}/lots` parcourt tous les lots de l'utilisateur pour renvoyer une liste vide sur une session ouverte.
- Mesure sur une session de 2 ressources : 9 requêtes HTTP au chargement, dont 2 de recettes et 1 de valorisation.

## Goals / Non-Goals

**Goals:**

- Passer à 6 requêtes au chargement direct : `me`, `material-types`, `mining/current`, `lines`, `claims`, `loot/mining`.
- Garder le serveur comme seule source des coûts affichés sur la session en cours.
- Ne faire que des ajouts dans les réponses de l'API.

**Non-Goals:**

- Déplacer l'aperçu de création côté serveur.
- Réduire le SQL de `GET /mining/sessions`.
- Supprimer l'endpoint de valorisation des lots.

## Decisions

### Lignes consommées dans `/mining/current`

Ajouter `consumedLines` à la réponse : `id`, `lotId`, `item`, `category`, `quantity`, `decayTt`, `costTt`, `costTtc`. La boucle qui calcule les totaux produit ces lignes, et les totaux deviennent leur somme plus `probeCostTt`. Le détail et le total ne peuvent donc pas diverger.

Alternative écartée : renvoyer aussi les lignes `CONSUMED` dans `/lines`. Chaque ajout de loot les rechargerait, et tous les consommateurs actuels devraient les filtrer.

`excavatorLineIds` est conservé pour ne pas casser le contrat.

### Markup des outils

`_serialize_tool_lot` renseigne `purchase_tt`, `purchase_ttc`, `purchase_markup_percent` et `purchase_markup_ped` avec `LotValuation.display_markup`, comme `lot_controller.py`. `CurrentMiningSession` transporte pour cela les prix déjà chargés. `CostTotals` fonctionne alors sans changer sa formule.

### Champ `refinable`

`SessionLineService.list_produced_lines` obtient les ressources raffinables par `RefinageRecipeService.list_origin_ids()`, soit une requête SQL quel que soit le nombre de lignes. Le champ est ajouté à `MiningProducedLineResponse`. `useRefinageAvailability` charge déjà les recettes à l'ouverture de la fenêtre et calcule les maximums.

Alternative écartée : un endpoint de recettes groupées. Il enverrait des données que la page n'affiche pas.

### Gains sans valorisation

`SummaryTab` et `ValuationsTab` ne lisent plus que `lines`. `sumEarningsByType` perd son paramètre `lots` et son `ttc` vaut `tt`. Les invalidations de cette valorisation après un loot, un claim ou un raffinage sont retirées.

### Catalogue de loot unique

Le panneau loot utilise la clé `OE`, déjà chargée par le suivi des claims, et filtre localement : il garde un item si son `type` contient une lettre cherchée ou `PICK_UP`. C'est la règle actuelle du serveur.

### Navigation vers la session

Avec une session en cache, le bouton navigue directement. Sans donnée ou après une erreur, il garde le `refetch` actuel. L'état de navigation `session` et `initialData` sont retirés : la page lit la même entrée de cache, rechargée au montage si elle a plus de 60 secondes.

### Lecture sans verrou

`get_mining_session_for_user` reçoit `for_update: bool = True`, et seule la lecture des lignes passe `False`. Le défaut verrouillant évite d'exposer une écriture à une course par oubli.

### Retrait des `SET LOCAL`

Les trois `SET LOCAL app.session_line_update_mode` de `SessionLineRepository` sont supprimés, car plus aucun trigger ne les lit depuis la migration 023.

## Risks / Trade-offs

- [Le bouton « raffiner » s'active parfois sans recette réalisable] → La fenêtre affiche un maximum de 0 et bloque le choix ; le serveur valide toujours les quantités.
- [Un downgrade de la migration 023 rétablirait des triggers qui attendent les `SET LOCAL`] → Revenir aussi au code précédent dans ce cas.
- [Le change `add-cockpit-overview-tab`, non archivé, décrit un gain de 20 TT et 24 TTC, impossible sur une session ouverte] → Corriger ce scénario avant de l'archiver.
- [`recalculate-mining-tool-decay` pourrait supprimer le decay enregistré] → Garder ce decay comme source des coûts ; revoir ce change avant de l'appliquer.

## Migration Plan

Déployer l'API avant le client : ses réponses ne font qu'ajouter des champs. Aucun changement de base de données. Pour revenir en arrière, rétablir le client puis l'API.
