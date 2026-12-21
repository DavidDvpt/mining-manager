# Tasks

## 1. API

- [x] 1.1 Refuser la création d'un claim dans une session clôturée, avec un test unitaire et un test d'intégration. Vérifier avec `npx nx run api:test` et `docker/test/run-integration.sh`.

## 2. Front

- [x] 2.1 Vérifier par un test qu'un refus 409 affiche l'erreur de création.
- [x] 2.2 Laisser « Arrêter le suivi » disponible tant que le suivi tourne, avec un test.
- [x] 2.3 Afficher la profondeur des claims en entier dans la liste, avec un test.

## 3. Contrôle final

- [x] 3.1 Lancer `npx nx run-many -t typecheck lint test -p client workers`.

## Workflow follow-up

- Archiver après `extract-generic-chat-tracker` et `polish-claim-ui`, qui créent les capacités modifiées ici.
