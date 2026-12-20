# Design

## Context

Voir proposal.md, section « Why », pour la motivation, et `specs/chat-tracker/spec.md` pour le comportement attendu.

État actuel :

- **Lecture du fichier.** `ChatLogReader` (`@em-app/workers`) lit déjà le fichier de façon autonome : il démarre à la fin du fichier, interroge le fichier toutes les 1000 ms, gère les troncatures et les remplacements de fichier, et renvoie des erreurs typées. Il n'y a rien à changer, à part retirer les `console.log`.
- **Pilotage par la page mining.** `MiningPage` relaie les commandes du tracker par l'`Outlet` (`MiningOutletContext`) jusqu'à `MiningSessionCurrent`, puis `MiningChatTracker` et `ChatTrackerFormModal`. Le lecteur ne vit donc que sur la route `/mining/:id/current`.
- **Consentement en double.** `useChatTracker` combine le profil serveur (`chatTrackerConsent`, `avatarName`) avec les préférences IndexedDB (`mining-chat-tracker` v2, store `preferences` : `{ file, enabled }` par `userId`).
- **Claims rattachés au tracker.** `ClaimPersistence` est instancié dans un `ref` de `MiningPage`, par session, avec une instance de secours dans `MiningChatTracker`.
- **Schéma déjà en place.** Le projet utilise déjà le couple provider et contexte avec un hook qui lève une erreur hors provider (`modules/runningTransactions`).

## Goals / Non-Goals

**Goals :**

- Le module `modules/chatTracker` ne dépend d'aucun domaine. Il n'importe rien de `pages/` ni des types mining.
- Le consommateur se branche avec un provider, deux paramètres (`categories`, `onEvent`) et un hook.
- `useChatTracker` passe d'environ 340 lignes à environ 150, et le module compte au total environ 450 lignes.

**Non-Goals :**

- Modifier `ChatLogReader`, les parsers ou l'intervalle de lecture.
- Modifier le comportement des claims mining : détection, synchronisation API, notifications et reprise des claims ouverts restent identiques.
- Brancher le tracker sur craft ou hunt. Ce sera fait plus tard, en réutilisant le module.

## Decisions

### 1. Structure du module

```
modules/chatTracker/
  index.ts                     # API publique : provider, hook, menu, aide
  chatTrackerContext.ts        # contexte + useChatTracker()
  ChatTrackerProvider.tsx      # cycle de vie du lecteur, état, commandes, monte les modales
  chatTrackerStorage.ts        # IndexedDB : { file, enabled } par userId
  chatTrackerFile.ts           # disponibilité, sélecteur natif, requestPermission, mapping d'erreurs
  chatTracker.types.ts
  ChatTrackerSettingsModal.tsx # choix du fichier, activer, oublier
  ChatTrackerStatus.tsx        # message d'état + bouton « Reprendre » si permission requise
  ChatTrackerHelp.tsx
  chatTrackerMenu.ts           # groupe du menu latéral (Réglages, Aide, Démarrer/Arrêter)
```

La règle « un composant par fichier » est respectée. `TrackerFields`, `TrackerFileAccess` et `TrackerAvatarField` sont fusionnés dans `ChatTrackerSettingsModal`. Ce qui en reste est petit : un bouton de choix de fichier et un message. La modale utilise `ModalForm` et `FormButtonsSection` : le bouton de validation sert à « Activer » et le bouton d'annulation à « Fermer ». Le formulaire n'a plus de champ, il ne garde que l'état du fichier choisi. `ModalForm` reste imposé par la règle du projet, avec un schéma zod vide.

La modale d'aide n'est plus montée dans `MiningPage`. Le provider la monte, avec la modale de réglages, et `openHelp()` l'ouvre. Le menu et `ChatTrackerHelp` restent exportés pour qu'un consommateur puisse les placer ailleurs.

### 2. API du provider et du hook

```ts
<ChatTrackerProvider categories={...} onEvent={(event) => ...}>

useChatTracker(): {
  status: 'unavailable' | 'inactive' | 'starting' | 'running' | 'permission-required' | 'read-error';
  message: TranslationKey;
  hasFile: boolean;
  start(): void;      // fichier mémorisé -> lecture ; sinon ouvre les réglages
  stop(): void;       // arrêt + enabled=false
  resume(): void;     // requestPermission (geste utilisateur) puis start
  openSettings(): void;
  openHelp(): void;
}
```

Les autres options étudiées :

