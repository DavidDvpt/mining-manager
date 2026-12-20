## Why

Le guide de déploiement `docker/prod/README.md` contient deux affirmations fausses et le README racine ne permet pas de le trouver.

## What Changes

- Corriger la configuration non secrète : `bws run --no-inherit-env` fait que seuls `IMAGE_TAG` et `DOCKERHUB_NAMESPACE` sont retransmis à Docker Compose ; un `CORS_ORIGINS` exporté dans le shell du serveur est ignoré et doit être défini dans Bitwarden.
- Corriger la section de publication : `docker buildx build --push` envoie les images sur Docker Hub sans les créer dans le Docker local.
- Ajouter dans `README.md` un lien vers `docker/prod/README.md`.

## Capabilities

### New Capabilities

Aucune.

### Modified Capabilities

Aucune.

## Impact

Documentation uniquement : `docker/prod/README.md` et `README.md`. Aucun changement de script, de fichier Compose ni de code.
