# Tasks

## 1. Liste des claims

- [x] 1.1 Ajouter le nom, retirer la valeur TT et resserrer les deux boutons dans `claimColumnDefinition` et ses styles. Vérifier le contenu d'une ligne par un test avec `npx nx run client:test`.
- [x] 1.2 Renommer `ClaimsTab` en `ClaimList`, avec l'option « ouverts seulement ». Vérifier par un test que les claims épuisés sont exclus et que les tests existants passent.
- [x] 1.3 Limiter la page de session en cours à la hauteur disponible et faire défiler la liste seule. Vérifier dans un navigateur avec une longue liste, à faible hauteur, y compris les loots et les autres onglets.

## 2. Onglet Résumé

- [x] 2.1 Extraire le calcul des gains TT de `ValuationsTab` dans une fonction pure. Vérifier par un test unitaire et par le test Valuations existant, inchangé.
- [x] 2.2 Créer l'onglet Résumé (coûts, gain, pourcentages, répartition, claims ouverts) avec ses traductions FR et EN. Vérifier par des tests : double recherche, recherche simple, coût nul, aucun gain.
- [x] 2.3 Placer l'onglet en premier et par défaut dans `MiningCockpit`, puis adapter `MiningCockpit.spec.tsx`, qui suppose Tools ouvert. Vérifier avec `npx nx run client:test`.
- [x] 2.4 Présenter coût, gain, résultat et gain / coût en deux colonnes TT et TTC. Vérifier par les tests de `SummaryTab`, puis dans un navigateur.
- [x] 2.5 Afficher les claims du résumé sous le titre « Claims en cours », sans cadre ni message quand il n'y en a pas. Vérifier par les tests de `SummaryTab` et dans un navigateur.
- [x] 2.6 Afficher l'onglet sélectionné du cockpit dans la couleur de texte normale. Vérifier dans un navigateur.

## 3. Panneau loot

- [x] 3.1 Réduire l'icône de `LootCard` à la taille des boutons et l'écart vertical à 2 px. Vérifier les dimensions dans un navigateur.

## 4. Contrôle final

- [x] 4.1 Lancer `npx nx run-many -t typecheck lint test -p client`, puis contrôler dans un navigateur l'écart des boutons et la fermeture d'un claim depuis le résumé.

## Workflow follow-up

- Archiver après `polish-claim-ui`, qui crée la capacité `mining-claim-editing`.
