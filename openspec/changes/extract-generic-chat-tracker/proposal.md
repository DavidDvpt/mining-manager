# Proposal

## Why

Le dossier `apps/client/src/shared/chat-tracker` compte environ 1 240 lignes, hors tests, pour une tâche simple : brancher le lecteur `ChatLogReader` de `@em-app/workers`, qui lit `chat.log` à intervalle régulier, sur l'application. Il mélange la lecture du fichier, un consentement enregistré côté serveur, la logique métier des claims mining et un journal IndexedDB que rien ne relit. Son pilotage passe par des props booléennes relayées dans l'`Outlet` de la page mining, ce qui l'empêche d'être réutilisé en craft, en hunt ou ailleurs. Le tracker doit devenir un module générique et autonome avant que d'autres parties de l'application en aient besoin.

## What Changes

- Création du module générique `apps/client/src/modules/chatTracker` : un provider et un hook `useChatTracker()` qui exposent l'état du lecteur et ses commandes (démarrer, arrêter, ouvrir les réglages). Le consommateur fournit les catégories à analyser et un gestionnaire `onEvent`.
- Suppression de `apps/client/src/shared/chat-tracker`.
- Préférences du tracker uniquement locales : le handle du fichier `chat.log` et l'état actif ou arrêté sont conservés dans IndexedDB par utilisateur. Le choix du fichier vaut consentement. Le suivi reprend automatiquement à la connexion suivante, sans ressaisie.
- Nouveau parcours de reprise : quand le navigateur redemande l'accès au fichier, un bouton « Reprendre » redemande la permission sur le fichier mémorisé, sans faire choisir le fichier de nouveau.
- **BREAKING** : suppression du consentement serveur et du nom d'avatar. Les colonnes `profile.chat_tracker_consent` et `profile.avatar_name` sont supprimées par migration, ainsi que l'endpoint `PATCH /api/v1/profile`, qui ne servait qu'à elles. `GET /api/v1/profile` reste disponible, sans ces deux champs.
- Suppression du journal IndexedDB `mining-chat-journal`, qui est écrit mais jamais relu, et de son store.
- Déplacement de la logique des claims (`ClaimTracker`, `ClaimPersistence`, `useClaimNotifications`) hors du tracker, vers la partie mining, qui consomme les événements du tracker générique.
- Suppression des commandes relayées par props (`requested`, `onRequestHandled`, `toggleRequested`, `onToggleHandled`, `onRunningChange`) et de leurs champs dans `MiningOutletContext`. Le menu latéral appelle directement le hook.
- Nettoyage du code inutilisé : catégorie `globals` analysée sans consommateur, `ClaimTracker.diagnostics` et `finalized`, cas `windows-required` jamais produit, double vérification de `isSecureContext`, champ avatar et ses messages.
- Suppression des `console.log` de debug dans `ChatLogReader` (`packages/workers`).

## Capabilities

### New Capabilities

- `chat-tracker` : suivi local et générique du fichier de chat du jeu. Couvre le choix et la mémorisation du fichier, la reprise automatique et après une demande de permission, le cycle de vie du lecteur, l'exposition de l'état et des commandes à n'importe quelle partie de l'application, et la diffusion des événements analysés au consommateur.

### Modified Capabilities

Aucune. Aucun spec existant ne couvre le tracker. Le comportement des claims mining est conservé à l'identique.

## Impact

- **Client** :
  - `apps/client/src/shared/chat-tracker/` est supprimé et remplacé par `apps/client/src/modules/chatTracker/`.
  - Sont modifiés : `pages/miningPage/MiningPage.tsx`, `pages/miningPage/constants.ts`, `pages/miningPage/current/MiningChatTracker.tsx` et ses tests, ainsi que `shared/types/mining.ts`.
  - Les clés i18n `TRACKER.*` inutilisées sont supprimées et de nouvelles clés sont ajoutées pour la reprise.
  - Les tests du tracker sont réécrits.
- **API** :
  - Les champs `avatar_name` et `chat_tracker_consent` sont retirés du modèle `Profile`, du repository, du service et des schémas.
  - `PATCH /api/v1/profile` et `ProfileUpdateRequest` sont supprimés.
  - Une nouvelle migration Alembic `021` supprime les deux colonnes.
  - `tests/api/test_profile_controller.py` est mis à jour.
- **Client généré** : `npm run api:update` régénère `apps/client/src/api/generated/` après la modification du backend.
- **Tests et outillage** :
  - Nouveau helper de test `fakeChatLog`, un faux fichier `chat.log` dont on ajoute des lignes.
  - Nouveaux tests d'intégration de bout en bout pour 1 et 2 claims simultanés.
  - Nouveau script de développement `scripts/fake-chat-log.mjs` pour les tests manuels sans le jeu.
- **Workers** : retrait des `console.log` de `packages/workers/src/chat/chat-log-reader.ts`.
- **Données** : les consentements et noms d'avatar déjà enregistrés sont perdus. Il n'y a rien à migrer, puisque le choix du fichier vaut désormais consentement. Les préférences locales existantes (store `preferences` de la base `mining-chat-tracker`) restent lisibles. Le store `mining-chat-journal` est supprimé lors de la mise à niveau de la base.
