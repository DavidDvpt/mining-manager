# Tasks

## 1. API

- [x] 1.1 N'alimenter le loot qu'au passage à épuisé, avec verrou de la ligne, et accepter `null` pour effacer profondeur et coordonnées. Vérifier avec `npx nx run api:test` et `docker/test/run-integration.sh`.

## 2. Front

- [x] 2.1 Corriger les couleurs et bordures des toasts dans `global.css`, avec contrôle dans un navigateur.
- [x] 2.2 Garder l'ordre du serveur dans la liste, le plus récent en haut. Vérifier avec le test « found before the list is loaded ».
- [x] 2.3 Compléter le formulaire, ses lignes et ses boutons, sans renvoyer l'état d'un claim déjà épuisé. Vérifier avec `npx nx run client:test`.
- [x] 2.4 Arrêter le suivi d'un claim fermé à la main. Vérifier avec `npx nx run client:test`.

## 3. Contrôle final

- [x] 3.1 Lancer typecheck, lint et tests, puis contrôler toasts, liste et modales dans un navigateur.
