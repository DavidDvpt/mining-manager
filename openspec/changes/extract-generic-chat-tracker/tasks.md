# Tasks

## 1. Backend : suppression du consentement serveur et du nom d'avatar

- [x] 1.1 Créer la migration `apps/api/migrations/versions/021_drop_profile_tracker_fields.py` : `upgrade` supprime `profile.avatar_name` et `profile.chat_tracker_consent`, `downgrade` les recrée en nullable. Vérifier avec `alembic upgrade head` puis `alembic downgrade -1` sur la base de développement.
- [x] 1.2 Retirer les deux attributs du modèle `Profile`, de `ProfileRepository.create`, de `ProfileService.serialize` et de `ProfileResponse`. Supprimer `ProfileUpdateRequest`, `ProfileService.update`, `ProfileRepository.update` (si aucun autre usage n'est trouvé par grep) et l'endpoint `PATCH /profile`. Vérifier par grep qu'il ne reste aucune occurrence de `avatar_name` ni de `chat_tracker_consent` dans `apps/api/src`.
- [x] 1.3 Mettre à jour `apps/api/tests/api/test_profile_controller.py` : supprimer les tests du PATCH et vérifier que le GET ne renvoie plus les deux champs. Vérifier avec `npx nx run api:test`.
- [x] 1.4 Lancer l'API et le proxy de développement, puis `npm run api:update`. Vérifier que `apps/client/src/api/generated/` ne contient plus `avatarName`, `chatTrackerConsent` ni `usePatchApiV1Profile`. La vérification de types ne doit échouer que sur `shared/chat-tracker`, qui est remplacé au groupe 3.

## 2. Workers : retrait des logs de debug

- [x] 2.1 Supprimer les deux `console.log` de `ChatLogReader.emitCompleteLines` dans `packages/workers/src/chat/chat-log-reader.ts`. Vérifier avec `npx nx run workers:test` et par grep qu'il ne reste aucun `console.` dans `packages/workers/src`.

## 3. Module générique `modules/chatTracker`

- [x] 3.1 Créer `chatTracker.types.ts` (`TrackerFile` avec `queryPermission`, `requestPermission` optionnel et `getFile` ; `TrackerStatus` ; `ChatTrackerProviderProps`) et `chatTrackerFile.ts` (disponibilité sans double vérification de `isSecureContext`, sélecteur natif, `requestReadPermission`, conversion des erreurs du lecteur en état, sans le cas `windows-required`). Ajouter des tests unitaires pour la disponibilité et la conversion des erreurs, puis vérifier avec `npx nx run client:test`.
- [x] 3.2 Créer `chatTrackerStorage.ts` : base `chat-tracker`, store `preferences` avec `{ file, enabled }` par `userId`, cache mémoire de repli et suppression de l'ancienne base `mining-chat-tracker`. Ajouter des tests avec `fake-indexeddb` ou un mock d'IndexedDB couvrant l'isolement par utilisateur et le repli mémoire. Vérifier avec `npx nx run client:test`.
- [x] 3.3 Créer le helper de test `modules/chatTracker/testing/fakeChatLog.ts` : handle factice (`queryPermission` et `requestPermission` configurables, `getFile()` reconstruit à chaque lecture, `append(...lignes)`, `setPermission()`), non exporté par `index.ts`. Ajouter un test qui vérifie qu'une ligne ajoutée est lue par `ChatLogReader` après `vi.advanceTimersByTimeAsync(1000)`. Vérifier avec `npx nx run client:test`.
- [x] 3.4 Créer `chatTrackerContext.ts` (contexte et `useChatTracker()`, qui lève une erreur hors provider) et `ChatTrackerProvider.tsx` (cycle de vie de `ChatLogReader`, reprise automatique au montage, `start`, `stop`, `resume`, `openSettings`, `openHelp`, oubli du fichier, arrêt au démontage, `onEvent` et `categories` lus par ref). Ajouter des tests du provider pour chaque scénario du spec : reprise automatique, suivi arrêté, permission accordée ou refusée, fichier introuvable, démarrage sans fichier, arrêt puis redémarrage, erreur de lecture, sortie de la page, catégories limitées. Les tests alimentent le provider avec `fakeChatLog` (lignes ajoutées au fichier, puis `onEvent`). Vérifier avec `npx nx run client:test`.
- [x] 3.5 Créer `ChatTrackerSettingsModal.tsx`, qui utilise `ModalForm` et `FormButtonsSection` et regroupe le choix du fichier avec la validation du nom `chat.log`, l'activation, l'oubli et les messages de navigateur non compatible. Créer aussi `ChatTrackerStatus.tsx` (message d'état et bouton « Reprendre ») et `ChatTrackerHelp.tsx`. Ajouter des tests pour : fichier valide, mauvais fichier, sélection annulée, contexte non sécurisé, sélecteur indisponible et bouton « Reprendre ». Vérifier avec `npx nx run client:test`.
- [x] 3.6 Créer `chatTrackerMenu.ts`, qui prend l'état et les commandes du hook, et `index.ts`, qui exporte le provider, le hook, le menu, le statut et l'aide. Vérifier par grep que le module n'importe rien de `@/pages`, de `@/shared/types/mining` ni de `@/shared/types/claim`.
- [x] 3.7 Mettre à jour les clés i18n `TRACKER.*` dans `i18n/types.ts`, `fr_FR.ts` et `en_EN.ts`. Supprimer `AVATAR`, `AVATAR_ERROR`, `CONSENT`, `CONSENT_ERROR`, `WINDOWS_REQUIRED`, `CLAIM_JOURNAL_ERROR`, `GLOBALS`, `DECLINE` et `CONNECT_REQUIRED`, si elles ne servent plus. Ajouter `RESUME`, `FORGET` et le message de permission refusée. Vérifier avec `npx nx run client:typecheck` et par grep qu'aucune clé supprimée n'est encore utilisée.

## 4. Claims mining branchés sur le tracker générique

- [x] 4.1 Déplacer `claim-tracker.ts`, `claim-persistence.ts`, `useClaimNotifications.tsx` et leurs specs vers `pages/miningPage/claims/`. Retirer `ClaimTracker.diagnostics` et `finalized`, et adapter le test qui lisait `finalized`. Retirer le paramètre `record` de `useClaimNotifications`. Vérifier avec `npx nx run client:test` sur ces specs.
- [x] 4.2 Remplacer `current/MiningChatTracker.tsx` par le hook `pages/miningPage/claims/useMiningClaimEvents.ts`. Il possède un `ClaimPersistence` par session et renvoie `onEvent`, avec la mise en attente de `initialize` et la synchronisation API à l'identique. Il ne garde plus de journal ni de `onCreated`. Migrer `MiningChatTracker.spec.tsx` vers ce hook en conservant les scénarios de claims et en retirant ceux du journal. Vérifier avec `npx nx run client:test`.
- [x] 4.3 Découper `MiningPage` en deux composants. `MiningPage` monte `ChatTrackerProvider` avec `categories = { claims: true, receivedItems: true }` et `onEvent` issu de `useMiningClaimEvents(current.data?.id)`. `MiningLayout` construit le menu latéral avec `useChatTracker()`. Retirer `claimPersistence` et les champs `tracker*` de `MiningOutletContext`, et supprimer le type s'il devient vide. Dans `MiningSessionCurrent`, remplacer `<MiningChatTracker />` par `<ChatTrackerStatus />`. Mettre à jour `constants.ts`, `MiningPage.spec.tsx` et `MiningSessionCurrent.spec.tsx`, puis vérifier avec `npx nx run client:test`.
- [x] 4.4 Ajouter `pages/miningPage/claims/miningClaimsFromChatLog.spec.tsx`. Ce sont des tests d'intégration de bout en bout : `fakeChatLog`, puis `ChatTrackerProvider`, `useMiningClaimEvents`, les API de claims mockées et les toasts. Couvrir :
  - **1 claim** : deed Ore, claim Iron Stone, items ×2 (0.10) puis ×3 (0.20), puis `depleted`. Le claim est créé une fois, un seul PATCH part avec `qty 5`, et le toast « épuisé » affiche 5 et 0.30.
  - **2 claims simultanés** : deed Ore et claim Iron Stone, puis deed Enmatter et claim Oil. Viennent ensuite Iron ×2, Oil ×4, Iron ×1, puis `depleted`. Seul Iron est fermé, avec `qty 3`, et Oil reste ouvert. Puis Oil ×1 et `depleted` : Oil est fermé avec `qty 5`. Chaque claim reçoit exactement un PATCH, dans cet ordre.
  - **Deux `depleted` sans extraction entre les deux** : le second ne ferme rien et le claim restant reste ouvert.
  - **Lignes en une seule lecture ou réparties sur plusieurs lectures** : le résultat est identique.

  Vérifier avec `npx nx run client:test`.

## 5. Suppression de l'ancien code et intégration

- [x] 5.1 Supprimer `apps/client/src/shared/chat-tracker/`, y compris le journal `mining-chat-journal.ts` et `ChatTrackerFormModal.spec.tsx`. Vérifier par grep qu'il ne reste aucune occurrence de `shared/chat-tracker`, `mining-chat-journal` ni `MiningChatTracker` dans `apps/client/src`.
- [x] 5.2 Lancer `npx nx run-many -t typecheck lint test -p client workers` et `npx nx run api:test`. Tout doit passer.
- [x] 5.3 Créer `scripts/fake-chat-log.mjs` (Node, sans dépendance). Paramètres : chemin du fichier, scénario `one-claim` ou `two-claims`, intervalle en ms. Le script ajoute au fichier les mêmes lignes que les tests 4.4, au format réel du jeu. Vérifier que `node scripts/fake-chat-log.mjs /tmp/chat.log two-claims 500` fait grossir le fichier ligne par ligne et s'arrête à la fin du scénario.
- [ ] 5.4 Vérification manuelle dans Chrome. Choisir le `chat.log` alimenté par `scripts/fake-chat-log.mjs` et voir le suivi actif. Lancer le scénario `two-claims` et voir les notifications, avec les claims fermés un par un. Arrêter puis redémarrer depuis le menu sur une autre sous-route mining. Recharger l'application et voir la reprise automatique. Redémarrer le navigateur et voir « Reprendre » ou la reprise automatique. Oublier le fichier et vérifier qu'il n'y a plus de reprise.

## Workflow follow-up

- Valider le changement avec `openspec validate extract-generic-chat-tracker --strict`.
- Archiver le changement une fois la revue terminée.