- **Garder les props-commandes** (`toggleRequested` et le reste). Elles imposent au parent de relayer des drapeaux et à l'enfant de les remettre à zéro. C'est la cause du couplage actuel.
- **Utiliser un store global** (zustand ou équivalent). Le projet n'en a pas, et un contexte suffit puisque le tracker est monté par la page consommatrice.

`onEvent` et `categories` sont lus via des `ref` mises à jour à chaque rendu. Le lecteur n'est donc pas redémarré quand le consommateur recrée ses callbacks. C'est déjà le cas aujourd'hui.

### 3. Préférences et consentement uniquement locaux

La base IndexedDB `mining-chat-tracker` est renommée `chat-tracker` et ne garde qu'un store `preferences`, avec `{ file, enabled }` par clé `userId`. L'utilisateur vient de `useGetApiV1Me`. Avoir choisi le fichier vaut consentement, et « Oublier le fichier » supprime l'entrée.

Les autres options étudiées :

- **Garder la base `mining-chat-tracker` en version 3** pour supprimer le store du journal. Cela conserverait les préférences existantes, mais aussi un nom propre au mining dans un module générique. Comme ces préférences ne contiennent qu'un handle à rechoisir une fois, j'ai retenu le renommage.
- **Garder le consentement côté serveur.** Il faisait doublon avec les préférences locales et imposait un PATCH avant chaque démarrage. Le handle n'existe de toute façon que dans le navigateur, donc un consentement serveur ne permet pas de reprendre sur un autre poste.

Le cache mémoire par utilisateur (`Map`) est conservé. Il sert de repli quand IndexedDB est indisponible, et c'est un comportement du spec.

### 4. Reprise après une demande de permission

`TrackerFile` déclare `requestPermission({ mode: 'read' })` en plus de `queryPermission`. Au montage, le provider charge les préférences. Si `enabled` vaut vrai, il appelle `start()`. Si le lecteur renvoie `permission-required`, l'état passe à `permission-required` et `ChatTrackerStatus` affiche « Reprendre ». `resume()` doit être appelé directement depuis le clic, parce que `requestPermission` exige un geste de l'utilisateur. Si la permission est accordée, `start()` est appelé. Si elle est refusée, l'état reste `permission-required`. `file-unavailable` passe à `read-error`, avec le message « choisir de nouveau le fichier », et ouvre l'action Réglages.

Chrome propose « Autoriser à chaque visite » pour les handles restaurés. Dans ce cas, la reprise est automatique sans aucun clic.

### 5. Verrou d'opération simplifié

Le verrou par `Symbol` combiné à `pending` est remplacé par un seul booléen `pending` en state, plus une ref, qui empêche les doubles clics pendant le sélecteur ou la demande de permission. Les résultats d'un lecteur obsolète sont déjà ignorés en comparant `reader.current === next`. L'appel PATCH au profil disparaît, ce qui supprime les revérifications du cache de requêtes après enregistrement.

### 6. Claims mining hors du module

Les fichiers `claims/claim-tracker.ts`, `claims/claim-persistence.ts` et `claims/useClaimNotifications.tsx` sont déplacés, avec leurs specs, dans `pages/miningPage/claims/`. `shared/types/claim.ts` reste en place.

`MiningChatTracker.tsx` devient le hook `useMiningClaimEvents(sessionId)`. Ce hook possède l'instance `ClaimPersistence` de la session, recréée au changement de `sessionId`. Il renvoie le `onEvent` à passer au provider, avec la mise en attente jusqu'à `persistence.initialize`, déjà en place. Le provider est monté dans `MiningPage` autour du `SidebarLayout`, avec `categories = { claims: true, receivedItems: true }`. `MiningPage` est découpé en deux composants :

- **`MiningPage`** calcule la session courante, appelle `useMiningClaimEvents` et monte le provider.
- **`MiningLayout`** consomme `useChatTracker()` pour construire le menu latéral et rend l'`Outlet`.

Quand il n'y a pas de session courante, `onEvent` ne fait rien.

Conséquence : le suivi fonctionne sur toutes les sous-routes mining, et non plus seulement sur `/current`. Le spec le prévoit (« Commande depuis une autre route »). `MiningOutletContext` perd `claimPersistence` et les champs `tracker*`. Le type est supprimé s'il devient vide, et `MiningSessionCurrent` affiche `<ChatTrackerStatus />` à la place de `<MiningChatTracker />`.

Autre option étudiée : garder le provider dans `MiningSessionCurrent`. C'était plus simple, mais les commandes du menu latéral restaient inopérantes hors de `/current`, ce qui reproduisait le défaut actuel.

