# Tasks

## 0. Correctif prioritaire : deeds groupés

À livrer seul, dans `apps/client/src/pages/miningPage/claims/`, avant les sections 2 à 5.

- [x] 0.1 Reproduire le bug dans `miningClaimsFromChatLog.spec.tsx`, en une et plusieurs lectures : `[Mineral Resource Deed]`, `[Energy Matter Resource Deed]`, puis les découvertes « Iron Stone » et « Oil ». Attendre deux créations, deux toasts avec le bon type, puis la fermeture de chaque claim avec son total. Ajouter l'ordre inverse des découvertes. Vérifier que ces tests échouent avec `npx nx run client:test`.
- [x] 0.2 Dans `claim-tracker.ts`, ouvrir un claim à chaque découverte, sans deed, avec le type fourni par le catalogue ; rendre `type` facultatif dans `shared/types/claim.ts`. Dans `claim-persistence.ts`, transmettre les types au tracker pendant `initialize` (Enmatter si l'article a les deux types) et chercher l'article par nom parmi `O` et `E`. Dans `useClaimNotifications.tsx`, ne pas afficher de toast de découverte sans type. Vérifier que les tests de 0.1 passent.
- [x] 0.3 Adapter `claim-tracker.spec.ts`, `useClaimNotifications.spec.tsx` et `useMiningClaimEvents.spec.tsx` : remplacer les cas d'ambiguïté par les cas découverte sans deed, objet reçu entre le deed et la découverte, ressource absente du catalogue, article aux deux types affiché en Enmatter, et bonus « Angel Scales » reçu pendant une extraction sans effet sur le claim en cours. Vérifier avec `npx nx run-many -t typecheck lint test -p client`.
- [ ] 0.4 Ajouter le scénario `grouped-deeds` à `scripts/fake-chat-log.mjs`, avec noms entre crochets, « Iron Stone » et « Crude Oil ». Le rejouer dans le navigateur avec une session de test ouverte : deux toasts et deux claims dans la liste.

## 0 bis. Déplacement dans le module, sans changement de comportement

- [x] 0.5 Déplacer dans `modules/miningClaims` le contenu de `pages/miningPage/claims/`, `useClaimMutations.ts`, `MiningClaimToastImage.tsx` (renommé `ClaimToastImage.tsx`) et `shared/types/claim.ts` (renommé `miningClaims.types.ts`), avec leurs tests. Laisser dans `pages/miningPage` le test qui monte `ClaimsTab` et `MiningLootPanel`. Seuls les imports et les noms des tests changent. Vérifier avec `npx nx run-many -t typecheck lint test -p client`.
- [x] 0.6 Créer `MiningClaimTracking.tsx`, qui monte `ChatTrackerProvider` pour la session reçue, et brancher `MiningPage` dessus. Vérifier par grep que `modules/miningClaims` n'importe rien de `pages/` et que `modules/chatTracker` n'importe rien du mining.

## 1. API : loot alimenté une seule fois

- [x] 1.1 Dans `ClaimService.update`, n'incrémenter la ligne produite que lors du passage de non épuisé à épuisé, avec verrou de la ligne `claims` dans `ClaimRepository`. Créer `apps/api/tests/services/test_claim_service.py` : première fermeture, fermeture répétée, profondeur seule sur claim ouvert puis épuisé. Vérifier avec `npx nx run api:test`.
- [x] 1.2 Ajouter un test d'intégration PostgreSQL : création, fermeture à 5, fermeture répétée, profondeur, puis second claim à 4. Le loot doit valoir 5, 5, 5 puis 9. Vérifier avec `docker/test/run-integration.sh`.

## 2. Format du chat et règles de comptage

- [x] 2.0 Dans `packages/workers/src/chat/received-item.parser.ts`, retirer les crochets qui entourent le nom de l'objet. Tester `[Mineral Resource Deed]` avec TT à 0, `[Lysterium Stone]` et un nom sans crochets. Vérifier avec `npx nx run workers:test`.

- [ ] 2.1 Créer `claimLedger.ts` à partir de `claim-tracker.ts`, déjà sans deed depuis 0.2, et en retirer le type. Écrire `claimLedger.spec.ts` : découverte seule, FIFO sur la même ressource, deux ressources, épuisement répété, objet sans claim, sommes décimales exactes. Vérifier avec `npx nx run client:test`.
- [ ] 2.2 Créer `claimDraftStorage.ts` et ses tests : lecture, écriture, suppression d'un claim, nettoyage des autres sessions, contenu invalide, stockage indisponible. Vérifier avec `npx nx run client:test`.

## 3. Écritures et branchement React

- [ ] 3.2 Créer `claimSync.ts` à partir de `claim-persistence.ts`, avec identification par nom dans le catalogue, sauvegarde du comptage après la réponse du POST et reprise au démarrage. Conserver `retireDepleted` et supprimer la sauvegarde d'un claim fermé à la main. Conserver les tests d'échec et de reprise, et ajouter ceux du rechargement. Vérifier avec `npx nx run client:test`.
- [ ] 3.3 Créer `useMiningClaims.tsx` : file d'événements, attente de la session, message unique sans session, toasts et rafraîchissement du loot. Ajouter les traductions FR et EN. Tester l'absence de session, la session en chargement et l'erreur réseau. Vérifier avec `npx nx run client:test`.
- [ ] 3.4 Brancher `MiningClaimTracking` sur `useMiningClaims` et supprimer les anciens fichiers du module. Vérifier de nouveau par grep que `modules/miningClaims` n'importe rien de `@/pages` et que `modules/chatTracker` n'importe rien du mining.
- [ ] 3.5 Retirer les `console.log` et `console.error` marqués « DEBUG TEMPORAIRE » de `ChatTrackerProvider`, ainsi que le log de démarrage. Vérifier par grep qu'il ne reste aucun `[chat-tracker]`.

## 4. Chaîne complète simulée

- [ ] 4.1 Dans `miningClaimsFromChatLog.spec.tsx`, couvrir chaque scénario du spec depuis `fakeChatLog`, avec les noms entre crochets comme en production un cas sans crochets et la séquence Lysterium relevée en production (neuf extractions, total attendu 313 et 3.13 PED ; la répartition des 107 unités des trois premières est libre), en une et plusieurs lectures. Vérifier que le claim est envoyé à l'API dès la découverte, avant toute extraction, puis qu'aucune requête ne part et que rien ne change à l'écran entre la découverte et l'épuisement. Vérifier avec `npx nx run client:test`.
- [ ] 4.2 Compléter `scripts/fake-chat-log.mjs` : écrire les noms entre crochets, remplacer `Oil` par `Crude Oil`, ajouter `same-resource`, `no-deed`, `deed-after`, `item-between`, `extract-only` et `deplete-only`, avec `apps/client/chat-log/chat.log` comme fichier par défaut. Vérifier que chaque scénario ajoute les lignes attendues.

## 5. Contrôle final

- [ ] 5.1 Lancer `npx nx run-many -t typecheck lint test -p client workers` et `npx nx run api:test`. Tout doit passer.
- [ ] 5.2 Construire les images de production en local et, dans Chrome, sur une base de test avec session ouverte, rejouer avec le script tous les cas du tableau de design.md, dont le rechargement et la saisie de profondeur. Contrôler toasts, liste, loot et base. Refaire sans session et voir le message unique.

## Workflow follow-up

- Valider avec `openspec validate isolate-mining-claim-tracking --strict`.
- Archiver `extract-generic-chat-tracker` avant ce changement ; sa tâche 5.4 peut être faite avec la tâche 5.2.
