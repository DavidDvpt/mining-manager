# Design

## Context

La route de la liste est `/mining/sessions`, et `/mining` y redirige déjà. Les données restent en cache une minute.

## Goals / Non-Goals

**Goals :** corriger les redirections et afficher une liste à jour après la clôture.

**Non-Goals :** gérer toutes les adresses Mining inconnues.

## Decisions

- **Redirection** : utiliser directement `/mining/sessions`. Ajouter une route `/mining/list` garderait deux adresses pour la même page.
- **Fraîcheur** : invalider la liste des sessions à la clôture, sinon le cache peut montrer l'ancien état.

## Risks / Trade-offs

- La fenêtre peut être démontée quand la session en cours est rechargée, avant la redirection. → Contrôle du parcours complet dans un navigateur.