### 7. Backend

- **Modèle et migration.** Les attributs `avatar_name` et `chat_tracker_consent` sont retirés de `Profile`. La migration `021_drop_profile_tracker_fields.py` supprime les deux colonnes dans `upgrade` et les recrée en nullable dans `downgrade`.
- **Endpoint `PATCH /profile`.** `update_profile`, `ProfileService.update`, `ProfileRepository.update` (s'il n'a pas d'autre usage) et `ProfileUpdateRequest` sont supprimés.
- **Schéma de réponse.** `ProfileResponse` et `ProfileService.serialize` perdent les deux champs.
- **Client.** `npm run api:update` est lancé, puis la vérification de types.

### 8. Tests à partir d'un faux fichier `chat.log`

Les tests d'intégration alimentent le vrai `ChatLogReader` avec un faux fichier, plutôt que d'injecter des événements à la main. Ils couvrent ainsi la chaîne complète : lecture, analyse, provider, consommateur.

- **Helper.** `modules/chatTracker/testing/fakeChatLog.ts` est réservé aux tests et n'est pas exporté par `index.ts`. Il fournit un handle factice qui respecte `TrackerFile` :
  - `queryPermission` et `requestPermission` sont configurables avec `setPermission('granted' | 'prompt' | 'denied')` ;
  - `getFile()` reconstruit un `File` à chaque lecture, avec un `lastModified` qui augmente ;
  - `append(...lignes)` ajoute des lignes terminées par `\n`.
- **Lecture.** `vi.useFakeTimers()` puis `vi.advanceTimersByTimeAsync(1000)` déclenchent une lecture.
- **Préférences.** Les préférences IndexedDB sont pré-remplies avec ce handle et `enabled: true`. Chaque test passe donc aussi par la reprise automatique.
- **Format des lignes.** Les lignes suivent le format réel du jeu (`2025-01-02 03:04:05 [System] [] <message>`), avec des messages acceptés par les parsers actuels :
  - `You received Mineral Resource Deed x (1) Value:` ;
  - `You have claimed a resource! (Iron Stone)` ;
  - `You received Iron Stone x (2) Value: 0.10 PED` ;
  - `This resource is depleted`.
- **Règle de fermeture vérifiée.** Un `depleted` ferme uniquement le claim de la **dernière extraction**. Un `depleted` sans extraction depuis le précédent ne ferme rien. Ce comportement existe déjà dans `ClaimTracker` et ne change pas. Les tests à plusieurs claims le fixent.
- **Script manuel.** `scripts/fake-chat-log.mjs` (Node, sans dépendance) reprend ces mêmes lignes et les ajoute à un vrai fichier. On peut ainsi tester dans Chrome sans lancer le jeu.

## Risks / Trade-offs

- **[Perte du fichier mémorisé à la mise à jour (renommage de la base)]** → L'utilisateur choisit le fichier une seule fois, puis la reprise est automatique. L'ancienne base `mining-chat-tracker` est supprimée avec `indexedDB.deleteDatabase` au premier chargement, pour ne pas laisser de données orphelines.
- **[Les consentements serveur existants sont perdus (BREAKING)]** → Il n'y a aucun impact fonctionnel : le choix du fichier vaut consentement. La migration `downgrade` recrée les colonnes, vides.
- **[`requestPermission` absent de certains navigateurs]** → La fonction n'est appelée que si elle existe. Sinon, l'action proposée est de choisir de nouveau le fichier.
- **[Le suivi tourne désormais hors de `/current` et écrit des claims]** → C'est le comportement voulu, avec la même session courante. Les claims sont rattachés à `current.data.id`, et rien n'est envoyé sans session.
- **[Réécriture de `ChatTrackerFormModal.spec.tsx` (627 lignes)]** → Les tests sont repartis entre le provider (cycle de vie, préférences, reprise) et la modale (choix du fichier). Les scénarios du spec servent de liste de contrôle.

## Migration Plan

1. Backend : migration `021`, modèle, schémas, service, contrôleur et tests. Lancer `npx nx run api:test`.
2. Lancer l'API et le proxy de développement, puis `npm run api:update`.
3. Client : créer le module, déplacer les claims, rebrancher la page mining, supprimer `shared/chat-tracker`. Lancer `npx nx run client:typecheck`, `client:lint` et `client:test`.
4. Retour arrière : revert git et `alembic downgrade -1`. Les colonnes sont recréées vides.
