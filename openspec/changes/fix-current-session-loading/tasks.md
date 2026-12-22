# Tasks

## 1. API : session en cours

- [x] 1.1 Produire les lignes consommées dans `SessionMiningService.get_open_session` et en déduire les totaux ; vérifier par tests unitaires : finder limited, excavator à 0, amplifier, enhancer sur deux lots, total égal aux sondes plus les lignes
- [x] 1.2 Ajouter `consumedLines` au schéma et au contrôleur de `/mining/current` ; vérifier la réponse par un test de contrôleur, y compris sans session ouverte
- [x] 1.3 Renseigner le markup d'achat des outils de `/mining/current` ; vérifier par test un outil limited (pourcentage) et un outil unlimited (pourcentage absent)

## 2. API : lignes produites

- [x] 2.1 Ajouter `refinable` aux lignes de `GET /mining/{id}/lines` ; vérifier par tests une ressource raffinable, une ressource qui ne l'est pas, et un seul appel de recettes pour plusieurs lignes
- [x] 2.2 Rendre le verrou de `get_mining_session_for_user` désactivable et lire les lignes sans verrou ; vérifier par test d'intégration qu'une lecture n'attend pas une écriture ouverte et que deux ajouts simultanés sont conservés
- [x] 2.3 Supprimer les trois `SET LOCAL app.session_line_update_mode` ; vérifier qu'aucun ne reste dans `apps/api/src` et que les tests d'intégration des lignes et de la clôture passent

## 3. Client généré

- [x] 3.1 Lancer `npm run api:update` avec l'API et le proxy démarrés ; vérifier que `consumedLines` et `refinable` sont dans les types générés et que le typecheck passe

## 4. Client : chargement

- [x] 4.1 Retirer les recettes de `MiningLootPanel` et activer le bouton avec `refinable` ; vérifier par test qu'aucune recette n'est demandée avant l'ouverture et qu'un manque d'ingrédients bloque la recette dans la fenêtre
- [x] 4.2 Retirer la valorisation des lots de `SummaryTab`, `ValuationsTab` et des invalidations associées ; vérifier par test un gain TTC égal au gain TT
- [x] 4.3 Utiliser le catalogue `OE` filtré dans le panneau loot ; vérifier par test les suggestions des recherches E, O et OE
- [x] 4.4 Naviguer vers la session en cache sans la recharger ; vérifier par test les cas en cache, sans donnée et en erreur

## 5. Client : lignes consommées

- [x] 5.1 Créer un composant de détail consommé dans son propre fichier et l'afficher dans l'onglet Outils, avec traductions FR et EN ; vérifier par test les sondes, le finder, l'excavator à renseigner et l'enhancer à zéro masqué
- [x] 5.2 Afficher les finders et amplifiers en lecture seule à la clôture ; vérifier par test l'absence de champ et un total initial égal au coût de la session
- [x] 5.3 Tester le total TTC de clôture avec un excavator limited à partir d'une réponse `/mining/current` complète ; vérifier que le markup est appliqué

## 6. Vérification globale

- [x] 6.1 Exécuter `api:test`, les tests d'intégration, `client:test`, `client:typecheck` et `client:lint` ; vérifier qu'ils passent
- [x] 6.2 Ouvrir une session avec au moins deux ressources dans le navigateur ; vérifier 6 requêtes API au chargement direct, aucune vers `recipe` ni `valuations`, et l'affichage des lignes consommées

## Workflow follow-up

- Corriger le scénario « 20 TT et 24 TTC » de `add-cockpit-overview-tab` avant son archivage.
- Revoir `recalculate-mining-tool-decay` : ce change s'appuie sur le decay enregistré.
