# Design

## Context

Le service `api` du stack `docker/dev/compose.yaml` reçoit déjà les variables de développement nécessaires et monte `apps/api/local-trade-import` dans `/app/local-trade-import`.

## Goals / Non-Goals

**Goals:** Donner des commandes exécutables depuis le conteneur API local et rappeler d’importer les achats avant les ventes.

**Non-Goals:** Modifier le script, le stack Docker ou l’ordre métier des imports.

## Decisions

- Documenter l’ouverture d’un shell avec `docker compose exec api sh`, puis les commandes Python à taper dans ce shell. Cela utilise directement l’environnement configuré du conteneur.
- Fournir une commande séparée pour `--buy` et `--sell`, car le script impose exactement un filtre de type.

## Risks / Trade-offs

- [Le CSV peut ne pas être monté dans le conteneur si le stack local n’est pas celui attendu] → Mentionner le chemin monté et le prérequis de démarrer le service API via `docker/dev/compose.yaml`.
